// Splits the source into colored parts. Unlike in common Markdown, the cells of an HTML table contain
// Markdown too, so tags and Markdown are read side by side.
//
// The editor reads one line after another and keeps a state in between. It returns to an earlier
// state after a change, so the state only has values that can be copied.

const CLASS_PREFIX = "syntax-";
// CodeMirror has a meaning of its own for some short names, such as "tag" and "attribute"
const TOKEN_NAMES = [
    "mark", // Characters that are not shown in the preview, such as ** and $
    "heading",
    "strong",
    "emphasis",
    "strike",
    "highlight",
    "marker", // Start of a list item, a quote or a caption, and checkboxes
    "code",
    "math",
    "command", // LaTeX command
    "link",
    "url",
    "string",
    "tag-name",
    "annotation", // Tags that only SoMarkDown has
    "attribute-name",
    "escape",
    "comment"
];

const ANNOTATION_TAGS = new Set(["hw", "blank", "unclear", "stamp", "footnote", "chemmd", "mermaid"]);
// The content of these tags is not Markdown
const SOURCE_TAGS = new Set(["mermaid", "chemmd", "pre", "script", "style", "textarea"]);
const INLINE_SOURCE_TAGS = new Set(["code", "kbd", "samp"]);

const EMPHASIS = {
    "***": "strong emphasis",
    "___": "strong emphasis",
    "**": "strong",
    "__": "strong",
    "*": "emphasis",
    _: "emphasis",
    "~~": "strike",
    "==": "highlight",
    "^": "",
    "~": ""
};

const ATTRIBUTE = "[^\\s\"'<>/=]+(?:\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s\"'=<>`]+))?";
const OPEN_ATTRIBUTE = "[^\\s\"'<>/=]+\\s*=\\s*(?:\"[^\"]*|'[^']*)";
const LINK_TARGET = "\\(\\s*(?:<[^<>]*>|(?:[^\\s()\\\\]|\\\\.|\\((?:[^\\s()\\\\]|\\\\.)*\\))*)"
    + "(?:\\s+(?:\"(?:[^\"\\\\]|\\\\.)*\"|'(?:[^'\\\\]|\\\\.)*'))?\\s*\\)";

// All patterns are sticky: they have to match right at the current position
const BLANK = /\s*$/y;
const SPACES = /\s+/y;
const QUOTE = />/y;
const QUOTE_AHEAD = /\s*>/y;
const LIST_ITEM = /(?:[-+*]|\d{1,9}[.)])(?=\s|$)/y;
const RULE = /(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,}|=+\s*)$/y;
const HEADING = /#{1,6}(?=\s|$)/y;
const CAPTION = /:(?= )/y;
const TOC = /\[\[toc\]\]/iy;
const FENCE = /(`{3,}(?=[^`]*$)|~{3,})\s*/y;
const ENVIRONMENT = /\\begin\s*\{[^{}]+\}/y;
const REFERENCE = /\[(?![xX ]\])[^\]]+\](?=:\s*\S)/y;
const DELIMITER_ROW = /\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/y;

