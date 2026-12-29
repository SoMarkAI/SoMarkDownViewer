import { closestLineNode, collectLineAnchors, getLine } from "./line-anchors.js";

class BiDirectionJump {
    constructor(options) {
        this.editor = options.editor;
        this.preview = options.preview;
        this.previewViewport = options.previewViewport;
        this.getLineTops = options.getLineTops;
        this.scrollEditorTo = options.scrollEditorTo;
        this.mappedNodes = [];
        this.activeNode = null;
        this.hoverNode = null;
        this.onEditorCursorChange = this.onEditorCursorChange.bind(this);
        this.onPreviewMouseOver = this.onPreviewMouseOver.bind(this);
        this.onPreviewMouseLeave = this.onPreviewMouseLeave.bind(this);
        this.onPreviewClick = this.onPreviewClick.bind(this);
        this.onPreviewDoubleClick = this.onPreviewDoubleClick.bind(this);
    }

    start() {
        this.editor.addEventListener("click", this.onEditorCursorChange);
        this.editor.addEventListener("keyup", this.onEditorCursorChange);
        this.editor.addEventListener("input", this.onEditorCursorChange);
        this.editor.addEventListener("focus", this.onEditorCursorChange);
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

    onEditorCursorChange() {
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
        const cursorPos = this.getLineStartPos(this.editor.value, line);
        this.editor.focus({ preventScroll: true });
        this.editor.setSelectionRange(cursorPos, cursorPos);
        if (!this.isEditorLineVisible(line)) {
            this.alignEditorWithNode(target);
        }
        this.syncPreviewHighlight();
    }

    syncPreviewHighlight() {
        const line = this.getCursorLine(this.editor);
        const target = this.findBestMatchNode(line);
        this.setActiveNode(target);
    }

    getCursorLine(textarea) {
        const cursorPos = textarea.selectionStart;
        const textBeforeCursor = textarea.value.slice(0, cursorPos);
        return textBeforeCursor.split("\n").length - 1;
    }

    getLineStartPos(text, line) {
        if (line <= 0) {
            return 0;
        }
        let currentLine = 0;
        let index = 0;
        const textLength = text.length;
        while (index < textLength && currentLine < line) {
            if (text.charCodeAt(index) === 10) {
                currentLine += 1;
            }
            index += 1;
        }
        return index;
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

    getEditorLineHeight() {
        return Number.parseFloat(window.getComputedStyle(this.editor).lineHeight) || 22;
    }

    isEditorLineVisible(line) {
        const lineTop = this.getLineTops()[line];
        const viewportTop = this.editor.scrollTop;
        const viewportBottom = viewportTop + this.editor.clientHeight;
        return lineTop >= viewportTop && lineTop + this.getEditorLineHeight() <= viewportBottom;
    }

    // Shows the line of a block at the same height as the block in the preview
    alignEditorWithNode(node) {
        const lineTop = this.getLineTops()[getLine(node)];
        const nodeOffset = node.getBoundingClientRect().top - this.previewViewport.getBoundingClientRect().top;
        const maxOffset = Math.max(this.editor.clientHeight - this.getEditorLineHeight(), 0);
        this.scrollEditorTo(lineTop - Math.min(Math.max(nodeOffset, 0), maxOffset));
    }
}

export { BiDirectionJump };
