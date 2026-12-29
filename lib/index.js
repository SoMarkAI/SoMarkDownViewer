import { I18nManager } from "./i18n.js";
import { ScrollSync } from "./sync-scroll.js";
import { BiDirectionJump } from "./bi-direction-jump.js";
import { ImageResults } from "./image-results.js";
import { DIAGRAM_STYLES, countUndrawnDiagrams, loadMermaid } from "./diagrams.js";
import { HistoryPanel } from "./history-panel.js";
import {
    AutosaveController,
    EditorSession,
    LocalDocStore,
    downloadTextFile
} from "./local-documents.js";

const THEMES = ["dark", "light", "academic"];

class SoMarkDownViewerApp {
    constructor() {
        this.elements = {
            appContainer: document.getElementById("app-container"),
            markdownContent: document.getElementById("markdown-content"),
            splitter: document.getElementById("markdown-splitter"),
            sourceTitle: document.querySelector(".markdown-source-title"),
            previewTitle: document.querySelector(".markdown-preview-title"),
            filePath: document.getElementById("file-path"),
            saveStatus: document.getElementById("save-status"),
            source: document.getElementById("markdown-source"),
            preview: document.getElementById("markdown-preview"),
            previewViewport: document.getElementById("preview-viewport"),
            lineNumbers: document.getElementById("line-numbers"),
            lineNumbersInner: document.getElementById("line-numbers-inner"),
            lineCountText: document.getElementById("line-count-text"),
            settingPanel: document.getElementById("setting-panel"),
            settingBackdrop: document.getElementById("setting-backdrop"),
            openSettingBtn: document.getElementById("setting-open-btn"),
            closeSettingBtn: document.getElementById("setting-close-btn"),
            newFileBtn: document.getElementById("new-file-btn"),
            openFileBtn: document.getElementById("open-file-btn"),
            historyOpenBtn: document.getElementById("history-open-btn"),
            downloadFileBtn: document.getElementById("download-file-btn"),
            localFileInput: document.getElementById("local-file-input"),
            themeSelect: document.getElementById("theme-select"),
            colorChemistryCheckbox: document.getElementById("color-chemistry-checkbox"),
            imageAnalysisCheckbox: document.getElementById("image-analysis-checkbox"),
            diagramsCheckbox: document.getElementById("diagrams-checkbox"),
            diagramStyleSelect: document.getElementById("diagram-style-select"),
            tocLevelSlider: document.getElementById("toc-level-slider"),
            tocLevelValue: document.getElementById("toc-level-value"),
            autosaveEnabledCheckbox: document.getElementById("autosave-enabled-checkbox"),
            autosaveIntervalInput: document.getElementById("autosave-interval-input"),
            languageSelect: document.getElementById("language-select"),
            historyPanel: document.getElementById("history-panel"),
            historyBackdrop: document.getElementById("history-backdrop"),
            closeHistoryBtn: document.getElementById("history-close-btn"),
            historyList: document.getElementById("history-list")
        };

        this.i18n = new I18nManager();
        this.store = new LocalDocStore();
        this.session = new EditorSession({ store: this.store });
        this.scrollSync = new ScrollSync({
            editor: this.elements.source,
            previewViewport: this.elements.previewViewport,
            preview: this.elements.preview,
            getLineTops: () => this.getSourceLineTops(),
            onEditorMove: () => this.syncLineNumberScroll()
        });
        this.autosave = new AutosaveController({
            store: this.store,
            onSave: () => this.saveCurrentDocument()
        });
        this.historyPanel = new HistoryPanel({
            elements: this.elements,
            store: this.store,
            i18n: this.i18n,
            onOpenDocument: (record) => this.loadHistoryDocument(record),
            onDeleteActiveDocument: () => this.loadExampleDocument()
        });
        this.biDirectionJump = new BiDirectionJump({
            editor: this.elements.source,
            preview: this.elements.preview,
            previewViewport: this.elements.previewViewport,
            getLineTops: () => this.getSourceLineTops(),
            scrollEditorTo: (top) => this.scrollSync.scrollEditorTo(top)
        });
        this.imageResults = new ImageResults({
            preview: this.elements.preview,
            previewViewport: this.elements.previewViewport,
            onToggle: () => {
                this.scrollSync.refreshMap();
                this.scrollSync.keepPositions();
            }
        });

        this.settings = {
            theme: this.readSavedTheme(),
            colorChemistry: true,
            imageAnalysis: true,
            diagrams: true,
            diagramStyle: "default",
            tocLevel: 3,
            language: this.i18n.language
        };

        this.renderer = null;
        this.renderPending = false;
        this.lineNumberMeasure = null;
        this.sourceLineRows = [0];
        this.lineNumberResizeObserver = null;
        this.lineNumberUpdatePending = false;
        this.panelTitleResizeObserver = null;
        this.panelSplitRatio = 0.5;
        this.panelResizePointerId = null;
        this.panelResizeUpdatePending = false;
        this.handlePanelResizePointerMove = this.handlePanelResizePointerMove.bind(this);
        this.handlePanelResizePointerEnd = this.handlePanelResizePointerEnd.bind(this);
    }

