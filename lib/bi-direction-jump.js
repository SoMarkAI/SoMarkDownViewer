import { closestLineNode, collectLineAnchors, getLine } from "./line-anchors.js";

class BiDirectionJump {
    constructor(options) {
        this.editor = options.editor;
        this.preview = options.preview;
        this.previewViewport = options.previewViewport;
        this.scrollEditorTo = options.scrollEditorTo;
        this.mappedNodes = [];
        this.activeNode = null;
        this.hoverNode = null;
        this.onPreviewMouseOver = this.onPreviewMouseOver.bind(this);
        this.onPreviewMouseLeave = this.onPreviewMouseLeave.bind(this);
        this.onPreviewClick = this.onPreviewClick.bind(this);
        this.onPreviewDoubleClick = this.onPreviewDoubleClick.bind(this);
    }

    start() {
        this.preview.addEventListener("mouseover", this.onPreviewMouseOver);
        this.preview.addEventListener("mouseleave", this.onPreviewMouseLeave);
        this.preview.addEventListener("click", this.onPreviewClick);
        this.preview.addEventListener("dblclick", this.onPreviewDoubleClick);
        this.refreshMap();
    }

    refreshMap() {
        this.mappedNodes = collectLineAnchors(this.preview).sort((a, b) => a.line - b.line);
        this.mappedNodes.forEach(({ node }) => node.classList.add("bi-direction-jump__target"));
        this.activeNode = null;
        this.hoverNode = null;
        this.syncPreviewHighlight();
    }

    onPreviewMouseOver(event) {
        const target = closestLineNode(event.target, this.preview);
        if (target) {
            this.setHoverNode(target);
        }
    }

    onPreviewMouseLeave() {
        this.setHoverNode(null);
    }

    // A link to another part of the document, such as the table of contents, moves both sides
    onPreviewClick(event) {
        const link = event.target.closest("a[href^='#']");
        const target = link ? this.findLinkTarget(link) : null;
        const node = target ? closestLineNode(target, this.preview) : null;
        if (!node) {
            return;
        }
        // The browser does the same after this event, but then the new position is not known here
        target.scrollIntoView();
        this.alignEditorWithNode(node);
    }

    findLinkTarget(link) {
        const id = link.getAttribute("href").slice(1);
        return id ? this.preview.querySelector(`[id="${CSS.escape(id)}"]`) : null;
    }

    onPreviewDoubleClick(event) {
        // Clicking the title of an image result only opens or closes it
        if (event.target.closest("[data-img-result] > summary")) {
            return;
        }
        const target = closestLineNode(event.target, this.preview);
        const line = target ? getLine(target) : Number.NaN;
        if (Number.isNaN(line)) {
            return;
        }
        this.editor.moveCursorToLine(line);
        if (!this.isEditorLineVisible(line)) {
            this.alignEditorWithNode(target);
        }
        this.syncPreviewHighlight();
    }

    syncPreviewHighlight() {
        const target = this.findBestMatchNode(this.editor.getCursorLine());
        this.setActiveNode(target);
    }

    findBestMatchNode(line) {
        if (this.mappedNodes.length === 0) {
            return null;
        }
        let bestNode = null;
        let bestLine = -1;
        for (let index = 0; index < this.mappedNodes.length; index += 1) {
            const entry = this.mappedNodes[index];
            if (entry.line > line) {
                break;
            }
            if (entry.line >= bestLine) {
                bestLine = entry.line;
                bestNode = entry.node;
            }
        }
        if (bestNode) {
            return bestNode;
        }
        return this.mappedNodes[0].node;
    }

    setActiveNode(node) {
        if (this.activeNode && this.activeNode !== node) {
            this.activeNode.classList.remove("bi-direction-jump__target--active");
        }
        this.activeNode = node;
        if (this.activeNode) {
            this.activeNode.classList.add("bi-direction-jump__target--active");
        }
    }

    setHoverNode(node) {
        if (this.hoverNode && this.hoverNode !== node) {
            this.hoverNode.classList.remove("bi-direction-jump__target--hover");
        }
        this.hoverNode = node;
        if (this.hoverNode) {
            this.hoverNode.classList.add("bi-direction-jump__target--hover");
        }
    }

    isEditorLineVisible(line) {
        const { scroller, lineHeight } = this.editor;
        const lineTop = this.editor.getLineTop(line);
        const viewportBottom = scroller.scrollTop + scroller.clientHeight;
        return lineTop >= scroller.scrollTop && lineTop + lineHeight <= viewportBottom;
    }

    // Shows the line of a block at the same height as the block in the preview
    alignEditorWithNode(node) {
        const { scroller, lineHeight } = this.editor;
        const lineTop = this.editor.getLineTop(getLine(node));
        const nodeOffset = node.getBoundingClientRect().top - this.previewViewport.getBoundingClientRect().top;
        const maxOffset = Math.max(scroller.clientHeight - lineHeight, 0);
        this.scrollEditorTo(lineTop - Math.min(Math.max(nodeOffset, 0), maxOffset));
    }
}

export { BiDirectionJump };
