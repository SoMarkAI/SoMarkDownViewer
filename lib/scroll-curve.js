const SAMPLES_PER_WINDOW = 16;

function findSegment(xs, x) {
    let low = 0;
    let high = xs.length - 1;
    while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (xs[middle] <= x) {
            low = middle;
        } else {
            high = middle;
        }
    }
    return low;
}

function interpolate(xs, ys, x) {
    const last = xs.length - 1;
    if (x <= xs[0]) {
        return ys[0];
    }
    if (x >= xs[last]) {
        return ys[last];
    }
    const index = findSegment(xs, x);
    const span = xs[index + 1] - xs[index];
    const ratio = span > 0 ? (x - xs[index]) / span : 0;
    return ys[index] + (ys[index + 1] - ys[index]) * ratio;
}

// Replaces every point of the curve with the average of the window around it.
// Beyond its ends the curve goes on as its own mirror image, which keeps both ends in place.
function smooth(xs, ys, windowSize) {
    const length = xs[xs.length - 1];
    const height = ys[ys.length - 1];
    const half = Math.min(windowSize / 2, length);
    // One side is too short to be scrolled
    if (half <= 0) {
        return [xs, ys];
    }

    const areas = [0];
    for (let index = 1; index < xs.length; index += 1) {
        const width = xs[index] - xs[index - 1];
        areas.push(areas[index - 1] + (width * (ys[index] + ys[index - 1])) / 2);
    }
    const areaInside = (x) => {
        const index = findSegment(xs, x);
        return areas[index] + ((x - xs[index]) * (ys[index] + interpolate(xs, ys, x))) / 2;
    };
    const areaUpTo = (x) => {
        if (x > length) {
            return 2 * height * (x - length) + areaInside(2 * length - x);
        }
        return areaInside(Math.abs(x));
    };

    const steps = Math.ceil((length * SAMPLES_PER_WINDOW) / (half * 2));
    const nextXs = [];
    const nextYs = [];
    for (let step = 0; step <= steps; step += 1) {
        const x = (length * step) / steps;
        nextXs.push(x);
        nextYs.push((areaUpTo(x + half) - areaUpTo(x - half)) / (half * 2));
    }
    nextYs[0] = 0;
    nextYs[steps] = height;
    return [nextXs, nextYs];
}

// Tells how far one side is scrolled when the other side is scrolled to a given position.
//
// The curve starts where both sides are at the top, ends where both are at the bottom,
// and connects the anchors in between. An image is one line in the source but may fill the
// whole preview, and going straight from anchor to anchor would rush past it. Averaging
// over part of the screen in both directions spreads such places out.
class ScrollCurve {
    constructor(points, { editorWindow, previewWindow }) {
        const editor = points.map((point) => point.editor);
        const preview = points.map((point) => point.preview);
        const [editorSamples, previewSamples] = smooth(editor, preview, editorWindow);
        [this.preview, this.editor] = smooth(previewSamples, editorSamples, previewWindow);
    }

    toPreview(editorTop) {
        return interpolate(this.editor, this.preview, editorTop);
    }

    toEditor(previewTop) {
        return interpolate(this.preview, this.editor, previewTop);
    }
}

export { ScrollCurve };