    async start() {
        this.initSettingsUI();
        this.initLineNumberMeasurement();
        this.initI18n();
        this.initSourceEvents();
        this.initPanelTitleMeasurement();
        this.initPanelResizeEvents();
        this.initFilePickerEvents();
        this.initSettingPanelEvents();
        this.initHistoryPanelEvents();
        this.initDocumentActionEvents();
        this.scrollSync.start();
        this.biDirectionJump.start();
        this.imageResults.start();
        await this.loadInitialContent();
        this.syncSettingsUI();
        this.updateLineNumbers();
        this.renderMarkdown();
    }

    initI18n() {
        this.i18n.onChange(() => {
            this.updateLineNumbers();
            this.syncPanelTitleHeight();
            this.updateSaveStatus(this.elements.saveStatus.dataset.status || "saved");
            this.historyPanel.render();
            this.renderMarkdown();
        });
        this.i18n.setLanguage(this.settings.language);
    }

    readSavedTheme() {
        const { theme } = this.store.readSettings();
        return THEMES.includes(theme) ? theme : "dark";
    }

    setTheme(theme) {
        this.settings.theme = theme;
        document.documentElement.dataset.theme = theme;
        this.store.writeSettings({ ...this.store.readSettings(), theme });
        this.renderMarkdown();
    }

    initSettingsUI() {
        document.documentElement.dataset.theme = this.settings.theme;
        this.elements.themeSelect.value = this.settings.theme;
        this.elements.colorChemistryCheckbox.checked = this.settings.colorChemistry;
        this.elements.imageAnalysisCheckbox.checked = this.settings.imageAnalysis;
        this.elements.diagramsCheckbox.checked = this.settings.diagrams;
        this.elements.diagramStyleSelect.value = this.settings.diagramStyle;
        this.elements.tocLevelSlider.value = String(this.settings.tocLevel);
        this.elements.tocLevelValue.textContent = String(this.settings.tocLevel);
        this.elements.languageSelect.value = this.settings.language;
        this.syncAutosaveSettingsUI();
    }

    syncSettingsUI() {
        this.elements.filePath.textContent = this.session.getDisplayName();
        this.elements.tocLevelValue.textContent = String(this.settings.tocLevel);
        this.elements.languageSelect.value = this.settings.language;
        this.historyPanel.setActiveDocumentId(this.session.getStorageId());
        this.syncAutosaveSettingsUI();
    }

    initSourceEvents() {
        this.elements.source.addEventListener("input", () => {
            this.handleSourceInput();
        });
        this.elements.source.addEventListener("keydown", (event) => {
            this.handleSourceKeyDown(event);
        });
        this.elements.source.addEventListener("scroll", () => {
            this.syncLineNumberScroll();
        });
    }

    handleSourceInput() {
        this.updateLineNumbers();
        this.renderMarkdown();
        this.updateSaveStatus("pending");
        this.autosave.schedule();
    }

