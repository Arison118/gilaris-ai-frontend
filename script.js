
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

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        sessions: sessions.slice(0, MAX_SESSIONS),
        activeId
      }));
    } catch (error) {
      console.warn("Historique non enregistré :", error);
      toast("Stockage plein : certaines conversations ne sont pas enregistrées.");
    }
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
            Array.isArray(s.messages)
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

    if (!sessions.length) {
      const empty = document.createElement("p");
      empty.className = "empty-history";
      empty.textContent = "Vos conversations apparaîtront ici.";
      el.history.append(empty);
      return;
    }

    const sorted = [...sessions].sort((a, b) =>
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
    saveState();
    renderHistory();
    renderMessages();
    showView("chat");
    closeSidebar();
  }

  function createNewChat() {
    stopGeneration(false);
    stopSpeaking();

    const session = makeSession();

    sessions.unshift(session);
    sessions = sessions.slice(0, MAX_SESSIONS);
    activeId = session.id;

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

  function renderInline(text) {
    let safe = escapeHTML(text);

    safe = safe.replace(
      /`([^`\n]+)`/g,
      '<code class="token-inline-code">$1</code>'
    );

    safe = safe.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");

    return safe;
  }

  // ==========================================
  // 10. COLORATION SYNTAXIQUE
  // ==========================================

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
            /^<\/?([A-Za-z][\w:-]*)|([\w:-]+)(?=\s*=)|("[^"]*"|'[^']*')|(\s+)|([=/>])/g,
            (match, tag, attr, value, space, punctuation) => {
              if (tag) return token("token-tag", match);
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

  function renderContent(text) {
    const blocks = [];

    const source = String(text || "").replace(
      /```([\w+#.-]*)\n?([\s\S]*?)```/g,
      (_, language, code) => {
        blocks.push({
          language: language || "code",
          code: code.replace(/\n$/, "")
        });

        return `\n%%CODEBLOCK${blocks.length - 1}%%\n`;
      }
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

      return piece.split(/\n{2,}/).filter(Boolean).map(paragraph => {
        const lines = paragraph
          .split("\n")
          .map(line => renderInline(line));

        return `<p>${lines.join("<br>")}</p>`;
      }).join("");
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
  // 13. AFFICHAGE DES MESSAGES
  // ==========================================

  function renderMessages() {
    if (!el.messages || !el.welcome) return;

    const session = getActiveSession();
    el.messages.replaceChildren();

    const messages = session ? session.messages : [];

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
      body.innerHTML = renderContent(message.content);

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

      row.append(avatar, body);
      el.messages.append(row);
    });

    scrollToBottom();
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

  async function requestGilarisAI(prompt, imageData = null, history = []) {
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
          message: String(prompt || "").trim(),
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

      return data.reply.trim();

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
  // 15. REPONSES DE DEMONSTRATION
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

    if (el.send) {
      el.send.disabled = show;
    }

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

  async function sendMessage(rawText, imageData = null) {
    const content = String(rawText || "").trim();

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
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
      )
      .slice(-12)
      .map(message => ({
        role: message.role,
        content: message.content
      }));

    addMessage(
      "user",
      prompt,
      imageData ? { imageData } : {}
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
      const reply = await requestGilarisAI(
        prompt,
        imageData,
        history
      );

      if (token !== generationToken) return;

      addMessage("assistant", reply);

    } catch (error) {
      if (token !== generationToken) return;

      console.error("GILARIS AI :", error);

      addMessage(
        "assistant",
        "⚠️ **La réponse de l'IA n'a pas pu être obtenue.**\n\n" +
        error.message +
        "\n\nVérifiez le backend et la connexion au service IA."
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

  function resizeInput() {
    if (!el.input) return;

    el.input.style.height = "auto";

    el.input.style.height =
      Math.min(el.input.scrollHeight, 170) + "px";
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
  }

  function handleImageFile(file) {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast("Format refusé. Choisissez JPG, PNG ou WebP.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      toast("Image trop volumineuse : maximum 10 Mo.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      pendingImage = {
        name: file.name,
        data: String(reader.result)
      };

      if (el.thumb) {
        el.thumb.src = pendingImage.data;
      }

      if (el.attachmentName) {
        el.attachmentName.textContent = file.name;
      }

      if (el.attach) {
        el.attach.classList.remove("hidden");
      }

      if (el.visionImage) {
        el.visionImage.src = pendingImage.data;
      }

      if (el.visionPreview) {
        el.visionPreview.classList.remove("hidden");
      }

      toast("Image prête à être envoyée.");
    };

    reader.onerror = () => {
      toast("Impossible de lire cette image.");
    };

    reader.readAsDataURL(file);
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

  function startDictation() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast(
        "La dictée vocale n'est pas disponible. Essayez Chrome " +
        "ou utilisez le clavier vocal du téléphone."
      );
      return;
    }

    if (recording && recognition) {
      recognition.stop();
      return;
    }

    recognition = new SpeechRecognition();

    recognition.lang = "fr-FR";
    recognition.interimResults = true;
    recognition.continuous = false;

    const previousText = el.input ? el.input.value.trim() : "";

    recognition.onstart = () => {
      recording = true;

      const micButton = $("#micButton");
      const micAction = $("#micAction");

      if (micButton) micButton.classList.add("recording");
      if (micAction) micAction.classList.add("recording");

      toast("Je vous écoute…");
    };

    recognition.onresult = event => {
      let transcript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }

      if (el.input) {
        el.input.value =
          (previousText ? previousText + " " : "") + transcript;

        resizeInput();
      }
    };

    recognition.onerror = () => {
      toast("Microphone indisponible ou autorisation refusée.");
    };

    recognition.onend = () => {
      recording = false;

      const micButton = $("#micButton");
      const micAction = $("#micAction");

      if (micButton) micButton.classList.remove("recording");
      if (micAction) micAction.classList.remove("recording");
    };

    try {
      recognition.start();
    } catch (_) {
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
      .replace(/#{1,6}\s*/g, "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/^\s*[-*]\s+/gm, "")
      .replace(/\n{2,}/g, ". ")
      .trim();
  }

  function speakText(text) {
    if (!("speechSynthesis" in window)) {
      toast("La lecture vocale n'est pas disponible dans ce navigateur.");
      return;
    }

    stopSpeaking();

    const cleanText = plainTextForSpeech(text);

    if (!cleanText) {
      toast("Aucun texte à lire.");
      return;
    }

    const token = speechToken;

    const utterance = new SpeechSynthesisUtterance(cleanText);

    utterance.lang = "fr-FR";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => {
      if (token === speechToken) {
        toast("Lecture vocale en cours…");
      }
    };

    utterance.onend = () => {
      if (token === speechToken) {
        toast("Lecture terminée.");
      }
    };

    utterance.onerror = event => {
      if (token === speechToken && event.error !== "canceled") {
        toast("La lecture vocale a rencontré un problème.");
      }
    };

    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    speechToken++;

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
  // 26. REACTIONS AUX REPONSES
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
    renderMessages();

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
      if (message.role !== "user") {
        toast("Vous pouvez modifier uniquement vos messages.");

      } else {
        if (el.input) {
          el.input.value = message.content;
          resizeInput();
          el.input.focus();
        }

        const session = getActiveSession();

        if (session) {
          session.messages = session.messages.filter(
            item => item.id !== message.id
          );

          session.updatedAt = now();
        }

        saveState();
        renderMessages();

        toast("Message prêt à être modifié. Envoyez-le à nouveau.");
      }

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
  // 42. FORMULAIRE DE CHAT
  // ==========================================

  if (el.form) {
    el.form.addEventListener("submit", event => {
      event.preventDefault();

      sendMessage(
        el.input ? el.input.value : "",
        pendingImage ? pendingImage.data : null
      );
    });
  }

  if (el.input) {
    el.input.addEventListener("input", resizeInput);

    el.input.addEventListener("keydown", event => {
      if (
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.isComposing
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
    const session = getActiveSession();

    const last = session &&
      [...session.messages].reverse().find(m => m.role === "assistant");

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
