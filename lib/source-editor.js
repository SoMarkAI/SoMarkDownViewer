import {
    Compartment,
    EditorState,
    EditorView,
    StreamLanguage,
    Tag,
    closeSearchPanel,
    defaultKeymap,
    drawSelection,
    dropCursor,
    history,
    historyKeymap,
    indentLess,
    indentMore,
    indentUnit,
    keymap,
    lineNumbers,
    rectangularSelection,
    search,
    searchKeymap,
    syntaxHighlighting,
    tagHighlighter
} from "./deps/codemirror.min.js";
import { CLASS_PREFIX, TOKEN_NAMES, somarkdownSyntax } from "./source-syntax.js";

const INDENT = "    ";

// Texts of CodeMirror and their keys in i18n.js
const PHRASES = {
    Find: "search.find",
    Replace: "search.replaceWith",
    next: "search.next",
    previous: "search.previous",
    all: "search.all",
    "match case": "search.matchCase",
    regexp: "search.regexp",
    "by word": "search.byWord",
    replace: "search.replace",
    "replace all": "search.replaceAll",
    close: "search.close",
    "current match": "search.currentMatch",
    "on line": "search.onLine",
    "replaced match on line $": "search.replacedOnLine",
    "replaced $ matches": "search.replacedCount",
    "Go to line": "search.goToLine",
    go: "search.go"
};

// Each part of the syntax gets a CSS class, the colors are in index.css
function createSyntaxHighlighting() {
    const tokenTable = Object.fromEntries(TOKEN_NAMES.map((name) => [name, Tag.define()]));
    return [
        StreamLanguage.define({ ...somarkdownSyntax, tokenTable }),
        syntaxHighlighting(tagHighlighter(TOKEN_NAMES.map((name) => ({
            tag: tokenTable[name],
            class: CLASS_PREFIX + name
        }))))
    ];
}

function insertIndent(view) {
    const { state } = view;
    if (state.selection.ranges.some((range) => !range.empty)) {
        return indentMore(view);
    }
    view.dispatch(state.update(state.replaceSelection(INDENT), { scrollIntoView: true, userEvent: "input" }));
    return true;
}

// The editor on the left side, lines are counted from 0
class SourceEditor {
    constructor({ parent, onInput, onCursorChange, onTextChange }) {
        this.onInput = onInput;
        this.onCursorChange = onCursorChange;
        this.onTextChange = onTextChange;
        this.width = 0;
        this.language = new Compartment();
        this.languageExtensions = [];
        this.extensions = [
            lineNumbers(),
            history(),
            drawSelection(),
            dropCursor(),
            search({ top: true }),
            createSyntaxHighlighting(),
            indentUnit.of(INDENT),
            EditorView.lineWrapping,
            EditorState.allowMultipleSelections.of(true),
            EditorView.clickAddsSelectionRange.of((event) => event.altKey),
            rectangularSelection({ eventFilter: (event) => event.altKey && event.shiftKey }),
            keymap.of([
                { key: "Tab", run: insertIndent, shift: indentLess },
                ...searchKeymap,
                ...historyKeymap,
                ...defaultKeymap
            ]),
            EditorView.updateListener.of((update) => this.onUpdate(update))
        ];
        this.view = new EditorView({ parent, state: this.createState("") });
        new ResizeObserver(() => this.onResize()).observe(this.scroller);
    }

    get scroller() {
        return this.view.scrollDOM;
    }

    get lineHeight() {
        return this.view.defaultLineHeight;
    }

    get lineCount() {
        return this.view.state.doc.lines;
    }

    get value() {
        return this.view.state.doc.toString();
    }

    // Opens another text, which cannot be undone
    set value(text) {
        this.view.setState(this.createState(text));
        this.measureLines();
        this.onTextChange();
    }

    createState(text) {
        const state = EditorState.create({
            doc: text,
            extensions: [this.extensions, this.language.of(this.languageExtensions)]
        });
        return state.update({ selection: { anchor: state.doc.length } }).state;
    }

    translate(getText) {
        const phrases = Object.entries(PHRASES).map(([phrase, key]) => [phrase, getText(key)]);
        this.languageExtensions = [
            EditorState.phrases.of(Object.fromEntries(phrases)),
            EditorView.contentAttributes.of({ "aria-label": getText("panel.source") })
        ];
        // An open panel would keep its old language
        closeSearchPanel(this.view);
        this.view.dispatch({ effects: this.language.reconfigure(this.languageExtensions) });
    }

    getCursorLine() {
        const { doc, selection } = this.view.state;
        return doc.lineAt(selection.main.head).number - 1;
    }

    // Does not scroll
    moveCursorToLine(line) {
        this.view.focus();
        this.view.dispatch({ selection: { anchor: this.getLine(line).from } });
    }

    // Distance to the top of the text. A long line wraps into several rows, so this depends on
    // all lines above it.
    getLineTop(line) {
        return this.view.documentPadding.top + this.view.lineBlockAt(this.getLine(line).from).top;
    }

    getLine(line) {
        return this.view.state.doc.line(Math.min(line + 1, this.lineCount));
    }

    onUpdate(update) {
        if (update.docChanged) {
            const { from, to } = this.view.viewport;
            let isOutside = false;
            update.changes.iterChangedRanges((oldStart, oldEnd, start, end) => {
                isOutside ||= start < from || end > to;
            });
            if (isOutside) {
                this.measureLines();
            }
            this.onTextChange();
            this.onInput();
        }
        if (update.docChanged || update.selectionSet || update.focusChanged) {
            this.onCursorChange();
        }
    }

    // Lines wrap at other places now. ScrollSync notices the resizing by itself, right after this.
    onResize() {
        const width = this.scroller.clientWidth;
        if (width === this.width) {
            return;
        }
        this.width = width;
        this.measureLines();
    }

    // CodeMirror only lays out the lines on the screen and guesses the height of all others, which
    // is far off for long paragraphs. Synchronized scrolling has to know where each line is, so all
    // lines are laid out once, as for printing. CodeMirror remembers their heights from then on.
    // `viewState` is not part of its public API, so check this after updating CodeMirror.
    measureLines() {
        const { viewState } = this.view;
        viewState.printing = true;
        viewState.mustMeasureContent = true;
        this.view.measure();
        viewState.printing = false;
        this.view.measure();
    }

    // CodeMirror usually does this after the next scroll event, so a long jump would show a gap
    drawVisibleLines() {
        this.view.measure();
    }
}

export { SourceEditor };