    syncAutosaveSettingsUI() {
        const autosaveSettings = this.autosave.getSettings();
        this.elements.autosaveEnabledCheckbox.checked = autosaveSettings.enabled;
        this.elements.autosaveIntervalInput.value = String(autosaveSettings.intervalSeconds);
    }

    initLineNumberMeasurement() {
        const editorContainer = this.elements.source.parentElement;
        if (!editorContainer) {
            return;
        }

        this.lineNumberMeasure = document.createElement("div");
        this.lineNumberMeasure.className = "source-line-measure";
        this.lineNumberMeasure.setAttribute("aria-hidden", "true");
        editorContainer.appendChild(this.lineNumberMeasure);

        if ("ResizeObserver" in window) {
            this.lineNumberResizeObserver = new ResizeObserver(() => {
                this.scheduleLineNumberUpdate();
            });
            this.lineNumberResizeObserver.observe(this.elements.source);
        } else {
            window.addEventListener("resize", () => this.scheduleLineNumberUpdate());
        }
    }

    scheduleLineNumberUpdate() {
        if (this.lineNumberUpdatePending) {
            return;
        }
        this.lineNumberUpdatePending = true;
        window.requestAnimationFrame(() => {
            this.lineNumberUpdatePending = false;
            this.updateLineNumbers();
        });
    }

    initPanelTitleMeasurement() {
        this.syncPanelTitleHeight();
        window.addEventListener("resize", () => this.syncPanelTitleHeight());

        if ("ResizeObserver" in window) {
            this.panelTitleResizeObserver = new ResizeObserver(() => {
                this.syncPanelTitleHeight();
            });
            [this.elements.sourceTitle, this.elements.previewTitle].forEach((title) => {
                if (title) {
                    this.panelTitleResizeObserver.observe(title);
                }
            });
        }
    }

    syncPanelTitleHeight() {
        const { markdownContent, sourceTitle, previewTitle } = this.elements;
        if (!markdownContent || !sourceTitle || !previewTitle) {
            return;
        }

        const titleHeight = Math.max(
            sourceTitle.getBoundingClientRect().height,
            previewTitle.getBoundingClientRect().height
        );
        if (titleHeight <= 0) {
            return;
        }

        markdownContent.style.setProperty("--panel-title-height", `${titleHeight}px`);
    }

    initPanelResizeEvents() {
        const { splitter } = this.elements;
        if (!splitter) {
            return;
        }

        splitter.addEventListener("pointerdown", (event) => this.startPanelResize(event));
        splitter.addEventListener("dblclick", (event) => {
            event.preventDefault();
            this.resetPanelSplit();
        });
        splitter.addEventListener("keydown", (event) => this.handlePanelResizeKeyDown(event));
        window.addEventListener("resize", () => this.constrainPanelSplit());
    }

    startPanelResize(event) {
        if (event.button !== 0 || !this.isPanelResizeEnabled()) {
            return;
        }

        event.preventDefault();
        this.panelResizePointerId = event.pointerId;
        this.elements.appContainer.classList.add("panel-resizing");
        this.elements.splitter.setPointerCapture?.(event.pointerId);
        document.addEventListener("pointermove", this.handlePanelResizePointerMove);
        document.addEventListener("pointerup", this.handlePanelResizePointerEnd);
        document.addEventListener("pointercancel", this.handlePanelResizePointerEnd);
        this.updatePanelSplitFromPointer(event.clientX);
    }

    handlePanelResizePointerMove(event) {
        if (this.panelResizePointerId !== event.pointerId) {
            return;
        }

        event.preventDefault();
        this.updatePanelSplitFromPointer(event.clientX);
    }

    handlePanelResizePointerEnd(event) {
        if (this.panelResizePointerId !== event.pointerId) {
            return;
        }

        if (this.elements.splitter.hasPointerCapture?.(event.pointerId)) {
            this.elements.splitter.releasePointerCapture(event.pointerId);
        }
        this.panelResizePointerId = null;
        this.elements.appContainer.classList.remove("panel-resizing");
        document.removeEventListener("pointermove", this.handlePanelResizePointerMove);
        document.removeEventListener("pointerup", this.handlePanelResizePointerEnd);
        document.removeEventListener("pointercancel", this.handlePanelResizePointerEnd);
        this.schedulePanelLayoutRefresh();
    }