const COMMAND = /\\(?:[a-zA-Z]+|.|$)/y;
const ESCAPE = /\\[!-/:-@[-`{-~]|&(?:#\d+|#x[\da-f]+|[a-z][\da-z]*);/iy;
const CHECKBOX = /\[[ xX]\](?!\()/y;
const AUTOLINK = /<(?:[a-z][a-z\d+.-]+:[^\s<>]*|[\w.+-]+@[\w.-]+)>/iy;
const BARE_URL = /(?:https?:\/\/|www\.)[^\s<>"'`|，。；：、！？（）《》「」【】]*[^\s<>"'`|，。；：、！？（）《》「」【】.,;:!?)\]*_~=]/iy;
const LINK = new RegExp(`!?\\[(?:[^\\[\\]\\\\]|\\\\.|\\[[^\\[\\]]*\\])*\\]${LINK_TARGET}`, "y");
// The description of an image may contain brackets without a counterpart
const IMAGE = new RegExp(`!\\[.*?\\]${LINK_TARGET}`, "y");
const LINK_END = new RegExp(`\\]${LINK_TARGET}$`);
const REFERENCE_LINK = /!?\[[^[\]]+\]\[[^[\]]*\]/y;
const LINK_TITLE = /(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')(?=\s*\))/y;
const TAG_START = /<\/?([a-z][\w-]*)(?=[\s/>]|$)/iy;
const TAG_REST = new RegExp(`(?:\\s+${ATTRIBUTE})*\\s*/?>`, "y");
const TAG_REST_ON_NEXT_LINE = new RegExp(`(?:\\s+${ATTRIBUTE})*(?:\\s+${OPEN_ATTRIBUTE}|\\s*)$`, "y");
const TAG_NAME = /[a-z][\w-]*/iy;
const NEXT_INLINE = /[\\`$<&![\]*_~=^|]|https?:\/\/|www\./gi;

function matchAt(pattern, text, position) {
    pattern.lastIndex = position;
    return pattern.exec(text);
}

function countRun(text, position) {
    let end = position;
    while (text[end] === text[position]) {
        end += 1;
    }
    return end - position;
}

function isEscaped(text, position) {
    let start = position;
    while (text[start - 1] === "\\") {
        start -= 1;
    }
    return (position - start) % 2 === 1;
}

// Position of the next `text` that is not escaped, or -1
function findUnescaped(line, text, from) {
    let position = line.indexOf(text, from);
    while (position !== -1 && isEscaped(line, position)) {
        position = line.indexOf(text, position + 1);
    }
    return position;
}

function isSpace(character) {
    return character === undefined || /\s/.test(character);
}

function isWord(character) {
    return character !== undefined && /[\p{L}\p{N}]/u.test(character);
}

function canCloseEmphasis(line, position, marker) {
    const isInsideWord = marker[0] === "_" && isWord(line[position + marker.length]);
    return !isSpace(line[position - 1]) && !isInsideWord && !isEscaped(line, position);
}

function hasClosingEmphasis(line, from, marker) {
    let position = line.indexOf(marker, from + 1);
    while (position !== -1) {
        const run = countRun(line, position);
        const isLongEnough = marker.length > 1 || run !== 2;
        if (isLongEnough && canCloseEmphasis(line, position, marker)) {
            // Superscripts and subscripts are a single word
            return !"^~".includes(marker) || !/\s/.test(line.slice(from, position));
        }
        position = line.indexOf(marker, position + run);
    }
    return false;
}

class SourceTokenizer {
    constructor(stream, state) {
        this.stream = stream;
        this.state = state;
        this.line = stream.string;
    }

    get position() {
        return this.stream.pos;
    }

    take(length, names = "") {
        this.stream.pos = Math.min(this.stream.pos + length, this.line.length);
        return names;
    }

    // Takes everything up to `end`, or the rest of the line when there is no end
    takeUntil(end, names = "") {
        return this.take((end === -1 ? this.line.length : end) - this.position, names);
    }

    match(pattern) {
        return matchAt(pattern, this.line, this.position);
    }

    read() {
        const { state } = this;
        if (this.stream.sol()) {
            this.startLine();
        }
        if (state.openQuotes > 0) {
            if (this.match(QUOTE_AHEAD)) {
                return this.readQuoteOfBlock();
            }
            // Code and formulas in a quote end together with it
            state.block = "";
            state.quoteDepth = 0;
            state.openQuotes = 0;
        }
        if (state.tag) {
            return this.readTag();
        }
        if (state.block) {
            return this.readBlock();
        }
        if (state.isLineStart) {
            return this.readLineStart();
        }
        return this.readInline();
    }

    startLine() {
        const { state } = this;
        const isBlank = Boolean(this.match(BLANK));
        state.isLineStart = true;
        state.isHeading = false;
        state.isTableRow = false;
        state.isAfterBlank = state.isBlank;
        state.isBlank = isBlank;
        state.emphasis = [];
        state.linkEnd = -1;
        state.linkTarget = -1;
        if (isBlank) {
            endParagraph(state);
        }
        if (!state.block) {
            state.quoteDepth = 0;
        }
        state.openQuotes = state.quoteDepth;
    }

    readQuoteOfBlock() {
        const spaces = this.match(SPACES);
        if (spaces) {
            return this.take(spaces[0].length);
        }
        this.state.openQuotes -= 1;
        return this.take(1, "mark");
    }

    readLineStart() {
        const { state, line, position } = this;
        const spaces = this.match(SPACES);
        if (spaces) {
            return this.take(spaces[0].length);
        }
        if (this.match(QUOTE)) {
            state.quoteDepth += 1;
            return this.take(1, "mark");
        }

        const rule = this.match(RULE);
        if (rule && (rule[0][0] !== "=" || !state.isAfterBlank)) {
            return this.take(rule[0].length, "mark");
        }
        const item = this.match(LIST_ITEM);
        if (item) {
            return this.take(item[0].length, "marker");
        }

        state.isLineStart = false;
        const heading = this.match(HEADING);
        if (heading) {
            state.isHeading = true;
            return this.take(heading[0].length, "mark");
        }
        if (this.match(CAPTION)) {
            return this.take(1, "marker");
        }
        const toc = this.match(TOC);
        if (toc) {
            return this.take(toc[0].length, "annotation");
        }
        const fence = this.match(FENCE);
        if (fence) {
            state.block = "fence";
            state.blockEnd = fence[1];
            state.isBlockInfo = position + fence[0].length < line.length;
            return this.take(fence[0].length, "mark");
        }
        if (state.isAfterBlank && this.match(ENVIRONMENT)) {
            state.block = "environment";
            state.depth = 0;
            return this.readBlock();
        }
        if (line.startsWith("$$", position)) {
            return this.openDisplayMath(true);
        }
        const reference = this.match(REFERENCE);
        if (reference) {
            return this.take(reference[0].length, "link");
        }
        if (line.includes("|", position) && this.match(DELIMITER_ROW)) {
            return this.take(line.length, "mark");
        }
        state.isTableRow = line[position] === "|";
        return this.readInline();
    }

    readBlock() {
        const { state, line, position } = this;
        const isFirst = state.isLineStart;
        state.isLineStart = false;

        if (state.block === "fence") {
            if (state.isBlockInfo) {
                state.isBlockInfo = false;
                return this.take(line.length, "attribute-name");
            }
            const text = line.slice(position).trim();
            const isEnd = isFirst && text.startsWith(state.blockEnd) && countRun(text, 0) === text.length;
            if (isEnd) {
                state.block = "";
            }
            return this.take(line.length, isEnd ? "mark" : "code");
        }

        if (state.block === "comment") {
            const end = line.indexOf("-->", position);
            if (end !== -1) {
                state.block = "";
            }
            return this.takeUntil(end === -1 ? -1 : end + 3, "comment");
        }

        if (state.block === "source") {
            const end = line.slice(position).search(new RegExp(`</${state.blockEnd}\\s*>`, "i"));
            if (end === 0) {
                state.block = "";
                return this.readInline();
            }
            return this.takeUntil(end === -1 ? -1 : position + end, "code");
        }

        return this.readMath();
    }

    // `$...$` and `$$...$$` end with the same characters, an environment with its last \end
    readMath() {
        const { state, line, position } = this;
        const isEnvironment = state.block === "environment";
        if (!isEnvironment && line.startsWith(state.blockEnd, position)) {
            state.block = "";
            return this.take(state.blockEnd.length, "mark");
        }

        const command = this.match(COMMAND);
        if (command) {
            if (command[0] === "\\begin") {
                state.depth += 1;
            } else if (command[0] === "\\end") {
                state.depth -= 1;
            }
            return this.take(command[0].length, "command");
        }

        const isLastName = isEnvironment && state.depth === 0;
        if (isLastName) {
            state.block = "";
            const name = this.match(/\s*\{[^{}]*\}/y);
            return this.take(name ? name[0].length : 1, "math");
        }

        const ends = [line.indexOf("\\", position + 1)];
        if (!isEnvironment) {
            ends.push(line.indexOf(state.blockEnd, position + 1));
        }
        const end = Math.min(...ends.map((value) => (value === -1 ? line.length : value)));
        return this.takeUntil(end, "math");
    }

    openDisplayMath(isBlock) {
        const { state } = this;
        state.block = "math";
        state.blockEnd = "$$";
        // A formula inside a paragraph ends with it at the latest
        state.isInParagraph = !isBlock;
        return this.take(2, "mark");
    }

    readInline() {
        const { state, position } = this;
        if (position >= state.linkEnd) {
            state.linkTarget = -1;
        }
        if (state.linkTarget !== -1 && position >= state.linkTarget) {
            return this.readLinkTarget();
        }
        const names = this.readInlineToken();
        const context = [
            state.isHeading ? "heading" : "",
            state.linkTarget !== -1 ? "link" : "",
            ...state.emphasis.map((marker) => EMPHASIS[marker])
        ];
        // Text keeps the style of what is around it, everything else has a style of its own
        return names || context.filter(Boolean).join(" ");
    }

    readInlineToken() {
        const { state, line, position } = this;
        switch (line[position]) {
            case "\\":
            case "&": {
                const escape = this.match(ESCAPE);
                return escape ? this.take(escape[0].length, "escape") : this.take(1);
            }
            case "`":
                return this.readCode();
            case "$":
                return this.readDollar();
            case "<":
                return this.readAngleBracket();
            case "!":
            case "[":
                return this.readBracket();
            case "|":
                return this.take(1, state.isTableRow ? "mark" : "");
            case "*":
            case "_":
            case "~":
            case "=":
            case "^":
                return this.readEmphasis();
            default:
                return this.readText();
        }
    }

    readText() {
        const { line, position } = this;
        const url = isWord(line[position - 1]) ? null : this.match(BARE_URL);
        if (url) {
            return this.take(url[0].length, "url");
        }
        const next = matchAt(NEXT_INLINE, line, position + 1);
        return this.takeUntil(next ? next.index : -1);
    }

    readCode() {
        const { line, position } = this;
        const run = countRun(line, position);
        let end = line.indexOf("`", position + run);
        while (end !== -1 && countRun(line, end) !== run) {
            end = line.indexOf("`", end + countRun(line, end));
        }
        return end === -1 ? this.take(run) : this.takeUntil(end + run, "code");
    }

    readDollar() {
        const { state, line, position } = this;
        const run = countRun(line, position);
        if (run === 2) {
            return this.openDisplayMath(false);
        }
        const end = run === 1 ? findUnescaped(line, "$", position + 1) : -1;
        if (end === -1 || line[end + 1] === "$") {
            return this.take(run);
        }
        state.block = "math";
        state.blockEnd = "$";
        state.isInParagraph = true;
        return this.take(1, "mark");
    }

    readAngleBracket() {
        const { state, line, position } = this;
        if (line.startsWith("<!--", position)) {
            state.block = "comment";
            return this.readBlock();
        }
        const autolink = this.match(AUTOLINK);
        if (autolink) {
            return this.take(autolink[0].length, "url");
        }

        const start = this.match(TAG_START);
        const end = start ? position + start[0].length : -1;
        const isTag = start && (
            matchAt(TAG_REST, line, end)
            // A tag may go on in the next line, but `a <b and c` is just text
            || (/^\s*$/.test(line.slice(0, position)) && matchAt(TAG_REST_ON_NEXT_LINE, line, end))
        );
        if (!isTag) {
            return this.take(1);
        }
        state.tag = start[1].toLowerCase();
        state.isClosingTag = line[position + 1] === "/";
        state.tagPart = "name";
        return this.take(state.isClosingTag ? 2 : 1, "mark");
    }

    readTag() {
        const { state, line, position } = this;
        state.isLineStart = false;

        if (state.tagPart === "name") {
            state.tagPart = "attributes";
            return this.take(this.match(TAG_NAME)[0].length, ANNOTATION_TAGS.has(state.tag) ? "annotation" : "tag-name");
        }
        if (state.tagPart === '"' || state.tagPart === "'") {
            const end = line.indexOf(state.tagPart, position);
            if (end !== -1) {
                state.tagPart = "attributes";
            }
            return this.takeUntil(end === -1 ? -1 : end + 1, "string");
        }

        const character = line[position];
        if (character === ">") {
            this.endTag();
            return this.take(1, "mark");
        }
        if (character === '"' || character === "'") {
            state.tagPart = character;
            return this.take(1, "string");
        }
        if (character === "=") {
            state.tagPart = "value";
            return this.take(1, "mark");
        }
        const spaces = this.match(SPACES);
        if (spaces) {
            return this.take(spaces[0].length);
        }
        const word = this.match(state.tagPart === "value" ? /[^\s"'=<>`]+/y : /[^\s"'<>/=]+/y);
        const names = state.tagPart === "value" ? "string" : "attribute-name";
        state.tagPart = "attributes";
        return word ? this.take(word[0].length, names) : this.take(1, "mark");
    }

    endTag() {
        const { state, line, position } = this;
        const { tag } = state;
        const isOpen = !state.isClosingTag && line[position - 1] !== "/";
        state.tag = "";

        const hasEnd = () => line.toLowerCase().includes(`</${tag}`, position);
        if (isOpen && (SOURCE_TAGS.has(tag) || (INLINE_SOURCE_TAGS.has(tag) && hasEnd()))) {
            state.block = "source";
            state.blockEnd = tag;
            state.isInParagraph = false;
        }
    }

    readBracket() {
        const { state, line, position } = this;
        const checkbox = this.match(CHECKBOX);
        if (checkbox) {
            return this.take(checkbox[0].length, "marker");
        }

        const isImage = line[position] === "!";
        const link = state.linkTarget === -1 && (this.match(LINK) || (isImage && this.match(IMAGE)));
        if (link) {
            const [target] = link[0].match(LINK_END);
            state.linkTarget = position + link[0].length - target.length;
            state.linkEnd = position + link[0].length;
            return this.take(isImage ? 2 : 1, "mark");
        }

        const reference = this.match(REFERENCE_LINK);
        return reference ? this.take(reference[0].length, "link") : this.take(1);
    }

    // `](address "title")`
    readLinkTarget() {
        const { state, line, position } = this;
        if (position === state.linkTarget) {
            return this.take(2, "mark");
        }
        if (position === state.linkEnd - 1) {
            state.linkTarget = -1;
            return this.take(1, "mark");
        }
        const spaces = this.match(SPACES);
        if (spaces) {
            return this.take(spaces[0].length);
        }
        const title = isSpace(line[position - 1]) ? this.match(LINK_TITLE) : null;
        if (title) {
            return this.take(title[0].length, "string");
        }
        const address = this.match(/<[^<>]*>|\S+/y)[0];
        return this.take(Math.min(address.length, state.linkEnd - 1 - position), "url");
    }

    readEmphasis() {
        const { state, line, position } = this;
        const character = line[position];
        const run = countRun(line, position);
        const open = state.emphasis[state.emphasis.length - 1];

        if (open && line.startsWith(open, position) && canCloseEmphasis(line, position, open)) {
            // The ** in `*a **b** c*` opens something new
            const isNested = open.length === 1 && run === 2 && hasClosingEmphasis(line, position + 2, character.repeat(2));
            if (!isNested) {
                state.emphasis = state.emphasis.slice(0, -1);
                return this.take(open.length, "mark");
            }
        }

        const isBlank = character === "_" && run >= 5;
        const isInsideWord = character === "_" && isWord(line[position - 1]);
        const marker = character.repeat(run);
        const canOpen = marker in EMPHASIS && !isBlank && !isInsideWord && !isSpace(line[position + run])
            && !state.emphasis.includes(marker) && hasClosingEmphasis(line, position + run, marker);
        if (canOpen) {
            state.emphasis = [...state.emphasis, marker];
            return this.take(run, "mark");
        }

        // `***a** b*` opens both markers one after the other
        const isCombined = run === 3 && "*_".includes(character) && !isInsideWord && !isSpace(line[position + run])
            && hasClosingEmphasis(line, position + run, character);
        if (isCombined) {
            const isStrongInside = line.indexOf(character.repeat(2), position + run) < line.lastIndexOf(character);
            state.emphasis = [...state.emphasis, ...(isStrongInside ? [character, character.repeat(2)] : [character])];
            return this.take(run, "mark");
        }
        return this.take(run);
    }
}

// What is not closed within a paragraph is not a formula or a tag
function endParagraph(state) {
    state.tag = "";
    if (state.block === "math" && state.isInParagraph) {
        state.block = "";
    }
}

const somarkdownSyntax = {
    name: "somarkdown",

    startState() {
        return {
            isLineStart: true,
            isBlank: true,
            isAfterBlank: true,
            isHeading: false,
            isTableRow: false,
            quoteDepth: 0,
            openQuotes: 0,
            emphasis: [],
            linkTarget: -1,
            linkEnd: -1,
            // What goes on over several lines: "fence", "math", "environment", "comment" or "source"
            block: "",
            blockEnd: "",
            isBlockInfo: false,
            isInParagraph: false,
            depth: 0,
            tag: "",
            tagPart: "",
            isClosingTag: false
        };
    },

    token(stream, state) {
        return new SourceTokenizer(stream, state).read() || null;
    },

    blankLine(state) {
        state.isBlank = true;
        endParagraph(state);
    },

    languageData: {
        commentTokens: { block: { open: "<!--", close: "-->" } }
    }
};

export { CLASS_PREFIX, TOKEN_NAMES, somarkdownSyntax };
