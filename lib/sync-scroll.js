import { collectLineAnchors } from "./line-anchors.js";
import { ScrollCurve } from "./scroll-curve.js";

// The time in which the following side covers about two thirds of the remaining distance
const EASE_MS = 50;
// Part of the visible height over which differences between both sides are spread out
const SMOOTHING_WINDOW = 0.5;
// Events that tell which side the user is working on
const INPUT_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"];

class ScrollSync {
    constructor(options) {
        this.preview = options.preview;
        this.getLineTops = options.getLineTops;
        this.onEditorMove = options.onEditorMove;
        this.editor = { element: options.editor, top: 0 };
        this.previewViewport = { element: options.previewViewport, top: 0 };
        this.curve = null;
        this.curveHeight = 0;
        this.motion = null;
        this.frame = null;
        this.leader = null;
        this.isAligned = true;
        this.step = this.step.bind(this);
        this.setLeader(this.editor);
    }

    start() {
        [this.editor, this.previewViewport].forEach((side) => {
            side.element.addEventListener("scroll", () => this.onScroll(side), { passive: true });
            INPUT_EVENTS.forEach((type) => {
                side.element.addEventListener(type, () => this.onInput(side), { passive: true });
            });
        });

        // Resizing a panel moves the text, and so do images and diagrams that appear later
        const observer = new ResizeObserver((entries) => this.onLayoutChange(entries));
        [this.editor.element, this.previewViewport.element, this.preview].forEach((element) => {
            observer.observe(element);
        });
    }

    // The leading side stays where it is when the layout changes, the other one is aligned with it
    setLeader(side) {
        if (this.leader === side) {
            return;
        }
        this.leader = side;
        // Browsers keep the text in place when an image above it has loaded. That helps while
        // the preview leads, otherwise the preview is aligned with the editor from here.
        this.previewViewport.element.style.overflowAnchor = side === this.editor ? "none" : "auto";
    }

    onInput(side) {
        this.setLeader(side);
        // The user takes over a side that is still moving
        if (this.motion?.side === side) {
            this.motion = null;
        }
    }

    onLayoutChange(entries) {
        this.curve = null;
        this.acceptPosition(this.editor);
        this.acceptPosition(this.previewViewport);
        if (!this.isAligned) {
            return;
        }
        const isPanelResized = entries.some(({ target }) => target !== this.preview);
        if (isPanelResized) {
            this.follow(this.leader);
        } else if (this.leader === this.editor) {
            this.alignPreview();
        }
    }

    // Happens before the new layout is painted, so the text does not seem to move
    alignPreview() {
        const top = this.getCounterpart(this.editor) - (this.motion?.distance ?? 0);
        this.setTop(this.previewViewport, top);
        if (this.motion) {
            this.motion.top = top;
        }
    }

    // To be called when the text or its rendering has changed. The positions are measured again
    // when they are needed next time. A new preview has lost its place, so the editor leads.
    refreshMap() {
        this.curve = null;
        if (this.motion?.leader !== this.previewViewport) {
            this.setLeader(this.editor);
        }
    }

    // Leaves both sides where they are until the user scrolls again
    keepPositions() {
        this.acceptPosition(this.editor);
        this.acceptPosition(this.previewViewport);
        this.isAligned = false;
    }

    acceptPosition(side) {
        const top = side.element.scrollTop;
        if (this.motion?.side === side) {
            this.motion.top += top - side.top;
        }
        side.top = top;
    }

    onScroll(side) {
        // Moving a side from here fires a scroll event too
        if (Math.abs(side.element.scrollTop - side.top) < 1) {
            return;
        }
        this.acceptPosition(side);

        // Browsers may shift a side while it is moving, such as to bring the cursor into view.
        // It goes on from there.
        if (this.motion?.side !== side) {
            this.follow(side);
        }
    }

    follow(leader) {
        this.isAligned = true;
        this.setLeader(leader);
        if (this.motion?.leader === leader) {
            return;
        }
        const follower = leader === this.editor ? this.previewViewport : this.editor;
        this.moveSmoothly(follower, () => this.getCounterpart(leader), leader);
    }

    // Moves only the editor, the preview stays where it is
    scrollEditorTo(top) {
        const target = Math.min(Math.max(top, 0), this.getMaxTop(this.editor));
        this.keepPositions();
        this.moveSmoothly(this.editor, () => target);
    }

    moveSmoothly(side, getTarget, leader = null) {
        this.motion = { side, getTarget, leader, top: side.element.scrollTop, distance: 0, time: null };
        this.frame ??= window.requestAnimationFrame(this.step);
    }

    step(time) {
        this.frame = null;
        const { motion } = this;
        if (!motion) {
            return;
        }
        const elapsed = motion.time === null ? 16 : time - motion.time;
        const target = motion.getTarget();
        const remaining = (target - motion.top) * Math.exp(-elapsed / EASE_MS);
        const hasArrived = Math.abs(remaining) < 0.5;

        motion.time = time;
        motion.distance = hasArrived ? 0 : remaining;
        motion.top = target - motion.distance;
        this.setTop(motion.side, motion.top);

        if (hasArrived) {
            this.motion = null;
            return;
        }
        this.frame = window.requestAnimationFrame(this.step);
    }

    setTop(side, top) {
        side.element.scrollTop = top;
        // The browser rounds the position, so remember what it has made of it
        side.top = side.element.scrollTop;
        if (side === this.editor) {
            this.onEditorMove();
        }
    }

    getMaxTop({ element }) {
        return Math.max(element.scrollHeight - element.clientHeight, 0);
    }

    getCounterpart(side) {
        // A scroll event may arrive before the notice that the layout has changed
        const { scrollHeight } = this.previewViewport.element;
        if (this.curve === null || this.curveHeight !== scrollHeight) {
            this.curve = this.createCurve();
            this.curveHeight = scrollHeight;
        }
        const { scrollTop } = side.element;
        return side === this.editor
            ? this.curve.toPreview(scrollTop)
            : this.curve.toEditor(scrollTop);
    }

    // Both sides are aligned at the top of the screen when they are at the top, at the bottom
    // when they are at the bottom, and proportionally in between. This way they reach
    // both ends together, no matter how different their heights are.
    createCurve() {
        const editor = this.editor.element;
        const viewport = this.previewViewport.element;
        const end = { editor: this.getMaxTop(this.editor), preview: this.getMaxTop(this.previewViewport) };
        const editorScale = end.editor / editor.scrollHeight;
        const previewScale = end.preview / viewport.scrollHeight;
        const previewStart = viewport.getBoundingClientRect().top - viewport.scrollTop;
        const lineTops = this.getLineTops();

        const points = [{ editor: 0, preview: 0 }];
        collectLineAnchors(this.preview).forEach(({ line, node }) => {
            const isCollapsed = node.getClientRects().length === 0;
            if (isCollapsed) {
                return;
            }
            const point = {
                editor: lineTops[line] * editorScale,
                preview: (node.getBoundingClientRect().top - previewStart) * previewScale
            };
            const previous = points[points.length - 1];
            // Nested blocks may start on the same line as the block around them
            const isForward = point.editor > previous.editor && point.preview > previous.preview;
            if (isForward && point.editor < end.editor && point.preview < end.preview) {
                points.push(point);
            }
        });
        points.push(end);

        return new ScrollCurve(points, {
            editorWindow: editor.clientHeight * SMOOTHING_WINDOW,
            previewWindow: viewport.clientHeight * SMOOTHING_WINDOW
        });
    }
}

export { ScrollSync };