    handlePanelResizeKeyDown(event) {
        if (!this.isPanelResizeEnabled()) {
            return;
        }

        const step = event.shiftKey ? 0.1 : 0.02;
        if (event.key === "ArrowLeft") {
            event.preventDefault();
            this.setPanelSplitRatio(this.panelSplitRatio - step);
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            this.setPanelSplitRatio(this.panelSplitRatio + step);
        } else if (event.key === "Enter" || event.key === "Home") {
            event.preventDefault();
            this.resetPanelSplit();
        }
    }

    updatePanelSplitFromPointer(clientX) {
        const metrics = this.getPanelResizeMetrics();
        if (!metrics) {
            return;
        }

        const rawSourceWidth = clientX - metrics.containerLeft;
        const sourceWidth = this.clamp(rawSourceWidth, metrics.minSourceWidth, metrics.maxSourceWidth);
        this.setPanelSplitRatio(sourceWidth / metrics.availablePanelWidth);
    }

    resetPanelSplit() {
        this.setPanelSplitRatio(0.5);
    }

    constrainPanelSplit() {
        if (!this.isPanelResizeEnabled()) {
            return;
        }

        this.setPanelSplitRatio(this.panelSplitRatio);
    }

    setPanelSplitRatio(nextRatio) {
        const metrics = this.getPanelResizeMetrics();
        if (!metrics) {
            return;
        }

        const sourceWidth = this.clamp(
            metrics.availablePanelWidth * nextRatio,
            metrics.minSourceWidth,
            metrics.maxSourceWidth
        );
        this.panelSplitRatio = sourceWidth / metrics.availablePanelWidth;
        this.elements.markdownContent.style.setProperty(
            "--source-panel-width",
            `calc((100% - var(--splitter-hit-size)) * ${this.panelSplitRatio})`
        );
        this.elements.splitter.setAttribute("aria-valuenow", String(Math.round(this.panelSplitRatio * 100)));
        this.schedulePanelLayoutRefresh();
    }

    getPanelResizeMetrics() {
        const { markdownContent, splitter } = this.elements;
        if (!markdownContent || !splitter) {
            return null;
        }

        const containerRect = markdownContent.getBoundingClientRect();
        const splitterWidth = splitter.getBoundingClientRect().width;
        const availablePanelWidth = containerRect.width - splitterWidth;
        if (availablePanelWidth <= 0) {
            return null;
        }

        const styles = window.getComputedStyle(markdownContent);
        const minSourceWidth = this.parseCssPixelValue(styles.getPropertyValue("--source-panel-min-width"), 280);
        const minPreviewWidth = this.parseCssPixelValue(styles.getPropertyValue("--preview-panel-min-width"), 320);
        const maxSourceWidth = Math.max(minSourceWidth, availablePanelWidth - minPreviewWidth);

        return {
            containerLeft: containerRect.left,
            availablePanelWidth,
            minSourceWidth,
            maxSourceWidth
        };
    }

    parseCssPixelValue(value, fallback) {
        const parsed = Number.parseFloat(value);
        return Number.isFinite(parsed) ? parsed : fallback;
    }

    clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    isPanelResizeEnabled() {
        const { markdownContent, splitter } = this.elements;
        if (!markdownContent || !splitter) {
            return false;
        }

        return window.getComputedStyle(splitter).display !== "none"
            && window.getComputedStyle(markdownContent).flexDirection !== "column";
    }

    schedulePanelLayoutRefresh() {
        if (this.panelResizeUpdatePending) {
            return;
        }

        this.panelResizeUpdatePending = true;
        window.requestAnimationFrame(() => {
            this.panelResizeUpdatePending = false;
            this.scheduleLineNumberUpdate();
        });
    }

