const LINE_SELECTOR = "[data-line]";

// Text inside the cells of an HTML table counts its lines from the start of the cell,
// so the table itself stands for everything in it.
function closestLineNode(node, preview) {
    let anchor = node.closest(LINE_SELECTOR);
    while (anchor) {
        const cell = anchor.closest("td, th");
        if (!cell || cell === anchor) {
            break;
        }
        anchor = cell.closest(LINE_SELECTOR);
    }
    return anchor && preview.contains(anchor) ? anchor : null;
}

function getLine(node) {
    return Number.parseInt(node.getAttribute("data-line"), 10);
}

// Blocks of the preview that belong to a line of the source, lines are counted from 0
function collectLineAnchors(preview) {
    return Array.from(preview.querySelectorAll(LINE_SELECTOR))
        .filter((node) => closestLineNode(node, preview) === node)
        .map((node) => ({ line: getLine(node), node }))
        .filter((anchor) => !Number.isNaN(anchor.line));
}

export { closestLineNode, collectLineAnchors, getLine };
