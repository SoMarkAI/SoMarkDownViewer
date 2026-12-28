// Results of the same type open and close together in the whole document,
// and stay that way when the preview is rendered again.
class ImageResults {
    constructor(options) {
        this.preview = options.preview;
        this.previewViewport = options.previewViewport;
        this.onToggle = options.onToggle;
        this.collapsedTypes = new Set();
        this.onClick = this.onClick.bind(this);
    }

    start() {
        this.preview.addEventListener("click", this.onClick);
    }

    reset() {
        this.collapsedTypes.clear();
    }

    apply() {
        this.preview.querySelectorAll("[data-img-result]").forEach((result) => {
            result.open = !this.collapsedTypes.has(result.dataset.imgResult);
        });
    }

    onClick(event) {
        const summary = event.target.closest("[data-img-result] > summary");
        if (!summary) {
            return;
        }
        event.preventDefault();
        const type = summary.parentElement.dataset.imgResult;
        if (!this.collapsedTypes.delete(type)) {
            this.collapsedTypes.add(type);
        }

        // Results above may change height too, keep the clicked one in place
        const top = summary.getBoundingClientRect().top;
        this.apply();
        this.previewViewport.scrollTop += summary.getBoundingClientRect().top - top;
        this.onToggle();
    }
}

export { ImageResults };