    initFilePickerEvents() {
        this.elements.openFileBtn.addEventListener("click", () => this.openFilePicker());
        this.elements.localFileInput.addEventListener("change", () => {
            this.handleLocalFileSelect();
        });
    }

    openFilePicker() {
        this.elements.localFileInput.click();
    }

    canPreviewFile(fileName) {
        return /\.(md|smd|txt)$/i.test(fileName);
    }

    async handleLocalFileSelect() {
        const selectedFile = this.elements.localFileInput.files?.[0];
        if (!selectedFile) {
            return;
        }
        if (!this.canPreviewFile(selectedFile.name)) {
            this.elements.localFileInput.value = "";
            return;
        }
        try {
            const fileContent = await selectedFile.text();
            this.session.setLocalFile(selectedFile.name);
            this.elements.source.value = fileContent;
            this.imageResults.reset();
            this.syncSettingsUI();
            this.updateLineNumbers();
            this.renderMarkdown();
            this.updateSaveStatus("saved");
            this.autosave.cancel();
        } finally {
            this.elements.localFileInput.value = "";
        }
    }

    initDocumentActionEvents() {
        this.elements.newFileBtn.addEventListener("click", () => this.createNewFile());
        this.elements.downloadFileBtn.addEventListener("click", () => this.downloadCurrentFile());
        document.addEventListener("keydown", (event) => {
            const isSaveShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s";
            if (!isSaveShortcut) {
                return;
            }
            event.preventDefault();
            this.autosave.cancel();
            this.saveCurrentDocumentWithFeedback();
        });
    }

    createNewFile() {
        const result = this.session.createBlankDocument();
        if (!result.ok) {
            this.updateSaveStatus("failed");
            return;
        }

        this.elements.source.value = "";
        this.imageResults.reset();
        this.syncSettingsUI();
        this.updateLineNumbers();
        this.renderMarkdown();
        this.updateSaveStatus("saved");
        this.historyPanel.render();
    }

    saveCurrentDocument() {
        const result = this.session.save(this.elements.source.value);
        if (!result.ok) {
            this.updateSaveStatus("failed");
            return result;
        }

        this.syncSettingsUI();
        this.updateSaveStatus("saved");
        this.historyPanel.render();
        return result;
    }

    saveCurrentDocumentWithFeedback() {
        this.updateSaveStatus("pending");
        window.setTimeout(() => {
            this.saveCurrentDocument();
        }, 180);
    }

    downloadCurrentFile() {
        downloadTextFile({
            content: this.elements.source.value,
            fileName: this.session.getDownloadBaseName()
        });
    }

    handleSourceKeyDown(event) {
        if (event.key !== "Tab") {
            return;
        }

        event.preventDefault();
        const textarea = this.elements.source;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const tabText = "    ";

        textarea.value = `${textarea.value.slice(0, start)}${tabText}${textarea.value.slice(end)}`;
        const cursor = start + tabText.length;
        textarea.setSelectionRange(cursor, cursor);
        this.updateLineNumbers();
        this.renderMarkdown();
        this.updateSaveStatus("pending");
        this.autosave.schedule();
    }

