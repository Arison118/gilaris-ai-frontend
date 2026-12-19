/* GILARIS AI — bouton « Aperçu » ho an'ny code HTML */
(function () {
  "use strict";

  var messages = document.getElementById("messages");
  if (!messages) return;

  var css = [
    ".code-tools{margin-left:auto;display:flex;align-items:center;gap:4px}",
    ".preview-btn{display:inline-flex;align-items:center;gap:6px;",
    "padding:4px 10px 4px 4px;border:0;background:none;color:#5eead4;",
    "font-size:13px;font-weight:500;cursor:pointer}",
    ".preview-btn .po{display:grid;place-items:center;width:26px;height:26px;",
    "border-radius:50%;",
    "background:radial-gradient(circle at 30% 24%,rgba(255,255,255,.3),transparent 36%),",
    "radial-gradient(circle at 50% 62%,rgba(94,234,212,.3),rgba(4,10,30,.9) 74%);",
    "box-shadow:0 0 12px rgba(94,234,212,.45)}",
    ".preview-btn svg{width:14px;height:14px}",
    "body.preview-open{overflow:hidden}",
    ".gpreview{position:fixed;inset:0;z-index:100000;display:flex;",
    "flex-direction:column;background:#050a18}",
    ".gpreview-bar{display:flex;align-items:center;justify-content:space-between;",
    "padding:calc(8px + env(safe-area-inset-top)) 14px 8px;",
    "border-bottom:1px solid rgba(0,240,255,.25);color:#e6f7ff;",
    "background:rgba(4,10,32,.96)}",
    ".gpreview-bar strong{font-size:15px;letter-spacing:.06em}",
    ".gpreview-actions{display:flex;gap:10px}",
    ".gpreview-btn{display:grid;place-items:center;width:40px;height:40px;",
    "padding:0;border:0;border-radius:50%;color:#4fd8ff;cursor:pointer;",
    "background:radial-gradient(circle at 30% 24%,rgba(255,255,255,.3),transparent 36%),",
    "radial-gradient(circle at 50% 62%,rgba(0,240,255,.26),rgba(4,10,30,.9) 74%);",
    "box-shadow:0 0 14px rgba(0,240,255,.35)}",
    ".gpreview-btn svg{width:19px;height:19px}",
    ".gpreview-frame{flex:1;width:100%;border:0;background:#fff}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  function icon(path) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + path + "</svg>";
  }

  var PLAY = icon('<path d="M7 5v14l12-7z"/>');
  var CLOSE = icon('<path d="m6 6 12 12M18 6 6 18"/>');
  var REFRESH = icon(
    '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8"/><path d="M20 4v4h-4"/>' +
    '<path d="M20 12a8 8 0 0 1-13.7 5.6L4 16"/><path d="M4 20v-4h4"/>'
  );

  function label(block) {
    var span = block.querySelector(".code-header > span");
    return span ? span.textContent.trim().toLowerCase() : "";
  }

  function codeOf(block) {
    var code = block.querySelector(".code-scroll code") ||
      block.querySelector("pre");

    return code ? code.textContent : "";
  }

  // Manampy ny bouton « Aperçu » amin'ny bloc HTML rehetra
  function decorate() {
    messages.querySelectorAll(".code-block").forEach(function (block) {
      if (block.dataset.previewReady) return;
      if (block.closest(".is-streaming")) return;

      block.dataset.previewReady = "1";

      if (label(block) !== "html") return;

      var header = block.querySelector(".code-header");
      if (!header) return;

      var copyBtn = header.querySelector(".copy-code-btn");

      var tools = document.createElement("div");
      tools.className = "code-tools";

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preview-btn";
      btn.setAttribute("aria-label", "Aperçu du code");
      btn.innerHTML = '<span class="po">' + PLAY + "</span><span>Aperçu</span>";

      tools.appendChild(btn);
      if (copyBtn) tools.appendChild(copyBtn);
      header.appendChild(tools);
    });
  }

  // Manambatra ny HTML + ny bloc CSS sy JS ao amin'ny hafatra iray ihany
  function buildDocument(block) {
    var scope = block.closest(".message-content") || messages;
    var cssParts = [];
    var jsParts = [];

    scope.querySelectorAll(".code-block").forEach(function (other) {
      var l = label(other);

      if (l === "css") cssParts.push(codeOf(other));
      else if (l === "js" || l === "javascript") jsParts.push(codeOf(other));
    });

    var parsed = new DOMParser().parseFromString(codeOf(block), "text/html");

    // Fafana ny rohy mankany amin'ny fichier eo an-toerana (style.css, script.js)
    parsed.querySelectorAll("link[href], script[src]").forEach(function (node) {
      var url = node.getAttribute("href") || node.getAttribute("src") || "";

      if (!/^(https?:)?\/\//i.test(url) && !/^data:/i.test(url)) {
        node.remove();
      }
    });

    if (!parsed.head.querySelector("meta[name=viewport]")) {
      var meta = parsed.createElement("meta");
      meta.name = "viewport";
      meta.content = "width=device-width, initial-scale=1";
      parsed.head.insertBefore(meta, parsed.head.firstChild);
    }

    if (cssParts.length) {
      var styleEl = parsed.createElement("style");
      styleEl.textContent = cssParts.join("\n");
      parsed.head.appendChild(styleEl);
    }

    if (jsParts.length) {
      var scriptEl = parsed.createElement("script");
      scriptEl.textContent = jsParts.join("\n").replace(/<\/script/gi, "<\\/script");
      parsed.body.appendChild(scriptEl);
    }

    return "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
  }

  var overlay = null;

  function closePreview() {
    if (!overlay) return;

    overlay.remove();
    overlay = null;
    document.body.classList.remove("preview-open");
  }

  function openPreview(doc) {
    closePreview();

    overlay = document.createElement("div");
    overlay.className = "gpreview";

    overlay.innerHTML =
      '<div class="gpreview-bar"><strong>Aperçu</strong>' +
      '<div class="gpreview-actions">' +
      '<button type="button" class="gpreview-btn" data-act="reload" ' +
      'aria-label="Actualiser">' + REFRESH + "</button>" +
      '<button type="button" class="gpreview-btn" data-act="close" ' +
      'aria-label="Fermer">' + CLOSE + "</button></div></div>";

    var frame = document.createElement("iframe");
    frame.className = "gpreview-frame";
    frame.setAttribute(
      "sandbox",
      "allow-scripts allow-forms allow-modals allow-popups"
    );
    frame.setAttribute("title", "Aperçu du code");
    frame.srcdoc = doc;

    overlay.appendChild(frame);

    overlay.addEventListener("click", function (event) {
      var b = event.target.closest("[data-act]");
      if (!b) return;

      if (b.dataset.act === "close") {
        closePreview();

      } else if (b.dataset.act === "reload") {
        frame.srcdoc = "";
        setTimeout(function () { frame.srcdoc = doc; }, 30);
      }
    });

    document.body.appendChild(overlay);
    document.body.classList.add("preview-open");
  }

  messages.addEventListener("click", function (event) {
    var btn = event.target.closest(".preview-btn");
    if (!btn) return;

    var block = btn.closest(".code-block");
    if (block) openPreview(buildDocument(block));
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closePreview();
  });

  var timer = null;

  new MutationObserver(function () {
    clearTimeout(timer);
    timer = setTimeout(decorate, 80);
  }).observe(messages, { childList: true, subtree: true });

  decorate();
})();