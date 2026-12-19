/* GILARIS AI — bouton « Régénérer » eo ambanin'ny valiny farany */
(function () {
  "use strict";

  var ICON =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" ' +
    'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8"/><path d="M20 4v4h-4"/>' +
    '<path d="M20 12a8 8 0 0 1-13.7 5.6L4 16"/><path d="M4 20v-4h4"/>' +
    "</svg>";

  var messages = document.getElementById("messages");
  if (!messages) return;

  function decorate() {
    // Tsy ampiana raha mbola mivoaka par litera ny valiny
    if (messages.querySelector(".is-streaming")) return;

    var rows = messages.querySelectorAll(".message-row.assistant");
    var last = rows.length ? rows[rows.length - 1] : null;

    // Fafana ny bouton ao amin'ny valiny taloha
    messages.querySelectorAll(".regen-btn").forEach(function (b) {
      if (!last || !last.contains(b)) b.remove();
    });

    if (!last) return;

    var bar = last.querySelector(".message-actions");
    if (!bar || bar.querySelector(".regen-btn")) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "message-action regen-btn";
    btn.title = "Régénérer";
    btn.setAttribute("aria-label", "Régénérer la réponse");
    btn.innerHTML = ICON;

    // Apetraka aorian'ny bouton « Copier »
    bar.insertBefore(btn, bar.children[1] || null);
  }

  var timer = null;

  new MutationObserver(function () {
    clearTimeout(timer);
    timer = setTimeout(decorate, 60);
  }).observe(messages, { childList: true, subtree: true });

  document.addEventListener("click", function (event) {
    var btn = event.target.closest && event.target.closest(".regen-btn");
    if (!btn) return;

    if (window.GILARIS_API && window.GILARIS_API.regenerateLast) {
      window.GILARIS_API.regenerateLast();
    }
  });

  decorate();
})();