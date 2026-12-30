const messages = {
    "zh-CN": {
        "panel.source": "源码",
        "panel.preview": "预览",
        "settings.title": "设置",
        "settings.theme": "主题",
        "settings.themeDark": "深色",
        "settings.themeLight": "浅色",
        "settings.themeAcademic": "学术",
        "settings.lineNumbers": "行号映射",
        "settings.colorChemistry": "化学式着色",
        "settings.imageAnalysis": "图片解析",
        "settings.diagrams": "Mermaid 图表",
        "settings.diagramStyle": "图表风格",
        "settings.diagramStyleDefault": "默认",
        "settings.diagramStyleClassic": "经典",
        "settings.diagramStyleNeo": "Neo",
        "settings.tocMaxLevel": "目录最大层级",
        "settings.autosave": "自动保存",
        "settings.autosaveInterval": "自动保存间隔（秒）",
        "settings.language": "界面语言",
        "settings.about": "关于",
        "settings.aboutText": "SoMarkDown 的目标是为专业场景提供强大灵活的 Markdown 渲染能力，同时为 LLM 提供简洁、无歧义、易解析的 Markdown 标准。",
        "history.title": "历史记录",
        "history.empty": "暂无历史记录",
        "history.emptyDocumentTitle": "空白文档",
        "history.delete": "删除历史记录",
        "history.confirmDelete": "确认删除这条历史记录？",
        "saveStatus.pending": "等待保存",
        "saveStatus.saved": "已保存",
        "saveStatus.failed": "保存失败",
        "image.analysis": "图片解析",
        "image.understanding": "图片理解",
        "image.ocr": "图内文字识别",
        "line.count": "{count} 行",
        "search.find": "查找",
        "search.replaceWith": "替换为",
        "search.next": "下一个",
        "search.previous": "上一个",
        "search.all": "全选",
        "search.matchCase": "区分大小写",
        "search.regexp": "正则表达式",
        "search.byWord": "全字匹配",
        "search.replace": "替换",
        "search.replaceAll": "全部替换",
        "search.close": "关闭",
        "search.currentMatch": "当前匹配",
        "search.onLine": "所在行",
        "search.replacedOnLine": "已替换第 $ 行的匹配项",
        "search.replacedCount": "已替换 $ 处",
        "search.goToLine": "跳转到行",
        "search.go": "跳转",
        "errors.loadFile": "文件加载失败：{path}"
    },
    en: {
        "panel.source": "Source",
        "panel.preview": "Preview",
        "settings.title": "Setting",
        "settings.theme": "Theme",
        "settings.themeDark": "Dark",
        "settings.themeLight": "Light",
        "settings.themeAcademic": "Academic",
        "settings.lineNumbers": "Line Number Mapping",
        "settings.colorChemistry": "Color Chemistry",
        "settings.imageAnalysis": "Image Analysis",
        "settings.diagrams": "Mermaid Diagrams",
        "settings.diagramStyle": "Diagram Style",
        "settings.diagramStyleDefault": "Default",
        "settings.diagramStyleClassic": "Classic",
        "settings.diagramStyleNeo": "Neo",
        "settings.tocMaxLevel": "TOC Max Level",
        "settings.autosave": "Auto Save",
        "settings.autosaveInterval": "Auto Save Interval (seconds)",
        "settings.language": "Language",
        "settings.about": "About",
        "settings.aboutText": "SoMarkDown delivers a powerful and flexible Markdown rendering solution for professional users while providing LLMs with a concise, unambiguous, and parsable Markdown standard.",
        "history.title": "History",
        "history.empty": "No history yet",
        "history.emptyDocumentTitle": "Blank document",
        "history.delete": "Delete history item",
        "history.confirmDelete": "Delete this history item?",
        "saveStatus.pending": "Waiting to save",
        "saveStatus.saved": "Saved",
        "saveStatus.failed": "Save failed",
        "image.analysis": "Image Analysis",
        "image.understanding": "Image Understanding",
        "image.ocr": "Image OCR",
        "line.count": "{count} Lines",
        "search.find": "Find",
        "search.replaceWith": "Replace with",
        "search.next": "Next",
        "search.previous": "Previous",
        "search.all": "Select All",
        "search.matchCase": "Match Case",
        "search.regexp": "Regexp",
        "search.byWord": "Whole Word",
        "search.replace": "Replace",
        "search.replaceAll": "Replace All",
        "search.close": "Close",
        "search.currentMatch": "current match",
        "search.onLine": "on line",
        "search.replacedOnLine": "replaced match on line $",
        "search.replacedCount": "replaced $ matches",
        "search.goToLine": "Go to line",
        "search.go": "Go",
        "errors.loadFile": "Failed to load file: {path}"
    }
};

class I18nManager {
    constructor() {
        this.language = this.detectLanguage();
        this.changeHandlers = [];
    }

    detectLanguage() {
        const lang = (navigator.language || "").toLowerCase();
        if (lang.startsWith("zh")) {
            return "zh-CN";
        }
        return "en";
    }

    onChange(handler) {
        this.changeHandlers.push(handler);
    }

    setLanguage(language) {
        if (!messages[language]) {
            return;
        }
        this.language = language;
        document.documentElement.lang = language === "zh-CN" ? "zh-CN" : "en";
        this.translatePage();
        this.changeHandlers.forEach((handler) => handler(language));
    }

    t(key, replacements = {}) {
        const dict = messages[this.language] || messages.en;
        let text = dict[key] || messages.en[key] || key;
        Object.entries(replacements).forEach(([name, value]) => {
            text = text.replace(`{${name}}`, String(value));
        });
        return text;
    }

    translatePage() {
        const elements = document.querySelectorAll("[data-i18n]");
        elements.forEach((element) => {
            const key = element.getAttribute("data-i18n");
            if (!key) {
                return;
            }
            element.textContent = this.t(key);
        });
    }
}

export { I18nManager };