    initSettingPanelEvents() {
        this.elements.openSettingBtn.addEventListener("click", () => this.openSettingPanel());
        this.elements.closeSettingBtn.addEventListener("click", () => this.closeSettingPanel());
        this.elements.settingBackdrop.addEventListener("click", () => this.closeSettingPanel());
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                this.closeSettingPanel();
            }
        });

        this.elements.themeSelect.addEventListener("change", () => {
            this.setTheme(this.elements.themeSelect.value);
        });

        this.elements.colorChemistryCheckbox.addEventListener("change", () => {
            this.settings.colorChemistry = this.elements.colorChemistryCheckbox.checked;
            this.renderMarkdown();
        });

        this.elements.imageAnalysisCheckbox.addEventListener("change", () => {
            this.settings.imageAnalysis = this.elements.imageAnalysisCheckbox.checked;
            this.renderMarkdown();
        });

        this.elements.diagramsCheckbox.addEventListener("change", () => {
            this.settings.diagrams = this.elements.diagramsCheckbox.checked;
            this.elements.diagramStyleSelect.disabled = !this.settings.diagrams;
            this.renderMarkdown();
        });

        this.elements.diagramStyleSelect.addEventListener("change", () => {
            this.settings.diagramStyle = this.elements.diagramStyleSelect.value;
            this.renderMarkdown();
        });

        this.elements.tocLevelSlider.addEventListener("input", () => {
            this.settings.tocLevel = Number.parseInt(this.elements.tocLevelSlider.value, 10) || 3;
            this.elements.tocLevelValue.textContent = String(this.settings.tocLevel);
            this.renderMarkdown();
        });

        this.elements.autosaveEnabledCheckbox.addEventListener("change", () => {
            this.autosave.updateSettings({
                enabled: this.elements.autosaveEnabledCheckbox.checked
            });
        });

        this.elements.autosaveIntervalInput.addEventListener("input", () => {
            const intervalSeconds = Number.parseFloat(this.elements.autosaveIntervalInput.value);
            this.autosave.updateSettings({
                intervalSeconds: Number.isFinite(intervalSeconds) ? intervalSeconds : 3
            });
        });

        this.elements.languageSelect.addEventListener("change", () => {
            this.settings.language = this.elements.languageSelect.value;
            this.i18n.setLanguage(this.settings.language);
        });
    }

    initHistoryPanelEvents() {
        this.elements.historyOpenBtn.addEventListener("click", () => this.openHistoryPanel());
        this.elements.closeHistoryBtn.addEventListener("click", () => this.closeHistoryPanel());
        this.elements.historyBackdrop.addEventListener("click", () => this.closeHistoryPanel());
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                this.closeHistoryPanel();
            }
        });
    }

    openSettingPanel() {
        this.closeHistoryPanel();
        this.elements.appContainer.classList.add("settings-open");
        this.elements.settingPanel.classList.add("open");
    }

    closeSettingPanel() {
        this.elements.appContainer.classList.remove("settings-open");
        this.elements.settingPanel.classList.remove("open");
    }

    openHistoryPanel() {
        this.closeSettingPanel();
        this.historyPanel.open();
    }

    closeHistoryPanel() {
        this.historyPanel.close();
    }

    resolveMarkdownPath() {
        const params = new URLSearchParams(window.location.search);
        const rawPath = params.get("file");
        if (!rawPath) {
            return "docs/example.md";
        }
        return rawPath
            .replace(/^[a-z]+:\/\/[^/]+/i, "")
            .replace(/^\/+/, "");
    }

    async loadInitialContent() {
        const currentPath = this.resolveMarkdownPath();
        const targetUrl = new URL(currentPath, window.location.origin);
        try {
            const response = await fetch(targetUrl.toString());
            if (!response.ok) {
                throw new Error(String(response.status));
            }
            const text = await response.text();
            this.elements.source.value = text;
            if (currentPath === "docs/example.md") {
                this.session.setExample(text, currentPath);
            } else {
                this.session.setLocalFile(currentPath);
            }
        } catch (error) {
            const errorContent = `# ${this.i18n.t("errors.loadFile", { path: currentPath })}\n`;
            this.elements.source.value = errorContent;
            if (currentPath === "docs/example.md") {
                this.session.setExample(errorContent, currentPath);
            } else {
                this.session.setLocalFile(currentPath);
            }
        }
        this.updateSaveStatus("saved");
    }

    async loadExampleDocument() {
        const examplePath = "docs/example.md";
        const targetUrl = new URL(examplePath, window.location.origin);
        let text = "";
        try {
            const response = await fetch(targetUrl.toString());
            if (!response.ok) {
                throw new Error(String(response.status));
            }
            text = await response.text();
        } catch (error) {
            text = `# ${this.i18n.t("errors.loadFile", { path: examplePath })}\n`;
        }

        this.session.setExample(text, examplePath);
        this.elements.source.value = text;
        this.imageResults.reset();
        this.syncSettingsUI();
        this.updateLineNumbers();
        this.renderMarkdown();
        this.updateSaveStatus("saved");
        this.autosave.cancel();
    }

    loadHistoryDocument(record) {
        this.session.setHistoryDocument(record);
        this.elements.source.value = record.content;
        this.imageResults.reset();
        this.syncSettingsUI();
        this.updateLineNumbers();
        this.renderMarkdown();
        this.updateSaveStatus("saved");
        this.autosave.cancel();
    }

    updateSaveStatus(status) {
        const statusIcons = {
            pending: '<svg class="save-status__icon save-status__icon--pending" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"></path></svg>',
            saved: '<svg class="save-status__icon save-status__icon--saved" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>',
            failed: '<svg class="save-status__icon save-status__icon--failed" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 8v5"></path><path d="M12 16h.01"></path></svg>'
        };
        const normalizedStatus = statusIcons[status] ? status : "saved";
        this.elements.saveStatus.dataset.status = normalizedStatus;
        this.elements.saveStatus.className = `save-status save-status--${normalizedStatus}`;
        this.elements.saveStatus.innerHTML = statusIcons[normalizedStatus];
        this.elements.saveStatus.setAttribute("aria-label", this.i18n.t(`saveStatus.${normalizedStatus}`));
        this.elements.saveStatus.setAttribute("title", this.i18n.t(`saveStatus.${normalizedStatus}`));
    }

    updateLineNumbers() {
        const sourceText = this.elements.source.value;
        const lines = sourceText.length === 0 ? [""] : sourceText.split("\n");
        const lineHeight = this.syncLineNumberMeasureStyle();
        const rows = [];
        this.sourceLineRows = lines.map((line, index) => {
            const firstRow = rows.length;
            this.createLineNumberRows(line, index + 1, lineHeight).forEach((row) => rows.push(row));
            return firstRow;
        });

        this.elements.lineNumbersInner.innerHTML = rows.join("");
        this.elements.lineCountText.textContent = this.i18n.t("line.count", { count: lines.length });
        this.syncLineNumberScroll();
        this.scrollSync.refreshMap();
    }

    // A long line wraps into several rows, so its position depends on all rows above it
    getSourceLineTops() {
        const { lineNumbers, lineNumbersInner } = this.elements;
        const rowHeight = lineNumbersInner.getBoundingClientRect().height / lineNumbersInner.childElementCount;
        const paddingTop = Number.parseFloat(lineNumbers.style.paddingTop) || 0;
        return this.sourceLineRows.map((row) => paddingTop + row * rowHeight);
    }

    createLineNumberRows(line, lineNumber, lineHeight) {
        const visualLineCount = this.getVisualLineCount(line, lineHeight);
        const rows = [`<div>${lineNumber}</div>`];
        for (let index = 1; index < visualLineCount; index += 1) {
            rows.push('<div aria-hidden="true"></div>');
        }
        return rows;
    }

    getVisualLineCount(line, lineHeight) {
        const measure = this.lineNumberMeasure;
        if (!measure) {
            return 1;
        }

        measure.textContent = line.length > 0 ? line : " ";

        const measuredHeight = measure.getBoundingClientRect().height;
        return Math.max(1, Math.round(measuredHeight / lineHeight));
    }

    syncLineNumberMeasureStyle() {
        const textarea = this.elements.source;
        const textareaStyle = window.getComputedStyle(textarea);
        const measure = this.lineNumberMeasure;
        const toPixelNumber = (value) => Number.parseFloat(value) || 0;
        const fontSize = toPixelNumber(textareaStyle.fontSize);
        const lineHeight = Number.parseFloat(textareaStyle.lineHeight) || fontSize * 1.2;
        const contentWidth = Math.max(
            textarea.clientWidth - toPixelNumber(textareaStyle.paddingLeft) - toPixelNumber(textareaStyle.paddingRight),
            0
        );

        this.elements.lineNumbers.style.paddingTop = textareaStyle.paddingTop;
        this.elements.lineNumbersInner.style.setProperty("--source-line-height", `${lineHeight}px`);

        if (!measure) {
            return lineHeight;
        }

        measure.style.width = `${contentWidth}px`;
        measure.style.fontFamily = textareaStyle.fontFamily;
        measure.style.fontSize = textareaStyle.fontSize;
        measure.style.fontStyle = textareaStyle.fontStyle;
        measure.style.fontWeight = textareaStyle.fontWeight;
        measure.style.fontVariant = textareaStyle.fontVariant;
        measure.style.letterSpacing = textareaStyle.letterSpacing;
        measure.style.lineHeight = `${lineHeight}px`;
        measure.style.tabSize = textareaStyle.tabSize;
        measure.style.wordSpacing = textareaStyle.wordSpacing;

        return lineHeight;
    }

    syncLineNumberScroll() {
        this.elements.lineNumbersInner.style.transform = `translateY(${-this.elements.source.scrollTop}px)`;
    }

    createRenderer() {
        const SoMarkDown = window.SoMarkDown;
        if (!SoMarkDown) {
            return null;
        }
        const includeLevel = Array.from({ length: this.settings.tocLevel }, (_, index) => index + 1);
        return new SoMarkDown({
            html: true,
            typographer: true,
            imgDescEnabled: this.settings.imageAnalysis,
            imgDescLabels: {
                frame: this.i18n.t("image.analysis"),
                understanding: this.i18n.t("image.understanding"),
                ocr: this.i18n.t("image.ocr")
            },
            lineNumbers: {
                enable: true,
                nested: true
            },
            smiles: {
                disableColors: !this.settings.colorChemistry
            },
            mermaid: {
                instance: this.settings.diagrams ? window.mermaid : null,
                theme: DIAGRAM_STYLES[this.settings.diagramStyle]
            },
            toc: {
                includeLevel
            }
        });
    }

    ensurePreviewLinksOpenInNewPage() {
        const links = this.elements.preview.querySelectorAll("a[href]");
        links.forEach((link) => {
            const href = link.getAttribute("href") || "";
            if (href.startsWith("#")) {
                return;
            }
            link.setAttribute("target", "_blank");
            link.setAttribute("rel", "noopener noreferrer");
        });
    }

    showPreview(html) {
        this.elements.preview.innerHTML = html;
        this.imageResults.apply();
        this.ensurePreviewLinksOpenInNewPage();
        this.scrollSync.refreshMap();
        this.biDirectionJump.refreshMap();
    }

    // The text is shown first, diagrams that need something from Mermaid follow once it has loaded
    async drawDiagrams(markdown, html) {
        const undrawnCount = this.settings.diagrams ? countUndrawnDiagrams(html) : 0;
        if (undrawnCount === 0) {
            return;
        }
        const { renderer } = this;
        try {
            await loadMermaid();
            const nextHtml = await this.createRenderer().renderAsync(markdown);
            // Another render has started since, or the diagrams are not finished yet
            if (this.renderer !== renderer || countUndrawnDiagrams(nextHtml) === undrawnCount) {
                return;
            }
            this.showPreview(nextHtml);
        } catch (error) {
            console.error("Failed to draw diagrams.", error);
        }
    }

    renderMarkdown() {
        if (this.renderPending) {
            return;
        }
        this.renderPending = true;
        window.requestAnimationFrame(() => {
            this.renderPending = false;
            this.renderer = this.createRenderer();
            if (!this.renderer) {
                this.elements.preview.innerHTML = "<p>SoMarkDown not loaded.</p>";
                return;
            }
            try {
                const markdown = this.elements.source.value;
                const html = this.renderer.render(markdown);
                this.elements.preview.className = `somarkdown-container theme-${this.settings.theme}`;
                this.showPreview(html);
                this.drawDiagrams(markdown, html);
            } catch (error) {
                this.showPreview(`<p>${String(error)}</p>`);
            }
        });
    }
}

const app = new SoMarkDownViewerApp();
app.start();
