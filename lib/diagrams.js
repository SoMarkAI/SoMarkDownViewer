const MERMAID_URL = new URL("./deps/mermaid.min.js", import.meta.url).href;

// Mermaid themes of each style, for light and dark mode
const DIAGRAM_STYLES = {
    default: { light: "default", dark: "dark" },
    classic: { light: "classic", dark: "classic-dark" },
    neo: { light: "neo", dark: "neo-dark" }
};

let loading = null;

// Mermaid is a large file, so it is loaded only when a document has a diagram
function loadMermaid() {
    loading ??= new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = MERMAID_URL;
        script.onload = () => {
            // SoMarkDown draws the diagrams, Mermaid should not look for them in the page
            window.mermaid.initialize({ startOnLoad: false });
            resolve();
        };
        script.onerror = () => {
            script.remove();
            loading = null;
            reject(new Error(`Failed to load ${MERMAID_URL}`));
        };
        document.head.append(script);
    });
    return loading;
}

// Counts the diagrams that SoMarkDown has rendered as source code
function countUndrawnDiagrams(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    return template.content.querySelectorAll("pre.mermaid, code.language-mermaid").length;
}

export { DIAGRAM_STYLES, countUndrawnDiagrams, loadMermaid };
