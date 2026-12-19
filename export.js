/* GILARIS AI — Export conversation (.md / .json) + téléchargement du code */
(function () {
  "use strict";

  var messages = document.getElementById("messages");

  function api() {
    return window.GILARIS_API || null;
  }

  function say(text) {
    var a = api();
    if (a && a.toast) a.toast(text);
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function stamp() {
    var d = new Date();

    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
      "-" + pad(d.getHours()) + pad(d.getMinutes());
  }

  function slug(s) {
    return String(s || "conversation")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "conversation";
  }

  // Mamoaka fichier ao amin'ny téléphone (Downloads)
  function download(name, text, mime) {
    var blob = new Blob([text], {
      type: (mime || "text/plain") + ";charset=utf-8"
    });

    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");

    link.href = url;
    link.download = name;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function toMarkdown(session) {
    var lines = [
      "# " + (session.title || "Conversation"),
      "",
      "_GILARIS AI · exporté le " + new Date().toLocaleString() + "_",
      ""
    ];

    (session.messages || []).forEach(function (m) {
      var who = m.role === "user" ? "Vous" : "GILARIS AI";

      lines.push("## " + who, "", String(m.content || ""), "");
    });

    return lines.join("\n");
  }

  window.GILARIS_EXPORT = {
    // Ny conversation ankehitriny (.md)
    markdown: function () {
      var a = api();
      var s = a && a.getActiveSession ? a.getActiveSession() : null;

      if (!s || !s.messages || !s.messages.length) {
        say("Aucune conversation à exporter.");
        return;
      }

      download(
        "gilaris-" + slug(s.title) + "-" + stamp() + ".md",
        toMarkdown(s),
        "text/markdown"
      );

      say("Conversation exportée.");
    },

    // Ny historique rehetra (.json), tsy misy ny sary
    json: function () {
      var a = api();
      var all = a && a.getSessions ? a.getSessions() : [];

      var keep = all
        .filter(function (s) { return s.messages && s.messages.length; })
        .map(function (s) {
          return {
            id: s.id,
            title: s.title,
            updatedAt: s.updatedAt,
            messages: s.messages.map(function (m) {
              return {
                role: m.role,
                content: m.content,
                createdAt: m.createdAt
              };
            })
          };
        });

      if (!keep.length) {
        say("Aucun historique à exporter.");
        return;
      }

      download(
        "gilaris-historique-" + stamp() + ".json",
        JSON.stringify({
          app: "GILARIS AI",
          exportedAt: new Date().toISOString(),
          conversations: keep
        }, null, 2),
        "application/json"
      );

      say("Historique exporté.");
    }
  };

  // ---------- Bouton « Télécharger » ao amin'ny bloc code ----------
  if (!messages) return;

  var css = [
    ".code-tools{margin-left:auto;display:flex;align-items:center;gap:4px}",
    ".dl-btn{display:grid;place-items:center;width:32px;height:32px;padding:0;",
    "border:0;border-radius:8px;background:none;color:#a8a69d;cursor:pointer}",
    ".dl-btn:hover{background:rgba(255,255,255,.09);color:#4fd8ff}",
    ".dl-btn svg{width:18px;height:18px}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var DOWN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>';

  var FILES = {
    html: "index.html",
    css: "style.css",
    js: "script.js",
    javascript: "script.js",
    ts: "index.ts",
    typescript: "index.ts",
    json: "data.json",
    python: "main.py",
    py: "main.py",
    php: "index.php",
    sql: "query.sql",
    bash: "script.sh",
    sh: "script.sh",
    java: "Main.java",
    c: "main.c",
    cpp: "main.cpp",
    xml: "data.xml",
    md: "notes.md",
    markdown: "notes.md"
  };

  function label(block) {
    var span = block.querySelector(".code-header > span");
    return span ? span.textContent.trim().toLowerCase() : "";
  }

  function codeOf(block) {
    var code = block.querySelector(".code-scroll code") ||
      block.querySelector("pre");

    return code ? code.textContent : "";
  }

  function fileName(block) {
    var l = label(block);

    if (FILES[l]) return FILES[l];
    if (/^[a-z0-9+#-]{1,8}$/.test(l)) return "code." + l;

    return "code.txt";
  }

  function decorate() {
    messages.querySelectorAll(".code-block").forEach(function (block) {
      if (block.dataset.dlReady) return;
      if (block.closest(".is-streaming")) return;

      block.dataset.dlReady = "1";

      var header = block.querySelector(".code-header");
      if (!header) return;

      var copyBtn = header.querySelector(".copy-code-btn");
      var tools = header.querySelector(".code-tools");

      if (!tools) {
        tools = document.createElement("div");
        tools.className = "code-tools";
        header.appendChild(tools);
      }

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dl-btn";
      btn.title = "Télécharger";
      btn.setAttribute("aria-label", "Télécharger le code");
      btn.innerHTML = DOWN;

      tools.appendChild(btn);

      // Ny copier no tokony ho farany
      if (copyBtn) tools.appendChild(copyBtn);
    });
  }

  messages.addEventListener("click", function (event) {
    var btn = event.target.closest(".dl-btn");
    if (!btn) return;

    var block = btn.closest(".code-block");
    if (!block) return;

    var name = fileName(block);

    download(name, codeOf(block), "text/plain");
    say("Code téléchargé : " + name);
  });

  var timer = null;

  new MutationObserver(function () {
    clearTimeout(timer);
    timer = setTimeout(decorate, 120);
  }).observe(messages, { childList: true, subtree: true });

  decorate();
})();