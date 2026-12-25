
"use strict";

(() => {
  // ==========================================
  // 01. SELECTEURS HTML
  // ==========================================

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const el = {
    sidebar: $("#sidebar"),
    overlay: $("#mobileOverlay"),
    history: $("#historyList"),
    messages: $("#messages"),
    welcome: $("#welcome"),
    chatScroll: $("#chatScroll"),
    form: $("#chatForm"),
    input: $("#messageInput"),
    send: $("#sendButton"),
    typing: $("#typingIndicator"),
    typingLabel: $("#typingLabel"),
    title: $("#currentViewTitle"),
    connection: $("#connectionText"),
    theme: $("#themeButton"),
    themeLabel: $("#themeLabel"),
    file: $("#imageInput"),
    attach: $("#attachmentStrip"),
    thumb: $("#attachmentThumb"),
    attachmentName: $("#attachmentName"),
    visionPreview: $("#imagePreviewContainer"),
    visionImage: $("#imagePreview"),
    visionPrompt: $("#visionPrompt"),
    context: $("#contextMenu"),
    contextTime: $("#contextTime"),
    toast: $("#toast"),

    // Image viewer
    imageViewer: $("#imageViewer"),
    imageViewerStage: $("#imageViewerStage"),
    viewerImage: $("#viewerImage"),
    viewerTitle: $("#imageViewerTitle"),
    viewerDownload: $("#viewerDownload"),
    viewerShare: $("#viewerShare"),
    viewerClose: $("#viewerClose"),

    // Robot image
    heroRobotImage: $(".hero-robot-image")
  };

  // ==========================================
  // 02. CONFIGURATION
  // ==========================================

  const STORAGE_KEY = "gilaris_ai_nexus_v2";
  const THEME_KEY = "gilaris_ai_theme_v2";
  const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
  const MAX_SESSIONS = 50;

  // ==========================================
  // 03. BACKEND GILARIS AI
  // IMPORTANT : URL ET FORMAT CONSERVES
  // ==========================================

  const AI_BACKEND_URL =
    "https://gilaris-ai-cloud-v1.arisonwalker41.workers.dev/api/chat";

  const AI_TIMEOUT_MS = 90000;

  let aiRequestController = null;

  // ==========================================
  // 04. ETAT DE L'APPLICATION
  // ==========================================

  let sessions = [];
  let activeId = null;
  let selectedMessageId = null;
  let pendingImage = null;
  let toastTimer = null;
  let generationTimer = null;
  let generationToken = 0;
  let recognition = null;
  let recording = false;
  let longPressTimer = null;
  let touchStart = null;
  let moreMenu = null;
  let speechToken = 0;
  let isGenerating = false;
  let editingMessageId = null;
  let activeUtterance = null;
  let speakingKey = null;

  const SPEECH_LANG = "fr-FR";   // langue dictée + lecture vocale
  const MAX_IMAGE_SIDE = 1280;   // taille max des images envoyées

  let viewerPreviousFocus = null;
  let viewerOriginalSrc = null;

  // ==========================================
  // 05. OUTILS GENERAUX
  // ==========================================

  const uid = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 9);

  const now = () => new Date().toISOString();

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  const ICONS = {
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',

    like: '<path d="M7 10v11H3V10h4Z"/><path d="M7 10l5-7a3 3 0 0 1 2 3l-1 4h6a2 2 0 0 1 2 2l-2 7a3 3 0 0 1-3 2H7"/>',

    dislike: '<path d="M7 14V3H3v11h4Z"/><path d="M7 14l5 7a3 3 0 0 0 2-3l-1-4h6a2 2 0 0 0 2-2l-2-7a3 3 0 0 0-3-2H7"/>',

    speak: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',

    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/>',

    more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',

    select: '<path d="M5 3H3v2M19 3h2v2M3 19v2h2M21 19v2h-2"/><path d="M7 8h10M7 12h10M7 16h7"/>',

    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',

    check: '<path d="m5 12 4 4L19 6"/>'
  };

  function svgIcon(name, className = "") {
    return `
      <svg class="${className}" viewBox="0 0 24 24"
        width="20" height="20" fill="none"
        stroke="currentColor" stroke-width="1.8"
        stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true" focusable="false">
        ${ICONS[name] || ""}
      </svg>`;
  }

  // ==========================================
  // 06. NOTIFICATIONS TOAST
  // ==========================================

  function toast(message) {
    if (!el.toast) {
      console.info(message);
      return;
    }

    el.toast.textContent = message;
    el.toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
    }, 2600);
  }

  // ==========================================
  // 07. SAUVEGARDE ET HISTORIQUE
  // ==========================================

  // Conversation misy hafatra ve ?
  function hasMessages(session) {
    return !!session &&
      Array.isArray(session.messages) &&
      session.messages.length > 0;
  }

  function saveState() {
    // Ny conversation misy hafatra ihany no tahirizina
    const toSave = sessions.filter(s => hasMessages(s) && !s.incognito);

    // Tsy manova ny hafatra ao amin'ny efijery: ny kopia hotahirizina ihany no fehezina
    const build = (keep) => {
      const withImg = [];

      toSave.forEach(s => s.messages.forEach(m => {
        if (m.imageData || m.generatedImage) withImg.push(m);
      }));

      // Ny vaovao indrindra aloha
      withImg.sort((a, b) =>
        String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
      );

      const keepSet = new Set(withImg.slice(0, keep));

      return JSON.stringify({
        sessions: toSave.slice(0, MAX_SESSIONS).map(s => ({
          ...s,
          messages: s.messages.map(m =>
            (m.imageData || m.generatedImage) && !keepSet.has(m)
              ? { ...m, imageData: null, generatedImage: null }
              : m
          )
        })),
        activeId: toSave.some(s => s.id === activeId) ? activeId : null
      });
    };

    for (const keep of [Infinity, 3, 1, 0]) {
      try {
        localStorage.setItem(STORAGE_KEY, build(keep));
        return;
      } catch (error) {
        console.warn(
          "Historique non enregistré (images gardées : " + keep + ") :",
          error
        );
      }
    }

    toast("Stockage plein : certaines conversations ne sont pas enregistrées.");
  }

  function getActiveSession() {
    return sessions.find(session => session.id === activeId) || null;
  }

  function makeSession() {
    return {
      id: uid(),
      title: "Nouvelle conversation",
      createdAt: now(),
      updatedAt: now(),
      messages: []
    };
  }

  function loadState() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "null"
      );

      if (saved && Array.isArray(saved.sessions)) {
        sessions = saved.sessions
          .filter(s =>
            s &&
            typeof s.id === "string" &&
            Array.isArray(s.messages) &&
            s.messages.length > 0
          )
          .slice(0, MAX_SESSIONS);

        activeId = saved.activeId;
      }
    } catch (error) {
      console.warn("Historique illisible :", error);
    }

    if (!sessions.length) {
      const session = makeSession();
      sessions = [session];
      activeId = session.id;
      saveState();
    } else if (!sessions.some(s => s.id === activeId)) {
      activeId = sessions[0].id;
    }
  }

  function formatTime(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function renderHistory() {
    if (!el.history) return;

    el.history.replaceChildren();

    const visible = sessions.filter(hasMessages);

    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "empty-history";
      empty.textContent = "Vos conversations apparaîtront ici.";
      el.history.append(empty);
      return;
    }

    const sorted = [...visible].sort((a, b) =>
      new Date(b.updatedAt) - new Date(a.updatedAt)
    );

    sorted.forEach(session => {
      const row = document.createElement("div");
      row.className = "history-item";
      row.dataset.sessionId = session.id;

      const open = document.createElement("button");
      open.type = "button";
      open.className = "history-open";
      open.title = session.title || "Nouvelle conversation";

      const gem = document.createElement("span");
      gem.className = "history-gem";
      gem.textContent = "◇";

      const title = document.createElement("span");
      title.className = "history-title";
      title.textContent = session.title || "Nouvelle conversation";

      open.append(gem, title);
      open.addEventListener("click", () => openSession(session.id));

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "history-delete";
      remove.textContent = "×";
      remove.title = "Supprimer cette conversation";
      remove.setAttribute("aria-label", "Supprimer " + title.textContent);

      remove.addEventListener("click", event => {
        event.stopPropagation();
        deleteSession(session.id);
      });

      row.append(open, remove);
      el.history.append(row);
    });
  }

  function openSession(id) {
    stopGeneration(false);
    stopSpeaking();

    const session = sessions.find(s => s.id === id);
    if (!session) return;

    activeId = id;

    // Fafao ny conversation foana hafa
    sessions = sessions.filter(s => hasMessages(s) || s.id === id);

    saveState();
    renderHistory();
    renderMessages();
    showView("chat");
    closeSidebar();
  }

  function createNewChat() {
    stopGeneration(false);
    stopSpeaking();

    const current = getActiveSession();

    // Raha foana ny conversation ankehitriny, averina ampiasaina fa tsy mamorona vaovao
    if (!hasMessages(current)) {
      sessions = sessions.filter(s => hasMessages(s) || s.id === activeId);
    } else {
      const session = makeSession();

      sessions = sessions.filter(hasMessages);
      sessions.unshift(session);
      sessions = sessions.slice(0, MAX_SESSIONS);
      activeId = session.id;
    }

    saveState();
    renderHistory();
    renderMessages();
    showView("chat");
    closeSidebar();

    if (el.input) el.input.focus();
  }

  function deleteSession(id) {
    const session = sessions.find(s => s.id === id);
    if (!session) return;

    if (!confirm(`Supprimer « ${session.title} » ?`)) return;

    sessions = sessions.filter(s => s.id !== id);

    if (activeId === id) {
      const next = sessions[0] || makeSession();

      if (!sessions.length) sessions.push(next);
      activeId = next.id;
    }

    saveState();
    renderHistory();
    renderMessages();
    toast("Conversation supprimée.");
  }

  function clearHistory() {
    if (!confirm(
      "Effacer toutes les conversations enregistrées sur cet appareil ?"
    )) {
      return;
    }

    stopGeneration(false);
    stopSpeaking();

    sessions = [makeSession()];
    activeId = sessions[0].id;

    saveState();
    renderHistory();
    renderMessages();
    toast("Historique effacé.");
  }

  // ==========================================
  // 08. NAVIGATION ENTRE LES VUES
  // ==========================================

  function showView(name) {
    const views = {
      chat: ["chatView", "Assistant IA"],
      vision: ["visionView", "Vision IA"],
      tools: ["toolsView", "AI Lab & outils"]
    };

    if (!views[name]) name = "chat";

    $$(".view").forEach(view => view.classList.remove("active"));

    const target = $("#" + views[name][0]);
    if (target) target.classList.add("active");

    $$(".nav-item").forEach(button => {
      button.classList.toggle("active", button.dataset.view === name);
    });

    if (el.title) el.title.textContent = views[name][1];

    if (name === "chat" && el.input) {
      el.input.focus({ preventScroll: true });
    }
  }

  // ==========================================
  // 09. FORMATAGE DU TEXTE
  // ==========================================

  // Fanehoana manokana ny ohabolana « ... »
  (function () {
    if (document.getElementById("ohabolana-style")) return;
    const st = document.createElement("style");
    st.id = "ohabolana-style";
    st.textContent =
      ".ai-q.ai-ohabolana{color:#f5b942!important;font-style:italic;font-weight:600;}";
    document.head.appendChild(st);
  })();
  
  // Couleur stable pour un même mot (6 couleurs façon éditeur de code)
  function colorClass(text) {
    let hash = 0;

    for (const ch of String(text)) {
      hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    }

    return "ai-c" + (hash % 6);
  }

  function renderInline(text, options) {
    const colorize = !(options && options.plain === true);
    const codes = [];
    const links = [];

    let s = String(text || "").replace(/`([^`\n]+)`/g, (_, code) => {
      codes.push(code);
      return "\u0000" + (codes.length - 1) + "\u0000";
    });

    s = escapeHTML(s);

    const makeLink = (url, label) => {
      links.push(
        `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
      );

      return "\u0001" + (links.length - 1) + "\u0001";
    };

    // Liens Markdown : [texte](https://...)
    s = s.replace(
      /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
      (_, label, url) => makeLink(url, label)
    );

    // Adresses brutes : https://... devient un lien cliquable
    s = s.replace(
      /https?:\/\/(?:(?!&quot;|&#39;|&lt;|&gt;)[^\s<>()\u0001])+/g,
      raw => {
        const url = raw.replace(/[.,;:!?]+$/, "");
        const tail = raw.slice(url.length);
        const short = url.replace(/^https?:\/\/(www\.)?/, "");

        return (
          makeLink(url, short.length > 38 ? short.slice(0, 36) + "…" : short) +
          tail
        );
      }
    );

    s = s.replace(/\*\*(.+?)\*\*/g, (_, inner) =>
      colorize
        ? `<strong class="${colorClass(inner)}">${inner}</strong>`
        : `<strong>${inner}</strong>`
    );

    s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/~~(.+?)~~/g, "<del>$1</del>");

    // Mots entre guillemets : « … »  “ … ”  " … "
    if (colorize) {
      const quote = (match, inner) =>
        `<span class="ai-q ${colorClass(inner)}">${match}</span>`;

       s = s.replace(/«[^»\n]{1,240}»/g, match =>
        `<span class="ai-q ai-ohabolana">${match}</span>`
      );

      s = s.replace(/“[^”\n]{1,80}”/g, match =>
        quote(match, match.slice(1, -1).trim())
      );

      s = s.replace(/&quot;[^\n]{1,80}?&quot;/g, match =>
        quote(match, match.slice(6, -6).trim())
      );
    }

    return s
      .replace(/\u0001(\d+)\u0001/g, (_, i) => links[Number(i)])
      .replace(/\u0000(\d+)\u0000/g, (_, i) => {
        const code = codes[Number(i)];
        const cls = colorize
          ? "token-inline-code " + colorClass(code)
          : "token-inline-code";

        return `<code class="${cls}">${escapeHTML(code)}</code>`;
      });
  }

  // ==========================================
  // 10. COLORATION SYNTAXIQUE
  // ==========================================

    // Karazan'ny balise HTML (ho an'ny loko samihafa)
  function tagClass(name) {
    const n = String(name).toLowerCase();

    if (["html", "head", "body"].includes(n)) return "tg-doc";

    if (["meta", "title", "link", "script", "style", "base"].includes(n)) {
      return "tg-meta";
    }

    if ([
      "header", "nav", "main", "section", "article",
      "aside", "footer", "div", "form", "table"
    ].includes(n)) {
      return "tg-block";
    }

    if (/^h[1-6]$/.test(n)) return "tg-head";

    if ([
      "a", "button", "input", "textarea", "select",
      "label", "img", "video", "audio"
    ].includes(n)) {
      return "tg-ui";
    }

    if ([
      "ul", "ol", "li", "p", "span", "strong", "em", "br", "hr"
    ].includes(n)) {
      return "tg-text";
    }

    return "tg-other";
  }

  function highlightCode(code, language) {
    const lang = (language || "").toLowerCase();
    const source = String(code || "");

    const token = (className, value) =>
      `<span class="${className}">${escapeHTML(value)}</span>`;

    // HTML / XML / SVG
    if (["html", "xml", "svg", "markup"].includes(lang)) {
      return source.replace(
        /<!--[\s\S]*?-->|<\/?[A-Za-z][^>]*>/g,
        part => {
          if (part.startsWith("<!--")) {
            return token("token-comment", part);
          }

          return part.replace(
            /^(<\/?)([A-Za-z][\w:-]*)|([\w:-]+)|("[^"]*"|'[^']*')|(\s+)|(\/?>|=)/g,
            (match, bracket, tag, attr, value, space, punctuation) => {
              if (tag) {
                return token("token-punctuation", bracket) +
                  token("token-tag " + tagClass(tag), tag);
              }

              if (attr) return token("token-attr", match);
              if (value) return token("token-string", match);
              if (punctuation) return token("token-punctuation", match);

              return escapeHTML(match);
            }
          );
        }
      ).replace(/&(?!(?:amp|lt|gt|quot|#39);)/g, "&amp;");
    }

    // CSS / SCSS
    if (["css", "scss"].includes(lang)) {
      const pattern =
        /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(@[\w-]+)|([.#][\w-]+(?=[\s,{:]))|([\w-]+)(\s*:)|(\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms)?\b)|(#[\da-fA-F]{3,8}\b)|([{};:,])/g;

      return source.replace(pattern, (match, comment, string, atRule,
        selector, property, colon, number, color, punctuation) => {

        if (comment) return token("token-comment", match);
        if (string) return token("token-string", match);
        if (atRule) return token("token-keyword", match);
        if (selector) return token("token-selector", match);

        if (property) {
          return token("token-property", property) + colon;
        }

        if (number) return token("token-number", match);
        if (color) return token("token-value", match);
        if (punctuation) return token("token-punctuation", match);

        return escapeHTML(match);
      });
    }

    // JavaScript / TypeScript / Python / C / C++ / Java / Bash / JSON
    const supportedLanguages = [
      "js", "javascript", "ts", "typescript",
      "python", "py", "java", "c", "cpp", "c++",
      "json", "bash", "sh"
    ];

    if (supportedLanguages.includes(lang)) {
      const isPython = ["python", "py"].includes(lang);
      const isBash = ["bash", "sh"].includes(lang);

      const commentPattern = isPython || isBash
        ? /#[^\n]*/
        : /\/\/[^\n]*|\/\*[\s\S]*?\*\//;

      const pattern = new RegExp(
        [
          commentPattern.source,
          '"(?:\\\\.|[^"\\\\])*"',
          "'(?:\\\\.|[^'\\\\])*'",
          "`(?:\\\\.|[^`\\\\])*`",
          "\\b(?:true|false|null|undefined|None|True|False|NULL)\\b",
          "\\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|new|this|super|async|await|import|from|export|default|try|catch|finally|throw|typeof|instanceof|in|of|def|lambda|pass|with|as|yield|public|private|protected|static|void|int|float|double|char|bool|boolean|string|struct|namespace|using|include|echo|fi|then|elif)\\b",
          "\\b\\d+(?:\\.\\d+)?\\b",
          "\\b[A-Za-z_$][\\w$]*(?=\\s*\\()",
          "[+*/%=<>!&|^~?:-]+",
          "[{}()[\\].,;]"
        ].join("|"),
        "g"
      );

      return source.replace(pattern, match => {
        if (commentPattern.test(match)) {
          commentPattern.lastIndex = 0;
          return token("token-comment", match);
        }

        commentPattern.lastIndex = 0;

        if (/^["'`]/.test(match)) {
          return token("token-string", match);
        }

        if (
          /^(true|false|null|undefined|None|True|False|NULL)$/.test(match)
        ) {
          return token("token-boolean", match);
        }

        if (
          /^(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|new|this|super|async|await|import|from|export|default|try|catch|finally|throw|typeof|instanceof|in|of|def|lambda|pass|with|as|yield|public|private|protected|static|void|int|float|double|char|bool|boolean|string|struct|namespace|using|include|echo|fi|then|elif)$/.test(match)
        ) {
          return token("token-keyword", match);
        }

        if (/^\d/.test(match)) {
          return token("token-number", match);
        }

        if (/^[A-Za-z_$][\w$]*$/.test(match)) {
          return token("token-function", match);
        }

        if (/^[+*/%=<>!&|^~?:-]+$/.test(match)) {
          return token("token-operator", match);
        }

        if (/^[{}()[\].,;]$/.test(match)) {
          return token("token-punctuation", match);
        }

        return escapeHTML(match);
      });
    }

    return escapeHTML(source);
  }

  // ==========================================
  // 11. AFFICHAGE DU CONTENU ET DES CODES
  // ==========================================

  // ----- Détection des sous-titres (1️⃣ Titre –  /  1. **Titre**) -----

  function parseTitleLine(line, lines, i) {
    let m = line.match(/^\s*(?:(\d)\uFE0F?\u20E3|(\u{1F51F}))\s*(.+)$/u);

    if (m) {
      const raw = m[3].trim();
      const text = raw.replace(/\*\*/g, "").replace(/[\s–—:-]+$/, "").trim();

      const looksLikeTitle =
        text &&
        text.length <= 110 &&
        (
          /\*\*/.test(raw) ||
          /[–—:-]$/.test(raw) ||
          (text.length <= 70 && !/[.!?]$/.test(raw))
        );

      return looksLikeTitle
        ? { num: m[2] ? "10" : m[1], text }
        : null;
    }

    m = line.match(/^\s*(\d{1,2})[.)]\s+\*\*(.+?)\*\*\s*[:–—-]?\s*$/);

    if (m) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;

      if (j < lines.length && /^\s*[-*•+]\s+/.test(lines[j])) {
        return { num: m[1], text: m[2].trim() };
      }
    }

    return null;
  }

  function titleHTML(tag, cls, num, text) {
    return (
      `<${tag} class="ai-heading ${cls}">` +
      (num ? `<span class="ai-num">${escapeHTML(num)}</span>` : "") +
      `<span class="ai-heading-text">${renderInline(text)}</span>` +
      `</${tag}>`
    );
  }

  function splitHeadingNumber(text) {
    let m = text.match(/^(\d{1,2})[.)]\s+(.+)$/);
    if (m) return { num: m[1], text: m[2] };

    m = text.match(/^(\d)\uFE0F?\u20E3\s*(.+)$/u);
    if (m) return { num: m[1], text: m[2] };

    // « Dingana 1 – Titre », « Étape 2 : Titre », « Step 3. Titre »
    m = text.match(
      /^(?:Dingana|Fizarana|Andiany|Étape|Etape|Partie|Step|Part)\s+(\d{1,2})\s*[-–—:.)]*\s*(.+)$/i
    );
    if (m) return { num: m[1], text: m[2] };

    return { num: null, text };
  }

  // ----- Listes imbriquées -----

  const LIST_RE = /^(\s*)([-*•+]|\d{1,3}[.)])\s+(.*)$/;
  const HR_RE = /^\s*([-*_])(\s*\1){2,}\s*$/;

  function renderList(items) {
    let html = "";
    const stack = [];

    items.forEach(item => {
      const tag = item.ordered ? "ol" : "ul";

      while (stack.length && item.indent < stack[stack.length - 1].indent) {
        html += "</li></" + stack.pop().tag + ">";
      }

      const top = stack[stack.length - 1];

      if (!top || item.indent > top.indent) {
        const start =
          item.ordered && !top && item.number > 1
            ? ` start="${item.number}"`
            : "";

        html += `<${tag}${start}>`;
        stack.push({ indent: item.indent, tag });
      } else {
        html += "</li>";

        if (top.tag !== tag) {
          html += `</${top.tag}><${tag}>`;
          top.tag = tag;
        }
      }

      html += "<li>" + renderInline(item.text).replace(/\n/g, "<br>");
    });

    while (stack.length) {
      html += "</li></" + stack.pop().tag + ">";
    }

    return html;
  }

  // ----- Tableaux -----

  const isTableSep = line =>
    line.includes("|") &&
    line.includes("-") &&
    /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

  const splitRow = line =>
    line.trim().replace(/^\|/, "").replace(/\|$/, "")
      .split("|").map(cell => cell.trim());

  // ----- Parseur de blocs Markdown -----

  function renderBlocks(text) {
    const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    let para = [];
    let i = 0;

    const flush = () => {
      if (para.length) {
        out.push("<p>" + para.map(renderInline).join("<br>") + "</p>");
        para = [];
      }
    };

    while (i < lines.length) {
      const line = lines[i];

      // Ligne vide
      if (!line.trim()) {
        flush();
        i++;
        continue;
      }

      // Séparateur
      if (HR_RE.test(line)) {
        flush();
        out.push("<hr>");
        i++;
        continue;
      }

      // Titres # ## ###
      let m = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);

      if (m) {
        flush();
        const level = Math.min(m[1].length, 4);
        const parts = splitHeadingNumber(m[2].replace(/\*\*/g, ""));

        out.push(titleHTML(
          "h" + (level + 1),
          "ai-h" + level,
          parts.num,
          parts.text
        ));

        i++;
        continue;
      }

      // Sous-titres numérotés
      const title = parseTitleLine(line, lines, i);

      if (title) {
        flush();
        out.push(titleHTML("h3", "ai-h3 ai-subtitle", title.num, title.text));
        i++;
        continue;
      }

      // Petit titre en gras seul : **Titre :**
      m = line.match(/^\s*\*\*(.+?)\*\*\s*:?\s*$/);

      if (m && m[1].length <= 90) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;

        const endsWithColon = /:\s*$/.test(line);
        const nextIsList = j < lines.length && LIST_RE.test(lines[j]);

        if (endsWithColon || nextIsList) {
          flush();
          out.push(`<h4 class="ai-minor">${renderInline(m[1])}</h4>`);
          i++;
          continue;
        }
      }

      // Citation
      if (/^\s*>\s?/.test(line)) {
        flush();
        const quote = [];

        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^\s*>\s?/, ""));
          i++;
        }

        out.push(
          "<blockquote>" +
          quote.map(renderInline).join("<br>") +
          "</blockquote>"
        );
        continue;
      }

      // Tableau
      if (line.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        flush();
        const head = splitRow(line);
        i += 2;

        const rows = [];

        while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
          rows.push(splitRow(lines[i]));
          i++;
        }

        out.push(
          '<div class="table-scroll"><table><thead><tr>' +
          head.map(c => `<th>${renderInline(c)}</th>`).join("") +
          "</tr></thead><tbody>" +
          rows.map(r =>
            "<tr>" + r.map(c => `<td>${renderInline(c)}</td>`).join("") + "</tr>"
          ).join("") +
          "</tbody></table></div>"
        );
        continue;
      }

      // Liste
      if (LIST_RE.test(line)) {
        flush();
        const items = [];

        while (i < lines.length) {
          const current = lines[i];
          const lm = current.match(LIST_RE);

          if (lm && !HR_RE.test(current)) {
            if (items.length && parseTitleLine(current, lines, i)) break;

            items.push({
              indent: lm[1].replace(/\t/g, "    ").length,
              ordered: /\d/.test(lm[2]),
              number: parseInt(lm[2], 10),
              text: lm[3]
            });

            i++;
            continue;
          }

          if (!current.trim()) {
            let j = i + 1;
            while (j < lines.length && !lines[j].trim()) j++;

            if (
              j < lines.length &&
              LIST_RE.test(lines[j]) &&
              !HR_RE.test(lines[j]) &&
              !parseTitleLine(lines[j], lines, j)
            ) {
              i = j;
              continue;
            }

            break;
          }

          if (/^\s{2,}\S/.test(current) && items.length) {
            items[items.length - 1].text += "\n" + current.trim();
            i++;
            continue;
          }

          break;
        }

        out.push(renderList(items));
        continue;
      }

      // Paragraphe normal
      para.push(line);
      i++;
    }

    flush();
    return out.join("");
  }

  // ----- Contenu complet : blocs de code + markdown -----

  function renderContent(text, options = {}) {
    const markdown = options.markdown !== false;
    const blocks = [];

    const stash = (language, code) => {
      blocks.push({
        language: language || "code",
        code: code.replace(/\n$/, "")
      });

      return `\n%%CODEBLOCK${blocks.length - 1}%%\n`;
    };

    let source = String(text || "").replace(
      /```([\w+#.-]*)\n?([\s\S]*?)```/g,
      (_, language, code) => stash(language, code)
    );

    // Bloc de code non fermé (réponse coupée)
    source = source.replace(
      /```([\w+#.-]*)\n?([\s\S]*)$/,
      (_, language, code) => stash(language, code)
    );

    const pieces = source.split(/(%%CODEBLOCK\d+%%)/g);

    return pieces.map(piece => {
      const match = piece.match(/^%%CODEBLOCK(\d+)%%$/);

      if (match) {
        const block = blocks[Number(match[1])];
        if (!block) return "";

        const id = "code-" + uid();

        return `
          <div class="code-block">
            <div class="code-header">
              <span>${escapeHTML(block.language.toUpperCase())}</span>
              <button class="copy-code-btn" type="button"
                data-copy-code="${id}" aria-label="Copier le code">
                ${svgIcon("copy")}
                <span>Copier le code</span>
              </button>
            </div>
            <div class="code-scroll">
              <pre><code id="${id}">${highlightCode(
                block.code,
                block.language
              )}</code></pre>
            </div>
          </div>`;
      }

      if (markdown) return renderBlocks(piece);

      // Messages de l'utilisateur : texte simple
      return piece.split(/\n{2,}/).filter(Boolean).map(paragraph =>
        "<p>" +
        paragraph.split("\n").map(line => renderInline(line, { plain: true })).join("<br>") +
        "</p>"
      ).join("");
    }).join("");
  }

  // ==========================================
  // 12. ACTIONS DES MESSAGES
  // ==========================================

  function createMessageActions(message) {
    const actions = document.createElement("div");
    actions.className = "message-actions";
    actions.setAttribute("aria-label", "Actions sur la réponse");

    const buttons = [
      { action: "copy", icon: "copy", label: "Copier" },
      { action: "like", icon: "like", label: "J’aime" },
      { action: "dislike", icon: "dislike", label: "Je n’aime pas" },
      { action: "speak", icon: "speak", label: "Lecture vocale" },
      { action: "share", icon: "share", label: "Partager" },
      { action: "more", icon: "more", label: "Plus d’options" }
    ];

    buttons.forEach(item => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "message-action";
      button.dataset.messageAction = item.action;
      button.dataset.messageId = message.id;
      button.title = item.label;
      button.setAttribute("aria-label", item.label);

      button.innerHTML = svgIcon(item.icon);

      if (item.action === "like" && message.feedback === "like") {
        button.classList.add("is-active");
        button.setAttribute("aria-pressed", "true");
      } else if (
        item.action === "dislike" &&
        message.feedback === "dislike"
      ) {
        button.classList.add("is-active");
        button.setAttribute("aria-pressed", "true");
      } else {
        button.setAttribute("aria-pressed", "false");
      }

      actions.append(button);
    });

    return actions;
  }

    // ==========================================
  // 12B. MODIFICATION D'UN MESSAGE (FAÇON CLAUDE)
  // ==========================================

  const EDIT_PATHS = {
    pencil: '<path d="m16 4 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4 15l-.8 5Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    send: '<path d="M12 19V5m-6 6 6-6 6 6"/>'
  };

  function editIcon(name) {
    return `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
        stroke="currentColor" stroke-width="1.9"
        stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true" focusable="false">
        ${EDIT_PATHS[name] || ""}
      </svg>`;
  }

  // Bouton copier + crayon sous la bulle
  function createUserActions(message) {
    const bar = document.createElement("div");
    bar.className = "user-actions";

    [
      { action: "copy", label: "Copier", icon: svgIcon("copy") },
      { action: "edit", label: "Modifier", icon: editIcon("pencil") }
    ].forEach(item => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "user-action";
      button.dataset.userAction = item.action;
      button.dataset.messageId = message.id;
      button.title = item.label;
      button.setAttribute("aria-label", item.label);
      button.innerHTML = item.icon;

      bar.append(button);
    });

    return bar;
  }

  function removeUserActions() {
    document.querySelectorAll(".user-actions").forEach(node => node.remove());
  }

  // Zone de modification DANS la bulle
  function createMessageEditor(message) {
    const box = document.createElement("div");
    box.className = "message-edit";

    // Tsy hisy menu contextuel / appui long rehefa manoratra ao
    box.addEventListener("pointerdown", e => e.stopPropagation());
    box.addEventListener("contextmenu", e => e.stopPropagation());

    const area = document.createElement("textarea");
    area.className = "message-edit-input";
    area.id = "messageEditInput";
    area.value = message.content;
    area.rows = 1;
    area.maxLength = 12000;
    area.dataset.messageId = message.id;
    area.setAttribute("aria-label", "Modifier votre message");

    const bar = document.createElement("div");
    bar.className = "message-edit-actions";

    bar.innerHTML = `
      <button type="button" class="edit-btn edit-cancel"
        data-edit-cancel aria-label="Annuler">
        <span class="edit-orb">${editIcon("close")}</span>
        <span class="edit-label">Annuler</span>
      </button>
      <button type="button" class="edit-btn edit-send"
        data-edit-send aria-label="Envoyer">
        <span class="edit-orb">${editIcon("send")}</span>
        <span class="edit-label">Envoyer</span>
      </button>`;

    box.append(area, bar);
    return box;
  }

  function autoSizeEdit(area) {
    area.style.height = "auto";
    area.style.height = Math.min(area.scrollHeight, 260) + "px";
  }

  function startEditMessage(id) {
    const message = getMessage(id);

    if (!message || message.role !== "user") {
      toast("Vous pouvez modifier uniquement vos messages.");
      return;
    }

    if (isGenerating) {
      toast("GILARIS AI mbola mamaly… tsindrio « Arrêter » aloha.");
      return;
    }

    editingMessageId = id;
    removeUserActions();
    renderMessages({ scroll: false });

    const area = document.getElementById("messageEditInput");

    if (area) {
      autoSizeEdit(area);
      area.focus();

      const end = area.value.length;
      area.setSelectionRange(end, end);
      area.scrollIntoView({ block: "nearest" });
    }
  }

  function cancelEdit() {
    editingMessageId = null;
    renderMessages({ scroll: false });
  }

  async function submitEdit() {
    const area = document.getElementById("messageEditInput");
    if (!area) return;

    const session = getActiveSession();
    if (!session) return;

    const index = session.messages.findIndex(
      m => m.id === area.dataset.messageId
    );

    if (index < 0) {
      cancelEdit();
      return;
    }

    const message = session.messages[index];
    const text = area.value.trim();

    if (isGenerating) {
      toast("GILARIS AI mbola mamaly… tsindrio « Arrêter » aloha.");
      return;
    }

    if (!text && !message.imageData) {
      toast("Le message ne peut pas être vide.");
      return;
    }

    // Tsy nisy fanovana : mikatona fotsiny
    if (text === message.content) {
      cancelEdit();
      toast("Aucune modification.");
      return;
    }

    // Tantara alohan'ny hafatra novaina
    const history = session.messages
      .slice(0, index)
      .filter(m =>
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string" &&
        !m.isError
      )
      .slice(-12)
      .map(m => ({ role: m.role, content: m.content }));

    // Ovaina ny hafatra, fafana ny rehetra aorian'izy
    message.content = text;
    message.edited = true;
    session.messages = session.messages.slice(0, index + 1);
    session.updatedAt = now();

   if (
      !session.customTitle &&
      session.messages.findIndex(m => m.role === "user") === index
    ) {
      const clean = text.replace(/\s+/g, " ").trim();

      session.title = clean
        ? clean.slice(0, 43) + (clean.length > 43 ? "…" : "")
        : "Image envoyée";
    }

    editingMessageId = null;
    stopSpeaking();
    saveState();
    renderHistory();
    renderMessages();

    // Mamorona valiny vaovao
    if (aiRequestController) aiRequestController.abort();
    clearTimeout(generationTimer);
    generationTimer = null;

    const prompt = text ||
      "Analyse cette image et décris précisément ce que tu observes.";

    const token = ++generationToken;

    setTyping(
      true,
      message.imageData
        ? "GILARIS AI analyse votre image…"
        : "GILARIS AI réfléchit…"
    );

    try {
      const result = await requestGilarisAI(
        prompt,
        message.imageData || null,
        history
      );

      if (token !== generationToken) return;

      await typeOutReply(result, token);

    } catch (error) {
      if (token !== generationToken) return;

      console.error("GILARIS AI :", error);

      addMessage(
        "assistant",
        "⚠️ **La réponse de l'IA n'a pas pu être obtenue.**\n\n" +
        error.message +
        "\n\nVérifiez le backend et la connexion au service IA.",
        { isError: true }
      );

    } finally {
      if (token === generationToken) {
        generationTimer = null;
        setTyping(false);
      }
    }
  }

  // Clic sur une bulle / sur ses boutons. Retourne true si traité.
  function handleUserMessageClick(target) {
    const act = target.closest("[data-user-action]");

    if (act) {
      const message = getMessage(act.dataset.messageId);

      if (!message) return true;

      if (act.dataset.userAction === "copy") {
        copyText(message.content);

        act.innerHTML = svgIcon("check");
        setTimeout(() => {
          if (act.isConnected) act.innerHTML = svgIcon("copy");
        }, 1400);

      } else if (act.dataset.userAction === "edit") {
        startEditMessage(message.id);
      }

      return true;
    }

    if (target.closest("[data-edit-cancel]")) {
      cancelEdit();
      return true;
    }

    if (target.closest("[data-edit-send]")) {
      submitEdit();
      return true;
    }

    if (target.closest(".message-edit")) return true;

    const bubble = target.closest(".message-row.user .message-content");

    if (bubble) {
      if (target.closest("a, button, img, .chat-image-clickable")) {
        return false;
      }

      const picked = window.getSelection
        ? String(window.getSelection())
        : "";

      if (picked) return false;

      const row = bubble.closest(".message-row");
      const stack = bubble.closest(".user-stack");

      if (!row || !stack) return false;

      const alreadyOpen = stack.querySelector(".user-actions");

      removeUserActions();

      if (!alreadyOpen) {
        const message = getMessage(row.dataset.messageId);
        if (message) stack.append(createUserActions(message));
      }

      return true;
    }

    if (!target.closest(".user-actions")) removeUserActions();

    return false;
  }

  document.addEventListener("input", event => {
    const t = event.target;

    if (t instanceof Element && t.matches(".message-edit-input")) {
      autoSizeEdit(t);
    }
  });

  document.addEventListener("keydown", event => {
    const t = event.target;

    if (!(t instanceof Element) || !t.matches(".message-edit-input")) {
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      cancelEdit();

    } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submitEdit();
    }
  });

  // ==========================================
  // 13. AFFICHAGE DES MESSAGES
  // ==========================================

  function downloadGeneratedImage(dataUrl) {
    try {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i.exec(dataUrl || "");
      if (!m) throw new Error("Sary tsy mety");

      const bin = atob(m[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

      const ext = m[1].split("/")[1].replace("jpeg", "jpg");
      const fileName = "gilaris-ai-" + Date.now() + "." + ext;
      const file = new File([bytes], fileName, { type: m[1] });

      // 1) Fampitana (Share) : azo atao ny "Enregistrer" avy ao
      if (
        navigator.canShare &&
        navigator.canShare({ files: [file] }) &&
        navigator.share
      ) {
        navigator.share({ files: [file], title: "GILARIS AI" })
          .catch(() => {});
        return;
      }

      // 2) Raha tsy mandeha ny Share : aseho lehibe ny sary
      showImageSaver(dataUrl);
    } catch (err) {
      console.error("GILARIS download :", err);
      showImageSaver(dataUrl);
    }
  }

  // Fampisehoana lehibe (tsy mampiasa téléchargement, ka tsy mianjera ny Acode)
  function showImageSaver(dataUrl) {
    const old = document.getElementById("gilaris-saver");
    if (old) old.remove();

    const box = document.createElement("div");
    box.id = "gilaris-saver";
    box.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.92);" +
      "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
      "gap:14px;padding:16px;";

    const hint = document.createElement("div");
    hint.textContent =
      "Tsindrio maharitra ny sary dia misafidiya « Enregistrer l'image » / « Télécharger l'image »";
    hint.style.cssText =
      "color:#00e5ff;font-weight:600;text-align:center;font-size:.95rem;";

    const img = document.createElement("img");
    img.src = dataUrl;
    img.alt = "Sary noforonin'ny GILARIS AI";
    img.style.cssText =
      "max-width:100%;max-height:70vh;border-radius:12px;" +
      "border:1px solid rgba(0,229,255,.55);";

    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "✕ Hidio";
    close.className = "gilaris-download-btn";
    close.addEventListener("click", () => box.remove());

    box.append(hint, img, close);
    document.body.appendChild(box);
  }

  (function injectDownloadStyle() {
    if (document.getElementById("gilaris-dl-style")) return;
    const st = document.createElement("style");
    st.id = "gilaris-dl-style";
    st.textContent =
      ".gilaris-download-btn{display:inline-flex;align-items:center;gap:8px;margin:8px 12px 12px;padding:10px 18px;font:inherit;font-size:.95rem;font-weight:600;color:#00e5ff;background:rgba(0,229,255,.08);border:1px solid rgba(0,229,255,.55);border-radius:12px;cursor:pointer;box-shadow:0 0 12px rgba(0,229,255,.25)}" +
      ".gilaris-download-btn:active{transform:scale(.96)}";
    document.head.appendChild(st);
  })();
  
  function renderMessages(options = {}) {
    if (!el.messages || !el.welcome) return;

    const { scroll = true } = options;

    const session = getActiveSession();
    el.messages.replaceChildren();

    const messages = session ? session.messages : [];

    // Raha tsy ao amin'ity conversation ity intsony ny hafatra voa-modifier
    if (editingMessageId && !messages.some(m => m.id === editingMessageId)) {
      editingMessageId = null;
    }

    el.welcome.classList.toggle("hidden", messages.length > 0);

    messages.forEach(message => {
      const row = document.createElement("article");

      row.className =
        "message-row " +
        (message.role === "user" ? "user" : "assistant");

      row.dataset.messageId = message.id;

      const avatar = document.createElement("div");
      avatar.className = "message-avatar";
      avatar.textContent = message.role === "user" ? "A" : "G";
      avatar.setAttribute("aria-hidden", "true");

      const body = document.createElement("div");
      body.className = "message-content";
      const isEditing =
        message.role === "user" && message.id === editingMessageId;

      if (isEditing) {
        body.classList.add("is-editing");
        body.replaceChildren(createMessageEditor(message));
      } else {
        body.innerHTML = renderContent(message.content, {
          markdown: message.role !== "user"
        });
      }

      if (message.imageData && message.role === "user") {
        const img = document.createElement("img");

        img.src = message.imageData;
        img.alt = "Image jointe — toucher pour agrandir";
        img.className = "chat-image-clickable";
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", "Ouvrir l’image en plein écran");
        img.dataset.imageName = "gilaris-image";

        body.prepend(img);
      }

      
if (message.role === "assistant") {
  const galleryItems = Array.isArray(message.images)
    ? message.images.slice(0, 4)
    : [];

  const gallery = document.createElement("div");
  gallery.className = "gilaris-image-gallery";

  // Sary noforonin'ny AI
  if (
    message.generatedImage &&
    /^data:image\/(?:jpeg|png|webp);base64,/i.test(
      message.generatedImage
    )
  ) {
    const figure = document.createElement("figure");
    figure.className = "gilaris-generated-figure";

    const generated = document.createElement("img");
    generated.src = message.generatedImage;
    generated.alt = "Sary noforonin'ny GILARIS AI";
    generated.loading = "lazy";
    generated.className =
      "chat-image-clickable gilaris-generated-image";
    generated.tabIndex = 0;
    generated.setAttribute("role", "button");
    generated.setAttribute(
      "aria-label",
      "Agrandir le dessin généré"
    );
    generated.dataset.imageName =
      "Sary noforonin'ny GILARIS AI";

    figure.append(generated);

    const caption = document.createElement("figcaption");
    caption.textContent =
      "Sary noforonin'ny GILARIS AI";

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "gilaris-download-btn";
    dlBtn.textContent = "⬇ Télécharger";
    dlBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      downloadGeneratedImage(message.generatedImage);
    });

    figure.append(caption, dlBtn);
    gallery.append(figure);
  }

  // Sary avy amin'ny Wikimedia Commons
  galleryItems.forEach(item => {
    if (
      !item ||
      typeof item.url !== "string" ||
      !/^https:\/\/upload\.wikimedia\.org\//i.test(item.url) ||
      typeof item.pageUrl !== "string" ||
      !/^https:\/\/commons\.wikimedia\.org\//i.test(item.pageUrl)
    ) {
      return;
    }

    const figure = document.createElement("figure");
    figure.className = "gilaris-image-card";

    const img = document.createElement("img");
    img.src = item.url;
    img.alt = String(
      item.title || "Sary mifandraika"
    ).slice(0, 140);
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.className =
      "chat-image-clickable gilaris-search-image";
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute(
      "aria-label",
      "Agrandir l’image : " + img.alt
    );
    img.dataset.imageName = img.alt;

    figure.append(img);

    const caption = document.createElement("figcaption");
    caption.textContent = img.alt;

    const license = document.createElement("small");
    license.textContent = String(
      item.license || "Licence à vérifier"
    ).slice(0, 90);

    const source = document.createElement("a");
    source.href = item.pageUrl;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = "Loharano: Wikimedia Commons";

    figure.append(caption, license, source);
    gallery.append(figure);
  });

  if (gallery.childElementCount) {
    body.append(gallery);
  }
}

      const meta = document.createElement("div");
      meta.className = "message-meta";

      const time = document.createElement("span");
      time.textContent = formatTime(message.createdAt);

      const role = document.createElement("span");
      role.textContent =
        message.role === "user" ? "Vous" : "GILARIS AI";

      meta.append(role, time);
      body.append(meta);

      if (message.role === "assistant") {
        body.append(createMessageActions(message));
      }

      if (message.role === "user") {
        if (isEditing) {
          const metaEl = body.querySelector(":scope > .message-meta");
          if (metaEl) metaEl.remove();
        }

        const stack = document.createElement("div");
        stack.className = "user-stack" + (isEditing ? " is-editing" : "");
        stack.append(body);

        row.append(avatar, stack);
      } else {
        row.append(avatar, body);
      }

      el.messages.append(row);
    });

    if (scroll) scrollToBottom();
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (el.chatScroll) {
        el.chatScroll.scrollTop = el.chatScroll.scrollHeight;
      }
    });
  }

  function addMessage(role, content, extras = {}) {
    const session = getActiveSession();
    if (!session) return null;

    const message = {
      id: uid(),
      role,
      content,
      createdAt: now(),
      ...extras
    };

    session.messages.push(message);
    session.updatedAt = now();

    if (role === "user" && session.title === "Nouvelle conversation") {
      const clean = content.replace(/\s+/g, " ").trim();

      session.title = clean
        ? clean.slice(0, 43) + (clean.length > 43 ? "…" : "")
        : "Image envoyée";
    }

    saveState();
    renderHistory();
    renderMessages();

    return message;
  }

  // ==========================================
  // 14. REQUETE REELLE AU BACKEND
  // NE PAS MODIFIER LE FORMAT API
  // ==========================================

  // Fiteny + fomba fanoratana nofidin'ny mpampiasa (avy amin'ny parametres.js)
  function replyInstruction() {
    const prefs = window.GILARIS_SETTINGS || {};
    const parts = [];

    const lang = {
      mg: "en malgache",
      fr: "en français",
      en: "en anglais"
    }[prefs.lang];

    if (lang) parts.push("réponds " + lang);

    if (typeof prefs.extra === "string" && prefs.extra.trim()) {
      parts.push(prefs.extra.trim().replace(/[.\s]+$/, ""));
    }

   // Mémoire, projet... (avy amin'ny claude-features.js)
    const more = window.GILARIS_FEATURES && window.GILARIS_FEATURES.instruction
      ? window.GILARIS_FEATURES.instruction()
      : "";

    if (more) parts.push(more.replace(/[.\s]+$/, ""));

    return parts.length
      ? "\n\n(Consigne : " + parts.join(". ") + ".)"
      : "";
  }

    // ==========================================
  // 14B. STREAMING (SSE) — valiny miseho miandalana toa an'i Claude
  // ==========================================

  const AI_STREAM_URL = AI_BACKEND_URL.replace(/\/api\/chat$/, "/api/chat-stream");

  const LIVE_STATUS = {
    search: "Recherche sur le web…",
    image: "Création de l'image…"
  };

  // Mamaky ny fandefasana SSE (event: ... / data: ...)
  async function readSSE(response, onEvent) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      let at;

      while ((at = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);

        let event = "message";
        let data = "";

        block.split("\n").forEach(line => {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data += line.slice(5).trim();
        });

        if (!data) continue;

        try {
          onEvent(event, JSON.parse(data));
        } catch (e) {
          if (e instanceof SyntaxError) continue;
          throw e;
        }
      }
    }
  }

  // Andalana vaovao miseho mivantana rehefa mandeha ny valiny
  function createLiveReply() {
    if (!el.messages) return null;

    const row = document.createElement("article");
    row.className = "message-row assistant is-streaming";

    const body = document.createElement("div");
    body.className = "message-content";

    const status = document.createElement("div");
    status.className = "live-status";
    status.hidden = true;

    const think = document.createElement("details");
    think.className = "thinking-block";
    think.hidden = true;
    think.innerHTML =
      "<summary>Réflexion…</summary><div class=\"thinking-text\"></div>";

    const answer = document.createElement("div");
    answer.className = "live-answer";

    body.append(status, think, answer);
    row.append(body);
    el.messages.append(row);

    const caret = document.createElement("span");
    caret.className = "type-caret";

    const blockTags = ["P", "UL", "OL", "LI", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "DIV"];

    let text = "";
    let thought = "";
    let queued = false;

    const view = () => {
      const box = el.chatScroll;

      if (box && box.scrollHeight > box.clientHeight + 2) {
        return {
          gap: box.scrollHeight - box.scrollTop - box.clientHeight,
          go: () => { box.scrollTop = box.scrollHeight; }
        };
      }

      const doc = document.documentElement;

      return {
        gap: doc.scrollHeight - window.scrollY - window.innerHeight,
        go: () => window.scrollTo(0, doc.scrollHeight)
      };
    };

    const paint = () => {
      queued = false;

      const v = view();
      const follow = v.gap < 260;

      answer.innerHTML = renderContent(stabilizePartial(text), { markdown: true });

      let host = answer;

      while (
        host.lastElementChild &&
        blockTags.includes(host.lastElementChild.tagName) &&
        !host.lastElementChild.classList.contains("code-block")
      ) {
        host = host.lastElementChild;
      }

      host.append(caret);

      if (follow) view().go();
    };

    const schedule = () => {
      if (queued) return;
      queued = true;
      setTimeout(() => requestAnimationFrame(paint), 40);
    };

    return {
      addText(chunk) {
        text += chunk;
        status.hidden = true;
        schedule();
      },

      addThink(chunk) {
        thought += chunk;
        think.hidden = false;
        think.querySelector(".thinking-text").textContent = thought;
      },

      setStatus(name) {
        const label = LIVE_STATUS[name];
        if (!label) return;

        status.textContent = label;
        status.hidden = false;
      },

      remove() {
        row.remove();
      }
    };
  }

  async function requestGilarisAI(prompt, imageData = null, history = []) {
    const features = window.GILARIS_FEATURES || {};

    if (features.stream === false) {
      return requestGilarisAILegacy(prompt, imageData, history);
    }

    if (aiRequestController) {
      aiRequestController.abort();
    }

    const controller = new AbortController();
    aiRequestController = controller;

    let idleTimer = null;

    const arm = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
    };

    arm();

    let live = null;
    let full = "";
    let thinking = "";
    let meta = {};
    let streamError = null;

    const toLegacy = () => {
      clearTimeout(idleTimer);

      if (aiRequestController === controller) aiRequestController = null;

      return requestGilarisAILegacy(prompt, imageData, history);
    };

    try {
      const response = await fetch(AI_STREAM_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({
          message: String(prompt || "").trim() + replyInstruction(),
          image: imageData,
          webSearch: typeof features.webSearch === "boolean" ? features.webSearch : undefined,

          history: history
            .filter(item =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
            )
            .slice(-12)
            .map(item => ({
              role: item.role,
              content: item.content.slice(0, 12000)
            }))
        }),

        signal: controller.signal
      });

      // Worker taloha tsy mbola manana /api/chat-stream : averina ny fomba taloha
      if (response.status === 404 || response.status === 405 || !response.body) {
        return await toLegacy();
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(data.error || `Erreur serveur HTTP ${response.status}`);
      }

      live = createLiveReply();

      await readSSE(response, (event, data) => {
        arm();

        if (event === "status") {
          if (live) live.setStatus(data.name);

        } else if (event === "meta") {
          meta = data || {};

        } else if (event === "think") {
          thinking += data.text || "";
          if (live) live.addThink(data.text || "");

        } else if (event === "delta") {
          if (!full && el.typing) el.typing.classList.add("hidden");

          full += data.text || "";
          if (live) live.addText(data.text || "");

        } else if (event === "error") {
          streamError = data;
        }
      });

      if (streamError) {
        throw new Error(streamError.error || "Le flux de réponse a été interrompu.");
      }

      if (!full.trim()) {
        throw new Error("Le serveur n'a renvoyé aucune réponse valide.");
      }

      return {
        streamed: true,
        reply: full.trim(),
        images: Array.isArray(meta.images) ? meta.images.slice(0, 4) : [],
        generatedImage: typeof meta.generatedImage === "string" ? meta.generatedImage : null,
        sources: Array.isArray(meta.sources) ? meta.sources.slice(0, 6) : [],
        thinking: thinking.slice(0, 6000)
      };

    } catch (error) {
      // Tahirizina ny ampahany efa tonga (Arrêter na tapaka afovoany)
      if (full.trim()) {
        addMessage("assistant", stabilizePartial(full), {
          sources: Array.isArray(meta.sources) ? meta.sources.slice(0, 6) : []
        });
      }

      if (error.name === "AbortError") {
        throw new Error(
          "La demande a été interrompue ou le délai de réponse a dépassé 90 secondes."
        );
      }

      if (error instanceof TypeError) {
        throw new Error(
          "Impossible de joindre le backend. Vérifiez que le serveur est démarré et accessible."
        );
      }

      throw error;

    } finally {
      clearTimeout(idleTimer);

      if (live) live.remove();

      if (aiRequestController === controller) {
        aiRequestController = null;
      }
    }
  }

  async function requestGilarisAILegacy(prompt, imageData = null, history = []) {
    if (aiRequestController) {
      aiRequestController.abort();
    }

    const controller = new AbortController();
    aiRequestController = controller;

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, AI_TIMEOUT_MS);

    try {
      const response = await fetch(AI_BACKEND_URL, {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          message: String(prompt || "").trim() + replyInstruction(),
          image: imageData,

          history: history
            .filter(item =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
            )
            .slice(-12)
            .map(item => ({
              role: item.role,
              content: item.content.slice(0, 12000)
            }))
        }),

        signal: controller.signal
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || `Erreur serveur HTTP ${response.status}`
        );
      }

      if (typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error("Le serveur n'a renvoyé aucune réponse valide.");
      }

      return {
  reply: data.reply.trim(),
  images: Array.isArray(data.images)
    ? data.images.slice(0, 4)
    : [],
  generatedImage:
    typeof data.generatedImage === "string"
      ? data.generatedImage
      : null
};

    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error(
          "La demande a été interrompue ou le délai de réponse a dépassé 90 secondes."
        );
      }

      if (error instanceof TypeError) {
        throw new Error(
          "Impossible de joindre le backend. Vérifiez que le serveur est démarré et accessible."
        );
      }

      throw error;

    } finally {
      clearTimeout(timeoutId);

      if (aiRequestController === controller) {
        aiRequestController = null;
      }
    }
  }

  // ==========================================
  // 15. RÉPONSES DE DEMONSTRATION
  // CONSERVEES POUR COMPATIBILITE
  // ==========================================

  function demoReply(prompt, hasImage) {
    const text = prompt.toLowerCase();

    if (hasImage) {
      return "🖼️ **Image reçue !**\n\n" +
        "Je suis actuellement en mode démo : l’image est affichée " +
        "dans la conversation, mais je ne dispose pas encore d’un " +
        "modèle de vision connecté pour l’analyser réellement.\n\n" +
        "Pour activer une véritable analyse, il faudra relier cette " +
        "interface à un backend sécurisé doté d’un modèle compatible " +
        "avec les images.";
    }

    if (/bonjour|salut|coucou|hello|salama|manao ahoana/.test(text)) {
      return "Bonjour ! 👋✨ Bienvenue dans **GILARIS AI — NEXUS V2.0**.\n\n" +
        "Je suis prêt à vous aider à apprendre, créer et innover. " +
        "Que souhaitez-vous explorer aujourd’hui ? 🚀";
    }

    if (/html|balise|page web/.test(text)) {
      return "🌐 **Découvrons les bases du HTML !**\n\n" +
        "HTML signifie *HyperText Markup Language*. Il sert à structurer " +
        "le contenu d’une page web : titres, paragraphes, images, liens " +
        "et formulaires.\n\nVoici un premier exemple :\n\n" +
        "```html\n" +
        "<!DOCTYPE html>\n" +
        '<html lang="fr">\n' +
        "<head>\n" +
        '  <meta charset="UTF-8">\n' +
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
        "  <title>Ma première page</title>\n" +
        "</head>\n" +
        "<body>\n" +
        "  <h1>Bonjour le monde !</h1>\n" +
        "  <p>Je crée ma première page web.</p>\n" +
        "</body>\n" +
        "</html>\n" +
        "```\n\n" +
        "**À retenir :** `head` contient les métadonnées et `body` " +
        "contient le contenu visible. En mode démo, cette réponse est " +
        "un exemple pédagogique, pas une réponse générée par un modèle IA connecté.";
    }

    if (/css|style|couleur/.test(text)) {
      return "🎨 **CSS : mettre en forme une page web**\n\n" +
        "CSS signifie *Cascading Style Sheets*. Il contrôle les couleurs, " +
        "les espacements, les polices et la disposition des éléments.\n\n" +
        "```css\n" +
        "body {\n" +
        "  margin: 0;\n" +
        "  font-family: Arial, sans-serif;\n" +
        "  background: #071329;\n" +
        "  color: #00eaff;\n" +
        "}\n\n" +
        "h1 {\n" +
        "  text-align: center;\n" +
        "  color: #f044e9;\n" +
        "}\n" +
        "```\n\n" +
        "**Exercice :** changez les couleurs et observez le résultat dans votre navigateur.";
    }

    if (/javascript|fonction|code|program|script/.test(text)) {
      return "💻 **Commençons avec JavaScript !**\n\n" +
        "JavaScript permet de rendre une page web interactive.\n\n" +
        "```javascript\n" +
        "function saluer(nom) {\n" +
        "  return `Bonjour ${nom} !`;\n" +
        "}\n\n" +
        'console.log(saluer("Arison"));\n' +
        "```\n\n" +
        "La fonction reçoit un nom et renvoie un message. " +
        "`console.log()` affiche ce message dans la console.\n\n" +
        "ℹ️ Cette réponse est un exemple prédéfini du mode démo. " +
        "Pour obtenir des réponses dynamiques, il faudra configurer un service IA côté serveur.";
    }

    if (/merci|misaotra/.test(text)) {
      return "Avec plaisir ! 🙏💙 Continuez à apprendre, à créer et à innover. " +
        "Chaque petit pas compte ! 🚀";
    }

    if (/aide|comment|explique|expliqu|crée|cree|fais|projet/.test(text)) {
      return "✨ Merci pour votre question !\n\n" +
        "Je suis actuellement en **mode démo**, donc je ne peux pas " +
        "produire une réponse intelligente et personnalisée à toutes les questions.\n\n" +
        "Pour avancer dès maintenant, précisez votre objectif : programmation, " +
        "création d’une application, apprentissage, rédaction ou analyse de code. " +
        "Je peux aussi vous montrer un exemple pédagogique prédéfini.\n\n" +
        "🔌 Pour des réponses réellement dynamiques, GILARIS AI devra être connecté à un backend sécurisé.";
    }

    return "💡 J’ai bien reçu votre message : « " +
      prompt.slice(0, 240) + (prompt.length > 240 ? "…" : "") +
      " ».\n\nJe fonctionne actuellement en **mode démo** : cette version " +
      "ne contacte pas encore de modèle IA. Les réponses sont simulées " +
      "pour tester l’interface et les interactions.\n\n" +
      "Vous pouvez tester les exemples HTML, CSS et JavaScript, joindre une image, " +
      "ou parcourir les outils. 🚀";
  }

  // ==========================================
  // 16. INDICATEUR DE GENERATION
  // ==========================================

  function setTyping(show, label = "GILARIS AI réfléchit…") {
    if (el.typing) {
      el.typing.classList.toggle("hidden", !show);
    }

    if (el.typingLabel) {
      el.typingLabel.textContent = label;
    }

    if (el.connection) {
      el.connection.textContent = show ? "Connexion IA…" : "Prêt";
    }

    isGenerating = show;
    updateSendState();

    const stopButton = $("#stopButton");

    if (stopButton) {
      stopButton.classList.toggle("hidden", !show);
    }

    if (show) scrollToBottom();
  }

  function stopGeneration(showNotice = true) {
    generationToken++;

    clearTimeout(generationTimer);
    generationTimer = null;

    if (aiRequestController) {
      aiRequestController.abort();
      aiRequestController = null;
    }

    setTyping(false);

    if (showNotice) {
      toast("Génération arrêtée.");
    }
  }

  // ==========================================
  // 17. ENVOI ET RECEPTION DES MESSAGES IA
  // ==========================================

  // Manadio ny soratra tsy feno alohan'ny rendu mandritra ny typewriter,
  // mba tsy hiseho ny marika markdown (**, #, `, [..](..)) tsy mbola mihidy
  function stabilizePartial(text) {
    let s = String(text || "").replace(/\r\n?/g, "\n");

    // Anaty bloc de code : renderContent no mikarakara azy
    if (((s.match(/```/g) || []).length) % 2 === 1) return s;

    // ``` na `` tsy feno eo amin'ny fiandohan'ny andalana
    s = s.replace(/(^|\n)[ \t]*`{1,2}$/, "$1");

    const lines = s.split("\n");
    let line = lines.pop();
    const prev = lines.length ? lines[lines.length - 1] : "";

    // Marika tokana tsy mbola misy atin'ny (#, -, 1., >, **, ---)
    if (/^\s*(?:[-*+_>]{1,3}|\d+[.)]?|#{1,6})\s*$/.test(line)) line = "";

    // Tableau mbola miandry ny andalana fanasokajiana
    if (line.includes("|") &&
        (!prev.includes("|") || /^[\s|:-]+$/.test(line))) line = "";

    if (line) {
      // Code inline tsy mihidy
      if (((line.match(/`/g) || []).length) % 2 === 1) {
        line = /`$/.test(line) ? line.slice(0, -1) : line + "`";
        return lines.concat(line).join("\n");
      }

      // Rohy tsy feno : [texte  na  [texte](http...
      line = line.replace(/\[[^\]\n]*(?:\]\([^)\n]*)?$/, "");

      // Asterisks
      const count = str => ({
        dbl: (str.match(/\*\*/g) || []).length,
        one: (str.replace(/\*\*/g, "").match(/\*/g) || []).length
      });

      const tail = line.match(/\*+$/);

      if (tail) {
        const run = tail[0].length;
        const before = count(line.slice(0, line.length - run));
        const closes = run === 1 ? before.one % 2 === 1
                      : run === 2 ? before.dbl % 2 === 1
                      : false;

        if (!closes) line = line.slice(0, line.length - run);
      }

      const c = count(line);
      if (c.one % 2 === 1) line += "*";
      if (c.dbl % 2 === 1) line += "**";

      // ~~barré~~
      if (/[^~]~$/.test(line)) line = line.slice(0, -1);
      else if (/~~$/.test(line) && ((line.match(/~~/g) || []).length) % 2 === 1) {
        line = line.slice(0, -2);
      }

      if (((line.match(/~~/g) || []).length) % 2 === 1) line += "~~";
    }

    // Header tableau tsy mbola misy andalana fanasokajiana : afenina
    if (!line && lines.length) {
      const l1 = lines[lines.length - 1];
      const l2 = lines.length > 1 ? lines[lines.length - 2] : "";

      if (l1.includes("|") && !l2.includes("|")) lines.pop();
    }

    lines.push(line);
    return lines.join("\n");
  }

  // Fampisehoana miandalana par litera (typewriter)
  async function typeOutReply(result, token) {
    const full = String(result.reply || "");

    const extras = {
      images: result.images,
      generatedImage: result.generatedImage,
      sources: result.sources,
      thinking: result.thinking
    };

    // Efa nipoitra miandalana : tsy ilaina intsony ny typewriter
    if (result.streamed) {
      addMessage("assistant", full, extras);
      return;
    }

    const reduce = !!(
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

    // Foana, lava loatra, na tsy tiana ny animation : aseho avy hatrany
    if (!el.messages || !full || full.length > 12000 || reduce) {
      addMessage("assistant", full, extras);
      return;
    }

    // Afenina ny "réfléchit…" fa mijanona ny bouton Arrêter
    if (el.typing) el.typing.classList.add("hidden");

    // Faritra hita : ambonin'ny barre d'écriture sy ny dock
    const visibleLimit = () => {
      let top = window.innerHeight;

      const area = document.getElementById("composerArea");
      if (area) top = Math.min(top, area.getBoundingClientRect().top);

      const dock = document.querySelector(".bottom-dock");

      if (dock && getComputedStyle(dock).display !== "none") {
        top = Math.min(top, dock.getBoundingClientRect().top);
      }

      return top;
    };

    // Mamindra ny pejy (na ny chat raha izy no mihetsika) araka ny px
    const moveView = amount => {
      if (amount <= 0) return;

      const box = el.chatScroll;

      if (box && box.scrollHeight > box.clientHeight + 2) {
        box.scrollTop += amount;
        return;
      }

      try {
        window.scrollBy({ top: amount, left: 0, behavior: "instant" });
      } catch (e) {
        window.scrollBy(0, amount);
      }
    };

    const row = document.createElement("article");
    row.className = "message-row assistant is-streaming";

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "G";
    avatar.setAttribute("aria-hidden", "true");

    const body = document.createElement("div");
    body.className = "message-content";

    row.append(avatar, body);
    el.messages.append(row);

    const caret = document.createElement("span");
    caret.className = "type-caret";

    const blockTags = [
      "P", "UL", "OL", "LI", "BLOCKQUOTE",
      "H1", "H2", "H3", "H4", "DIV"
    ];

    // Hafainganam-pandehany
    const step = Math.max(2, Math.ceil(full.length / 420));
    let shown = 0;

    // Manaraka ny curseur raha tsy niakatra hamaky ny mpampiasa
    let following = true;

    await new Promise(resolve => {
      const tick = () => {
        if (token !== generationToken) {
          resolve();
          return;
        }

        const limit = visibleLimit();

        // Hita akaiky ny faran'ny pejy ve ny curseur teo aloha ?
        if (caret.isConnected) {
          following = caret.getBoundingClientRect().bottom <= limit + 60;
        }

        shown = Math.min(full.length, shown + step);

        // Tsy tapahina ny emoji
        const code = full.charCodeAt(shown - 1);

        if (code >= 0xD800 && code <= 0xDBFF && shown < full.length) {
          shown++;
        }

        body.innerHTML = renderContent(
          stabilizePartial(full.slice(0, shown)),
          { markdown: true }
        );

        // Apetraka ao amin'ny faran'ny andalana farany ny curseur
        let host = body;

        while (
          host.lastElementChild &&
          blockTags.includes(host.lastElementChild.tagName) &&
          !host.lastElementChild.classList.contains("code-block")
        ) {
          host = host.lastElementChild;
        }

        host.append(caret);

        // Ny andalana farany miaraka amin'ny curseur dia hita foana
        if (following) {
          moveView(caret.getBoundingClientRect().bottom - (limit - 24));
        }

        if (shown >= full.length) {
          resolve();
        } else {
          setTimeout(tick, 30);
        }
      };

      tick();
    });

    row.remove();

    if (token === generationToken) {
      // Vita tsara : hafatra feno miaraka amin'ny bouton sy sary
      addMessage("assistant", full, extras);

      // Mijanona hita ny faran'ny valiny feno (bouton ambany)
      if (following) {
        requestAnimationFrame(() => {
          const rows = el.messages.querySelectorAll(".message-row");
          const last = rows[rows.length - 1];

          if (last) {
            moveView(
              last.getBoundingClientRect().bottom - (visibleLimit() - 12)
            );
          }
        });
      }

    } else if (shown > 0) {
      // Nijanona tamin'ny « Arrêter » : tahirizina ny ampahany efa miseho
      addMessage("assistant", stabilizePartial(full.slice(0, shown)));
    }
  }

    // ==========================================
  // 17B. RÉGÉNÉRER LE DERNIER VALINY
  // ==========================================

  async function generateReply(message, history) {
    if (aiRequestController) aiRequestController.abort();
    clearTimeout(generationTimer);
    generationTimer = null;

    const prompt = message.content ||
      "Analyse cette image et décris précisément ce que tu observes.";

    const token = ++generationToken;

    setTyping(
      true,
      message.imageData
        ? "GILARIS AI analyse votre image…"
        : "GILARIS AI réfléchit…"
    );

    try {
      const result = await requestGilarisAI(
        prompt + (message.attachText || ""),
        message.imageData || null,
        history
      );

      if (token !== generationToken) return;

      await typeOutReply(result, token);

    } catch (error) {
      if (token !== generationToken) return;

      console.error("GILARIS AI :", error);

      addMessage(
        "assistant",
        "⚠️ **La réponse de l'IA n'a pas pu être obtenue.**\n\n" +
        error.message +
        "\n\nVérifiez le backend et la connexion au service IA.",
        { isError: true }
      );

    } finally {
      if (token === generationToken) {
        generationTimer = null;
        setTyping(false);
      }
    }
  }

  async function regenerateLast() {
    if (isGenerating) {
      toast("GILARIS AI mbola mamaly… tsindrio « Arrêter » aloha.");
      return;
    }

    const session = getActiveSession();
    if (!session) return;

    // Hafatry ny mpampiasa farany
    let index = session.messages.length - 1;

    while (index >= 0 && session.messages[index].role !== "user") {
      index--;
    }

    if (index < 0) {
      toast("Aucun message à régénérer.");
      return;
    }

    const userMessage = session.messages[index];

    const history = session.messages
      .slice(0, index)
      .filter(m =>
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string" &&
        !m.isError
      )
      .slice(-12)
      .map(m => ({ role: m.role, content: m.content + (m.attachText || "") }));

    // Fafana ny valiny taloha
    session.messages = session.messages.slice(0, index + 1);
    session.updatedAt = now();

    stopSpeaking();
    saveState();
    renderHistory();
    renderMessages();

    await generateReply(userMessage, history);
  }

  // Tetezana ho an'ny fichier ivelany (regenerer.js)
  window.GILARIS_API = {
    regenerateLast,
    isBusy: () => isGenerating,
    save: () => saveState(),
    newChat: () => createNewChat(),
    stop: () => stopGeneration(false),
    getSessions: () => sessions,
    getActiveSession,
    clearHistory,
    toast,
    sendText: text => sendMessage(text, null),

    renameSession(id, title) {
      const session = sessions.find(s => s.id === id);

      const clean = String(title || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60);

      if (!session || !clean) return false;

      session.title = clean;
      session.customTitle = true;

      saveState();
      renderHistory();
      toast("Conversation renommée.");

      return true;
    }
  };

  async function sendMessage(rawText, imageData = null) {
    const content = String(rawText || "").trim();

    if (isGenerating) {
      toast("GILARIS AI mbola mamaly… tsindrio « Arrêter » raha hanapaka.");
      return;
    }

    if (!content && !imageData) {
      toast("Écrivez un message ou joignez une image.");
      return;
    }

    if (aiRequestController) {
      aiRequestController.abort();
    }

    clearTimeout(generationTimer);
    generationTimer = null;

    const prompt = content ||
      "Analyse cette image et décris précisément ce que tu observes.";

    const session = getActiveSession();

    if (!session) {
      toast("Impossible d'ouvrir la conversation.");
      return;
    }

    const history = session.messages
      .filter(message =>
        [ "user", "assistant" ].includes(message.role) &&
        typeof message.content === "string" &&
        !message.isError
      )
      .slice(-12)
      .map(message => ({
        role: message.role,
        content: message.content + (message.attachText || "")
      }));

    // Soratry ny fichier nampiarahina (avy amin'ny claude-features.js)
    const attachText = window.GILARIS_FEATURES && window.GILARIS_FEATURES.takeAttachment
      ? window.GILARIS_FEATURES.takeAttachment()
      : "";

    const userExtras = imageData ? { imageData } : {};
    if (attachText) userExtras.attachText = attachText;

    addMessage(
      "user",
      prompt,
      userExtras
    );

    pendingImage = null;
    clearAttachmentPreview();

    if (el.input) {
      el.input.value = "";
    }

    resizeInput();
    showView("chat");

    const token = ++generationToken;

    setTyping(
      true,
      imageData
        ? "GILARIS AI analyse votre image…"
        : "GILARIS AI réfléchit…"
    );

    try {
const result = await requestGilarisAI(
  prompt + attachText,
  imageData,
  history
);

if (token !== generationToken) return;

await typeOutReply(result, token);

    } catch (error) {
      if (token !== generationToken) return;

      console.error("GILARIS AI :", error);

      addMessage(
        "assistant",
        "⚠️ **La réponse de l'IA n'a pas pu être obtenue.**\n\n" +
        error.message +
        "\n\nVérifiez le backend et la connexion au service IA.",
        { isError: true }
      );

    } finally {
      if (token === generationToken) {
        generationTimer = null;
        setTyping(false);
      }
    }
  }

  // ==========================================
  // 18. ZONE DE SAISIE
  // ==========================================

  function updateSendState() {
    if (!el.send) return;

    const hasText = !!(el.input && el.input.value.trim());

    el.send.disabled = isGenerating || (!hasText && !pendingImage);
  }

  function resizeInput() {
    if (!el.input) return;

    el.input.style.height = "auto";

    el.input.style.height =
      Math.min(el.input.scrollHeight, 170) + "px";

    updateSendState();
  }

  // ==========================================
  // 19. COPIE DU TEXTE
  // ==========================================

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);

      } else {
        const area = document.createElement("textarea");

        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";

        document.body.append(area);
        area.select();

        const ok = document.execCommand("copy");

        area.remove();

        if (!ok) {
          throw new Error("Copie non prise en charge");
        }
      }

      toast("Copié dans le presse-papiers.");

    } catch (error) {
      console.warn("Erreur de copie :", error);
      toast("Copie impossible dans ce navigateur.");
    }
  }

  function getMessage(id) {
    const session = getActiveSession();

    return session
      ? session.messages.find(message => message.id === id)
      : null;
  }

  // ==========================================
  // 20. PIECES JOINTES ET PREVISUALISATION
  // ==========================================

  function clearAttachmentPreview() {
    pendingImage = null;

    if (el.attach) el.attach.classList.add("hidden");
    if (el.thumb) el.thumb.removeAttribute("src");

    if (el.attachmentName) {
      el.attachmentName.textContent = "";
    }

    if (el.file) {
      el.file.value = "";
    }

    if (el.visionPreview) {
      el.visionPreview.classList.add("hidden");
    }

    if (el.visionImage) {
      el.visionImage.removeAttribute("src");
    }

    updateSendState();
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Lecture impossible"));
      reader.readAsDataURL(file);
    });
  }

  async function prepareImage(file) {
    const original = await readFileAsDataURL(file);

    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Image illisible"));
        image.src = original;
      });

      const longest = Math.max(img.naturalWidth, img.naturalHeight);

      if (longest <= MAX_IMAGE_SIDE && file.size <= 700 * 1024) {
        return original;
      }

      const scale = Math.min(1, MAX_IMAGE_SIDE / longest);
      const canvas = document.createElement("canvas");

      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));

      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      return canvas.toDataURL("image/jpeg", 0.82);
    } catch (_) {
      return original;
    }
  }

  async function handleImageFile(file) {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast("Format refusé. Choisissez JPG, PNG ou WebP.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      toast("Image trop volumineuse : maximum 10 Mo.");
      return;
    }

    try {
      const data = await prepareImage(file);

      pendingImage = { name: file.name, data };

      if (el.thumb) el.thumb.src = data;
      if (el.attachmentName) el.attachmentName.textContent = file.name;
      if (el.attach) el.attach.classList.remove("hidden");
      if (el.visionImage) el.visionImage.src = data;
      if (el.visionPreview) el.visionPreview.classList.remove("hidden");

      updateSendState();
      toast("Image prête à être envoyée.");
    } catch (_) {
      toast("Impossible de lire cette image.");
    }
  }

  // ==========================================
  // 21. SIDEBAR MOBILE
  // ==========================================

  function openSidebar() {
    if (el.sidebar) el.sidebar.classList.add("open");
    if (el.overlay) el.overlay.classList.add("show");
  }

  function closeSidebar() {
    if (el.sidebar) el.sidebar.classList.remove("open");
    if (el.overlay) el.overlay.classList.remove("show");
  }

  // ==========================================
  // 22. THEME SOMBRE / CLAIR
  // ==========================================

  function setTheme(light) {
    document.body.classList.toggle("light-theme", light);

    const label = el.themeLabel
      ? $("span", el.themeLabel)
      : null;

    if (label) {
      label.textContent = light ? "Mode sombre" : "Mode clair";
    }

    if (el.theme) {
      el.theme.title = light
        ? "Activer le mode sombre"
        : "Activer le mode clair";
    }

    try {
      localStorage.setItem(THEME_KEY, light ? "light" : "dark");
    } catch (_) {}
  }

  function toggleTheme() {
    setTheme(!document.body.classList.contains("light-theme"));
  }

  // ==========================================
  // 23. DICTEE VOCALE
  // ==========================================

  function setRecordingUI(on) {
    recording = on;

    ["#micButton", "#micAction"].forEach(selector => {
      const node = $(selector);
      if (node) node.classList.toggle("recording", on);
    });
  }

  function startDictation() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast(
        "Dictée vocale indisponible ici. Ouvrez le site dans Chrome, " +
        "ou utilisez le micro du clavier du téléphone."
      );

      if (el.input) el.input.focus();
      return;
    }

    if (!window.isSecureContext) {
      toast("Le micro exige une adresse HTTPS (ou localhost).");
      return;
    }

    if (recording && recognition) {
      recognition.stop();
      return;
    }

    stopSpeaking();

    const baseText = el.input ? el.input.value.trim() : "";
    const recog = new SpeechRecognition();

    recognition = recog;

    recog.lang = SPEECH_LANG;
    recog.interimResults = true;
    recog.continuous = false;
    recog.maxAlternatives = 1;

    recog.onstart = () => {
      setRecordingUI(true);
      toast("Je vous écoute…");
    };

    recog.onresult = event => {
      let transcript = "";

      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }

      if (el.input) {
        el.input.value = [baseText, transcript.trim()]
          .filter(Boolean)
          .join(" ");

        resizeInput();
      }
    };

    recog.onerror = event => {
      const messages = {
        "not-allowed":
          "Micro refusé : autorisez-le dans les réglages du site (Chrome → Microphone).",
        "service-not-allowed":
          "Micro bloqué : autorisez-le dans les réglages du navigateur.",
        "no-speech":
          "Aucune voix détectée. Parlez plus près du micro et réessayez.",
        "audio-capture":
          "Aucun microphone détecté sur cet appareil.",
        "network":
          "La dictée vocale a besoin d'internet. Vérifiez la connexion.",
        "language-not-supported":
          "Cette langue n'est pas prise en charge pour la dictée."
      };

      if (event.error === "aborted") return;

      toast(messages[event.error] || "Microphone indisponible.");
    };

    recog.onend = () => {
      setRecordingUI(false);

      if (recognition === recog) recognition = null;
      if (el.input) el.input.focus({ preventScroll: true });
    };

    try {
      recog.start();
    } catch (_) {
      setRecordingUI(false);
      toast("Impossible de démarrer le microphone.");
    }
  }

  // ==========================================
  // 24. LECTURE VOCALE
  // ==========================================

  function plainTextForSpeech(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " Bloc de code. ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/([0-9])\uFE0F?\u20E3/g, "$1. ")
      .replace(/\u{1F51F}/gu, "10. ")
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
      .replace(/#{1,6}\s*/g, "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/^\s*[-*•]\s+/gm, "")
      .replace(/\|/g, ", ")
      .replace(/\n{2,}/g, ". ")
      .replace(/\n/g, " ")
      .trim();
  }

  function splitForSpeech(text, max = 180) {
    const sentences = text.match(/[^.!?…]+[.!?…]*/g) || [text];
    const parts = [];
    let current = "";

    const push = () => {
      if (current.trim()) parts.push(current.trim());
      current = "";
    };

    sentences.forEach(raw => {
      const sentence = raw.trim();
      if (!sentence) return;

      if (sentence.length > max) {
        push();

        sentence.split(/\s+/).forEach(word => {
          if ((current + " " + word).length > max) push();
          current += (current ? " " : "") + word;
        });

        push();
        return;
      }

      if ((current + " " + sentence).length > max) push();
      current += (current ? " " : "") + sentence;
    });

    push();
    return parts;
  }

  function getSpeechVoice() {
    const voices = window.speechSynthesis.getVoices() || [];

    return (
      voices.find(v => /^fr[-_]FR/i.test(v.lang)) ||
      voices.find(v => /^fr/i.test(v.lang)) ||
      null
    );
  }

  function setSpeakingUI(on) {
    const button = $("#voiceAction");
    if (button) button.classList.toggle("speaking", on);
  }

  function speakText(text) {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      toast("La lecture vocale n'est pas disponible dans ce navigateur.");
      return;
    }

    const cleanText = plainTextForSpeech(text);

    if (!cleanText) {
      toast("Aucun texte à lire.");
      return;
    }

    const key = cleanText.length + ":" + cleanText.slice(0, 40);

    // Deuxième appui sur la même réponse = arrêt
    if (speakingKey === key) {
      stopSpeaking();
      toast("Lecture arrêtée.");
      return;
    }

    stopSpeaking();

    const synth = window.speechSynthesis;
    const token = speechToken;
    const chunks = splitForSpeech(cleanText);
    let index = 0;

    speakingKey = key;
    setSpeakingUI(true);

    const speakNext = () => {
      if (token !== speechToken) return;

      if (index >= chunks.length) {
        speakingKey = null;
        activeUtterance = null;
        setSpeakingUI(false);
        toast("Lecture terminée.");
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[index++]);

      const prefs = window.GILARIS_SETTINGS || {};

      utterance.lang = SPEECH_LANG;
      utterance.rate = Number(prefs.rate) || 1;
      utterance.pitch = 1;

      const chosen = prefs.voiceURI
        ? (window.speechSynthesis.getVoices() || [])
            .find(v => v.voiceURI === prefs.voiceURI)
        : null;

      const voice = chosen || getSpeechVoice();

      if (voice) {
        utterance.voice = voice;
        if (chosen && chosen.lang) utterance.lang = chosen.lang;
      }

      utterance.onend = speakNext;

      utterance.onerror = event => {
        if (token !== speechToken) return;
        if (event.error === "canceled" || event.error === "interrupted") return;

        speakingKey = null;
        activeUtterance = null;
        setSpeakingUI(false);
        toast("Lecture vocale impossible (voix française non installée ?).");
      };

      // On garde une référence, sinon Chrome peut couper la lecture
      activeUtterance = utterance;
      synth.speak(utterance);
    };

    toast("Lecture vocale en cours…");

    setTimeout(() => {
      if (token === speechToken) speakNext();
    }, 80);
  }

  function stopSpeaking() {
    speechToken++;
    speakingKey = null;
    activeUtterance = null;

    setSpeakingUI(false);

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  // ==========================================
  // 25. PARTAGE DES MESSAGES
  // ==========================================

  function getPlainMessageText(message) {
    return message ? message.content : "";
  }

  async function shareMessage(message) {
    if (!message) return;

    const text = getPlainMessageText(message);

    if (navigator.share) {
      try {
        await navigator.share({
          title: "GILARIS AI",
          text
        });

      } catch (error) {
        if (error && error.name !== "AbortError") {
          console.warn("Partage impossible :", error);
          toast("Le partage n'a pas pu être ouvert.");
        }
      }

    } else {
      await copyText(text);
      toast("Partage natif indisponible : texte copié.");
    }
  }

  // ==========================================
  // 26. REACTIONS AUX RÉPONSES
  // ==========================================

  function setFeedback(message, feedback) {
    if (!message) return;

    message.feedback =
      message.feedback === feedback ? null : feedback;

    const session = getActiveSession();

    if (session) {
      session.updatedAt = now();
    }

    saveState();
    renderMessages({ scroll: false });

    if (message.feedback === "like") {
      toast("Merci pour votre avis positif ! 💙");

    } else if (message.feedback === "dislike") {
      toast("Merci pour votre retour. Nous en tiendrons compte.");

    } else {
      toast("Votre réaction a été retirée.");
    }
  }

  // ==========================================
  // 27. MENU DES TROIS POINTS
  // ==========================================

  function closeMoreMenu() {
    if (moreMenu) {
      moreMenu.remove();
      moreMenu = null;
    }
  }

  function showMoreMenu(messageId, anchor) {
    closeMoreMenu();

    const message = getMessage(messageId);
    if (!message || !anchor) return;

    const rect = anchor.getBoundingClientRect();

    const menu = document.createElement("div");

    menu.className = "gilaris-more-menu";
    menu.setAttribute("role", "menu");

    Object.assign(menu.style, {
      position: "fixed",
      zIndex: "99999",
      width: "210px",
      maxWidth: "calc(100vw - 24px)",
      padding: "7px",
      border: "1px solid rgba(34, 220, 255, .38)",
      borderRadius: "14px",
      background: "rgba(5, 13, 35, .98)",
      color: "#eaf7ff",
      boxShadow: "0 12px 40px rgba(0,0,0,.45), 0 0 20px rgba(0,220,255,.10)",
      backdropFilter: "blur(16px)",
      fontFamily: "inherit"
    });

    const menuItems = [
      { action: "copy", icon: "copy", label: "Copier la réponse" },
      { action: "select", icon: "select", label: "Sélectionner le texte" },
      { action: "speak", icon: "speak", label: "Lire à voix haute" },
      { action: "share", icon: "share", label: "Partager la réponse" }
    ];

    menuItems.forEach(item => {
      const button = document.createElement("button");

      button.type = "button";
      button.dataset.moreAction = item.action;
      button.dataset.messageId = messageId;
      button.setAttribute("role", "menuitem");

      button.innerHTML =
        svgIcon(item.icon) +
        `<span>${escapeHTML(item.label)}</span>`;

      Object.assign(button.style, {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        width: "100%",
        minHeight: "42px",
        padding: "10px",
        border: "0",
        borderRadius: "9px",
        background: "transparent",
        color: "inherit",
        textAlign: "left",
        font: "inherit",
        cursor: "pointer"
      });

      button.addEventListener("pointerenter", () => {
        button.style.background = "rgba(0,220,255,.12)";
      });

      button.addEventListener("pointerleave", () => {
        button.style.background = "transparent";
      });

      menu.append(button);
    });

    document.body.append(menu);
    moreMenu = menu;

    const menuRect = menu.getBoundingClientRect();

    const left = Math.max(
      12,
      Math.min(
        rect.right - menuRect.width,
        window.innerWidth - menuRect.width - 12
      )
    );

    let top = rect.bottom + 8;

    if (top + menuRect.height > window.innerHeight - 12) {
      top = rect.top - menuRect.height - 8;
    }

    top = Math.max(
      12,
      Math.min(top, window.innerHeight - menuRect.height - 12)
    );

    menu.style.left = left + "px";
    menu.style.top = top + "px";
  }

  // ==========================================
  // 28. SELECTION DU TEXTE
  // ==========================================

  function selectMessageText(messageId) {
    const row = [...$$("[data-message-id]", el.messages || document)]
      .find(item => item.dataset.messageId === messageId);

    const content = row
      ? $(".message-content", row)
      : null;

    if (!content) {
      toast("Texte introuvable.");
      return;
    }

    const selection = window.getSelection();
    const range = document.createRange();

    range.selectNodeContents(content);
    selection.removeAllRanges();
    selection.addRange(range);

    toast("Texte sélectionné.");
  }

  // ==========================================
  // 29. MENU CONTEXTUEL
  // ==========================================

  function showContextMenu(messageId, x, y) {
    selectedMessageId = messageId;

    const message = getMessage(messageId);

    if (!message || !el.context) return;

    if (el.contextTime) {
      el.contextTime.textContent =
        "Aujourd'hui · " + formatTime(message.createdAt);
    }

    el.context.classList.remove("hidden");

    const width = 225;
    const height = 260;

    el.context.style.left =
      Math.max(8, Math.min(x, innerWidth - width - 8)) + "px";

    el.context.style.top =
      Math.max(8, Math.min(y, innerHeight - height - 8)) + "px";
  }

  function hideContextMenu() {
    if (el.context) {
      el.context.classList.add("hidden");
    }
  }

  function contextAction(action) {
    const message = getMessage(selectedMessageId);

    if (!message) {
      hideContextMenu();
      return;
    }

    if (action === "copy") {
      copyText(message.content);

    } else if (action === "edit") {
      startEditMessage(message.id);

    } else if (action === "select") {
      selectMessageText(message.id);

    } else if (action === "share") {
      shareMessage(message);

    } else if (action === "speak") {
      speakText(message.content);

    } else if (action === "like" || action === "dislike") {
      setFeedback(message, action);
    }

    hideContextMenu();
  }

  // ==========================================
  // 30. IMAGE VIEWER — OUVERTURE
  // ==========================================

  function openImageViewer(src, name = "gilaris-image") {
    if (!el.imageViewer || !el.viewerImage || !src) {
      toast("Image viewer indisponible : vérifiez index.html.");
      return;
    }

    viewerPreviousFocus = document.activeElement;
    viewerOriginalSrc = src;

    el.viewerImage.src = src;
    el.viewerImage.alt = name || "Image agrandie";

    if (el.viewerTitle) {
      el.viewerTitle.textContent = name || "Image";
    }

    el.imageViewer.classList.remove("hidden");
    el.imageViewer.setAttribute("aria-hidden", "false");

    document.body.classList.add("image-viewer-open");

    if (el.viewerClose) {
      el.viewerClose.focus();
    }
  }

  // ==========================================
  // 31. IMAGE VIEWER — FERMETURE
  // ==========================================

  function closeImageViewer() {
    if (!el.imageViewer) return;

    el.imageViewer.classList.add("hidden");
    el.imageViewer.setAttribute("aria-hidden", "true");

    document.body.classList.remove("image-viewer-open");

    if (el.viewerImage) {
      el.viewerImage.removeAttribute("src");
    }

    viewerOriginalSrc = null;

    if (
      viewerPreviousFocus &&
      typeof viewerPreviousFocus.focus === "function"
    ) {
      viewerPreviousFocus.focus({ preventScroll: true });
    }

    viewerPreviousFocus = null;
  }

  // ==========================================
  // 32. IMAGE VIEWER — NOM DU FICHIER
  // ==========================================

  function getViewerFilename(mimeType = "") {
    const type = mimeType.toLowerCase();

    if (type.includes("jpeg") || type.includes("jpg")) {
      return "gilaris-image.jpg";
    }

    if (type.includes("webp")) {
      return "gilaris-image.webp";
    }

    if (type.includes("gif")) {
      return "gilaris-image.gif";
    }

    if (type.includes("png")) {
      return "gilaris-image.png";
    }

    return "gilaris-image.jpg";
  }

  // ==========================================
  // 33. IMAGE VIEWER — RECUPERATION DU FICHIER
  // ==========================================

  async function getViewerFile() {
    const src =
      viewerOriginalSrc ||
      (el.viewerImage && el.viewerImage.src);

    if (!src) {
      throw new Error("Aucune image à enregistrer.");
    }

    const response = await fetch(src);

    if (!response.ok) {
      throw new Error("Impossible de lire l'image source.");
    }

    const blob = await response.blob();

    const type = blob.type || "image/jpeg";
    const filename = getViewerFilename(type);

    return new File([blob], filename, { type });
  }

  // ==========================================
  // 34. IMAGE VIEWER — CONVERSION DATA URL
  // ==========================================

  function viewerFileToDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (typeof reader.result !== "string") {
          reject(new Error("Conversion de l'image impossible."));
          return;
        }

        resolve(reader.result);
      };

      reader.onerror = () => {
        reject(new Error("Lecture de l'image impossible."));
      };

      reader.readAsDataURL(file);
    });
  }

  // ==========================================
  // 35. IMAGE VIEWER — ENREGISTREMENT
  // ==========================================

  async function downloadViewerImage() {
    if (!el.viewerImage || !el.viewerImage.src) {
      toast("Aucune image à enregistrer.");
      return;
    }

    const button = el.viewerDownload;

    if (button) {
      button.disabled = true;
    }

    try {
      const file = await getViewerFile();

      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: "GILARIS AI — NEXUS V2.0",
            files: [file]
          });

          toast(
            "Partage ouvert : choisissez une application pour enregistrer l'image."
          );

          return;

        } catch (shareError) {
          if (shareError && shareError.name === "AbortError") {
            return;
          }

          console.warn(
            "Partage natif indisponible :",
            shareError
          );
        }
      }

      const dataURL = await viewerFileToDataURL(file);

      el.viewerImage.src = dataURL;
      el.viewerImage.alt = file.name;

      if (el.viewerTitle) {
        el.viewerTitle.textContent = file.name;
      }

      toast(
        "Sary vonona : tsindrio ela ilay sary ary fidio Enregistrer l'image raha miseho."
      );

    } catch (error) {
      console.error("Enregistrement de l'image :", error);

      toast(
        "Tsy voavaky ilay sary. Jereo raha mbola misy ilay sary nampidirina."
      );

    } finally {
      if (button) {
        button.disabled = false;
      }
    }
  }

  // ==========================================
  // 36. IMAGE VIEWER — PARTAGE
  // ==========================================

  async function shareViewerImage() {
    if (!el.viewerImage || !el.viewerImage.src) {
      toast("Aucune image à partager.");
      return;
    }

    try {
      const file = await getViewerFile();

      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: "GILARIS AI — NEXUS V2.0",
          files: [file]
        });

        return;
      }

      const dataURL = await viewerFileToDataURL(file);

      el.viewerImage.src = dataURL;

      toast(
        "Partage de fichier indisponible : tsindrio ela ny sary mba hitahirizana azy."
      );

    } catch (error) {
      if (error && error.name === "AbortError") {
        return;
      }

      console.error("Partage de l'image :", error);

      toast("Tsy afaka mizara ilay sary amin'izao fotoana izao.");
    }
  }

  // ==========================================
  // 37. IMAGE VIEWER — BOUTONS
  // ==========================================

  if (el.viewerClose) {
    el.viewerClose.addEventListener(
      "click",
      closeImageViewer
    );
  }

  if (el.viewerDownload) {
    el.viewerDownload.addEventListener(
      "click",
      downloadViewerImage
    );
  }

  if (el.viewerShare) {
    el.viewerShare.addEventListener(
      "click",
      shareViewerImage
    );
  }

  if (el.imageViewer) {
    el.imageViewer.addEventListener("click", event => {
      if (event.target === el.imageViewer) {
        closeImageViewer();
      }
    });
  }

  if (el.viewerImage) {
    el.viewerImage.addEventListener("click", event => {
      event.stopPropagation();
    });
  }

  // ==========================================
  // 38. ROBOT IMAGE — GESTION DU VRAI FICHIER
  // Image attendue : assets/gilaris-robot.webp
  // ==========================================

  function initializeHeroRobot() {
    const robot = el.heroRobotImage;

    if (!robot) {
      console.warn("Image robot absente de index.html.");
      return;
    }

    const orb = robot.closest(".hero-orb");

    if (!orb) {
      console.warn("Conteneur .hero-orb introuvable.");
      return;
    }

    // Aza afenina ny logo fallback raha mbola tsy tafiditra ny sary.
    robot.addEventListener("load", () => {
      if (robot.naturalWidth > 0) {
        orb.classList.add("has-robot");
        robot.classList.remove("hidden");
        console.info("GILARIS AI : image robot chargée.");
      }
    });

    // Raha misy erreur, ny logo G no mijanona.
    robot.addEventListener("error", () => {
      orb.classList.remove("has-robot");
      robot.classList.add("hidden");

      console.warn(
        "GILARIS AI : image robot introuvable. Vérifiez assets/gilaris-robot.webp."
      );
    });

    // Raha efa ao amin'ny cache ilay sary.
    if (robot.complete) {
      if (robot.naturalWidth > 0) {
        orb.classList.add("has-robot");
        robot.classList.remove("hidden");
      } else {
        orb.classList.remove("has-robot");
        robot.classList.add("hidden");
      }
    }
  }

  // ==========================================
  // 39. OUTIL DE LIAISON DES BOUTONS
  // ==========================================

  function bindClick(selector, handler) {
    const node = $(selector);

    if (node) {
      node.addEventListener("click", handler);
    } else {
      console.warn("Élément HTML absent :", selector);
    }
  }

    // ==========================================
  // 40. NAVIGATION ET COMMANDES PRINCIPALES
  // ==========================================

  bindClick("#openSidebar", openSidebar);
  bindClick("#closeSidebar", closeSidebar);

  if (el.overlay) {
    el.overlay.addEventListener("click", closeSidebar);
  }

  bindClick("#newChat", createNewChat);
  bindClick("#brandHome", () => showView("chat"));
  bindClick("#clearHistory", clearHistory);

  if (el.theme) {
    el.theme.addEventListener("click", toggleTheme);
  }

  if (el.themeLabel) {
    el.themeLabel.addEventListener("click", toggleTheme);
  }

  $$(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
      showView(button.dataset.view);
      closeSidebar();
    });
  });

  // ==========================================
  // 41. SUGGESTIONS ET CARTES AI LAB
  // ==========================================

  $$("[data-prompt]").forEach(button => {
    button.addEventListener("click", () => {
      const prompt = button.dataset.prompt || "";

      showView("chat");
      sendMessage(prompt);
      closeSidebar();
    });
  });

  // ==========================================
  // 41B. CLAVIER MOBILE : LA BARRE D'ÉCRITURE RESTE VISIBLE
  // ==========================================

  (function setupKeyboardAwareComposer() {
    const area = document.getElementById("composerArea");
    const vv = window.visualViewport;

    const isTouch = !!(
      window.matchMedia && window.matchMedia("(pointer: coarse)").matches
    );

    let focused = false;

    function update() {
      let kb = 0;

      // Haavon'ny clavier raha tsy mihena ho azy ny layout
      if (vv) {
        kb = Math.max(
          0,
          Math.round(window.innerHeight - vv.height - vv.offsetTop)
        );
      }

      const open = (focused && isTouch) || kb > 120;

      document.body.classList.toggle("keyboard-open", open);

      document.documentElement.style.setProperty(
        "--kb",
        (kb > 120 ? kb : 0) + "px"
      );
    }

    function reveal() {
      scrollToBottom();

      if (area) {
        area.scrollIntoView({ block: "nearest" });
      }
    }

    if (el.input) {
      el.input.addEventListener("focus", () => {
        focused = true;
        update();

        // Miandry ny animation an'ny clavier
        setTimeout(reveal, 120);
        setTimeout(reveal, 350);
        setTimeout(reveal, 700);
      });

      el.input.addEventListener("blur", () => {
        focused = false;
        setTimeout(update, 80);
      });
    }

    if (vv) {
      vv.addEventListener("resize", () => {
        update();
        if (focused) reveal();
      });

      vv.addEventListener("scroll", update);
    }
  })();

  // ==========================================
  // 42. FORMULAIRE DE CHAT
  // ==========================================

  if (el.form) {
    el.form.addEventListener("submit", event => {
      event.preventDefault();

      sendMessage(
        el.input ? el.input.value : "",
        pendingImage ? pendingImage.data : null
      );

      // Mobile : mikatona ny clavier rehefa alefa ny hafatra
      if (
        el.input &&
        window.matchMedia &&
        window.matchMedia("(pointer: coarse)").matches
      ) {
        el.input.blur();
      }
    });
  }

  if (el.input) {
    el.input.addEventListener("input", resizeInput);

    el.input.addEventListener("keydown", event => {
      if (
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.isComposing &&
        !(window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
      ) {
        event.preventDefault();

        if (
          el.form &&
          typeof el.form.requestSubmit === "function"
        ) {
          el.form.requestSubmit();

        } else {
          sendMessage(
            el.input.value,
            pendingImage ? pendingImage.data : null
          );
        }
      }
    });
  }

  bindClick("#stopButton", () => stopGeneration(true));
  bindClick("#stopAction", () => stopGeneration(true));

  // ==========================================
  // 43. UPLOAD IMAGE ET VISION IA
  // ==========================================

  bindClick("#attachButton", () => {
    if (el.file) el.file.click();
  });

  bindClick("#uploadZone", () => {
    if (el.file) el.file.click();
  });

  bindClick("#imageAction", () => showView("vision"));

  if (el.file) {
    el.file.addEventListener("change", () => {
      handleImageFile(el.file.files[0]);
    });
  }

  bindClick("#clearAttachment", clearAttachmentPreview);
  bindClick("#removeImage", clearAttachmentPreview);

  bindClick("#analyzeImage", () => {
    if (!pendingImage) {
      toast("Choisissez d'abord une image.");

      if (el.file) {
        el.file.click();
      }

      return;
    }

    const prompt =
      el.visionPrompt && el.visionPrompt.value.trim()
        ? el.visionPrompt.value.trim()
        : "Analyse cette image.";

    const imageData = pendingImage.data;

    if (el.visionPrompt) {
      el.visionPrompt.value = "";
    }

    showView("chat");
    sendMessage(prompt, imageData);
  });

  // ==========================================
  // 44. COMMANDES VOCALES
  // ==========================================

  bindClick("#micButton", startDictation);
  bindClick("#micAction", startDictation);

  bindClick("#voiceTest", () => {
    speakText(
      "Bonjour ! Je suis GILARIS AI. Le test vocal fonctionne " +
      "si votre navigateur prend en charge la synthèse vocale."
    );
  });

  bindClick("#voiceAction", () => {
    if (
      speakingKey ||
      ("speechSynthesis" in window && window.speechSynthesis.speaking)
    ) {
      stopSpeaking();
      toast("Lecture arrêtée.");
      return;
    }

    const session = getActiveSession();

    const last = session &&
      [...session.messages].reverse().find(
        m => m.role === "assistant" && !m.isError
      );

    if (last) {
      speakText(last.content);
    } else {
      toast("Aucune réponse à lire pour le moment.");
    }
  });

  // ==========================================
  // 45. ACTIONS RAPIDES
  // ==========================================

  bindClick("#editAction", () => {
    if (el.input) {
      el.input.focus();
    }

    toast("Écrivez ou modifiez votre message dans la zone de saisie.");
  });

  bindClick("#shuffleAction", () => {
    const prompts = [
      "Explique-moi les bases du HTML avec un exercice.",
      "Propose-moi un mini-projet CSS moderne.",
      "Montre-moi un exemple JavaScript interactif.",
      "Aide-moi à organiser un projet de programmation.",
      "Explique-moi une notion informatique simplement."
    ];

    const prompt = prompts[Math.floor(Math.random() * prompts.length)];

    if (el.input) {
      el.input.value = prompt;
      resizeInput();
    }

    showView("chat");

    if (el.input) {
      el.input.focus();
    }
  });

  // ==========================================
  // 46. EVENEMENTS DELEGUES
  // Un seul gestionnaire pour les actions contextuelles.
  // ==========================================

  document.addEventListener("click", async event => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    // Ouverture d'une image dans le viewer
    const image = target.closest(".chat-image-clickable");

    if (image) {
      openImageViewer(
        image.currentSrc || image.src,
        image.dataset.imageName || "Image jointe"
      );

      return;
    }

    // Actions sur les messages de l'utilisateur (copier / modifier)
    if (handleUserMessageClick(target)) return;

    // Copie d'un bloc de code
    const codeButton = target.closest("[data-copy-code]");

    if (codeButton) {
      const codeId = codeButton.dataset.copyCode;

      const code = codeId
        ? document.getElementById(codeId)
        : null;

      if (code) {
        await copyText(code.textContent);
      }

      return;
    }

    // Menu des trois points
    const moreItem = target.closest("[data-more-action]");

    if (moreItem) {
      const message = getMessage(moreItem.dataset.messageId);
      const action = moreItem.dataset.moreAction;

      closeMoreMenu();

      if (!message) return;

      if (action === "copy") {
        await copyText(message.content);
      }

      if (action === "select") {
        selectMessageText(message.id);
      }

      if (action === "speak") {
        speakText(message.content);
      }

      if (action === "share") {
        await shareMessage(message);
      }

      return;
    }

    // Six actions des messages
    const actionButton = target.closest("[data-message-action]");

    if (actionButton) {
      const message = getMessage(actionButton.dataset.messageId);

      if (!message) return;

      const action = actionButton.dataset.messageAction;

      if (action === "copy") {
        await copyText(message.content);

      } else if (action === "like" || action === "dislike") {
        setFeedback(message, action);

      } else if (action === "speak") {
        speakText(message.content);

      } else if (action === "share") {
        await shareMessage(message);

      } else if (action === "more") {
        showMoreMenu(message.id, actionButton);
      }

      return;
    }

    // Actions du menu contextuel
    const contextButton = target.closest("#contextMenu [data-action]");

    if (contextButton) {
      contextAction(contextButton.dataset.action);
      return;
    }

    if (!target.closest(".gilaris-more-menu")) {
      closeMoreMenu();
    }

    if (!target.closest("#contextMenu")) {
      hideContextMenu();
    }
  });

  // ==========================================
  // 47. MENU CONTEXTUEL — CLIC DROIT
  // ==========================================

  if (el.messages) {
    el.messages.addEventListener("contextmenu", event => {
      const row = event.target.closest("[data-message-id]");

      if (!row) return;

      event.preventDefault();

      showContextMenu(
        row.dataset.messageId,
        event.clientX,
        event.clientY
      );
    });

    // Appui long sur mobile
    el.messages.addEventListener("pointerdown", event => {
      const row = event.target.closest("[data-message-id]");

      if (!row || event.pointerType === "mouse") return;

      touchStart = {
        x: event.clientX,
        y: event.clientY
      };

      clearTimeout(longPressTimer);

      longPressTimer = setTimeout(() => {
        if ("vibrate" in navigator) {
          navigator.vibrate(20);
        }

        showContextMenu(
          row.dataset.messageId,
          event.clientX,
          event.clientY
        );
      }, 550);
    });

    el.messages.addEventListener("pointermove", event => {
      if (!touchStart) return;

      if (
        Math.abs(event.clientX - touchStart.x) > 12 ||
        Math.abs(event.clientY - touchStart.y) > 12
      ) {
        clearTimeout(longPressTimer);
      }
    });

    ["pointerup", "pointercancel", "pointerleave"].forEach(type => {
      el.messages.addEventListener(type, () => {
        clearTimeout(longPressTimer);
        touchStart = null;
      });
    });
  }

  // ==========================================
  // 48. CLAVIER ET ACCESSIBILITE
  // ==========================================

  document.addEventListener("keydown", event => {
    if (
      event.key === "Enter" ||
      event.key === " "
    ) {
      const target = event.target;

      if (
        target instanceof Element &&
        target.matches(".chat-image-clickable")
      ) {
        event.preventDefault();

        openImageViewer(
          target.currentSrc || target.src,
          target.dataset.imageName || "Image jointe"
        );

        return;
      }
    }

    if (event.key === "Escape") {
      if (
        el.imageViewer &&
        !el.imageViewer.classList.contains("hidden")
      ) {
        closeImageViewer();
        return;
      }

      hideContextMenu();
      closeMoreMenu();
      closeSidebar();
    }
  });

  // ==========================================
  // 49. FERMETURE DES MENUS AU DEPLACEMENT
  // ==========================================

  window.addEventListener("resize", closeMoreMenu);
  window.addEventListener("scroll", closeMoreMenu, true);

  // ==========================================
  // 50. INITIALISATION DE L'APPLICATION
  // ==========================================

  function initialize() {
    loadState();

    let current = getActiveSession();

    if (current && current.messages.length) {
      const fresh = makeSession();

      sessions.unshift(fresh);
      sessions = sessions.slice(0, MAX_SESSIONS);
      activeId = fresh.id;

      saveState();
    }

    renderHistory();
    renderMessages();
    resizeInput();
    updateSendState();

    try {
      setTheme(localStorage.getItem(THEME_KEY) === "light");
    } catch (_) {
      setTheme(false);
    }

    // Chargement de la véritable image robot
    initializeHeroRobot();

    // Le backend est conservé : son état réel sera confirmé
    // lors de la première requête envoyée par l'utilisateur.
    if (el.connection) {
      el.connection.textContent = "Backend à vérifier";
    }
  }

  // ==========================================
  // 51. LANCEMENT
  // ==========================================

  initialize();

})();
