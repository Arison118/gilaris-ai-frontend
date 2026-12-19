/* GILARIS AI — Rechercher (élastique) + Renommer ao amin'ny historique */
(function () {
  "use strict";

  var list = document.getElementById("historyList");
  var heading = document.querySelector(".history-heading");

  if (!list || !heading) return;

  var css = [
    /* ---- Renommer ---- */
    ".history-item{display:flex!important;align-items:center;gap:4px}",
    ".history-item .history-open{flex:1;min-width:0}",
    ".history-rename{display:grid;place-items:center;flex:0 0 auto;",
    "width:30px;height:30px;padding:0;border:0;border-radius:50%;",
    "color:#b794ff;cursor:pointer;",
    "background:radial-gradient(circle at 30% 24%,rgba(255,255,255,.25),transparent 36%),",
    "radial-gradient(circle at 50% 62%,rgba(183,148,255,.26),rgba(4,10,30,.9) 74%);",
    "box-shadow:0 0 10px rgba(183,148,255,.3)}",
    ".history-rename svg{width:15px;height:15px}",
    ".history-edit{flex:1;min-width:0;padding:8px 10px;border:0;",
    "border-bottom:1px solid #4fd8ff;outline:0;background:transparent;",
    "color:inherit;font-size:15px}",

    /* ---- Fikarohana élastique ---- */
    ".history-heading{gap:8px}",
    ".history-heading h2{max-width:220px;white-space:nowrap;overflow:hidden;",
    "transition:max-width .3s ease,opacity .2s ease}",
    ".history-heading.searching h2{max-width:0;opacity:0}",
    ".hs-wrap{display:flex;align-items:center;margin-left:auto;height:40px;",
    "flex:0 1 40px;min-width:0;border-radius:20px;overflow:hidden;",
    "transition:flex-basis .32s ease,background .3s ease,box-shadow .3s ease}",
    ".history-heading.searching .hs-wrap{flex:1 1 100%;",
    "background:rgba(6,17,39,.88);",
    "box-shadow:inset 0 0 0 1px rgba(0,240,255,.55),0 0 18px rgba(0,240,255,.22)}",
    ".hs-toggle{flex:0 0 auto}",
    ".history-heading.searching .hs-toggle{background:none!important;",
    "box-shadow:none!important}",
    ".hs-input{display:none;flex:1;min-width:0;height:100%;padding:0 4px;",
    "border:0;outline:0;background:transparent;color:inherit;font-size:14px}",
    ".history-heading.searching .hs-input{display:block}",
    ".hs-input::placeholder{color:#7c95bb}",
    ".hs-clear{display:none;flex:0 0 auto;place-items:center;width:28px;",
    "height:28px;margin-right:6px;padding:0;border:0;border-radius:50%;",
    "background:rgba(255,255,255,.12);color:#cfe3ff;cursor:pointer}",
    ".history-heading.searching.has-text .hs-clear{display:grid}",
    ".hs-clear svg{width:14px;height:14px}",
    ".history-none{margin:6px 4px;font-size:13px;color:#7c95bb}",
    ".history-none[hidden]{display:none!important}",
    "body.light-theme .history-heading.searching .hs-wrap{background:#fff;",
    "box-shadow:inset 0 0 0 1px rgba(10,126,164,.35)}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  function icon(path) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + path + "</svg>";
  }

  var PENCIL = icon('<path d="m16 4 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4 15l-.8 5Z"/>');
  var SEARCH = icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');
  var CLEAR = icon('<path d="m6 6 12 12M18 6 6 18"/>');

  function api() {
    return window.GILARIS_API || null;
  }

  // ---------- Orbe fikarohana ao amin'ny andalana "Historique" ----------
  var wrap = document.createElement("div");
  wrap.className = "hs-wrap";

  wrap.innerHTML =
    '<button type="button" class="icon-button small-icon hs-toggle" ' +
    'aria-label="Rechercher une conversation" title="Rechercher">' +
    SEARCH + "</button>" +
    '<input type="text" class="hs-input" id="historySearch" ' +
    'enterkeyhint="search" placeholder="Rechercher…" autocomplete="off" ' +
    'aria-label="Rechercher dans l\'historique">' +
    '<button type="button" class="hs-clear" ' +
    'aria-label="Effacer la recherche">' + CLEAR + "</button>";

  var trash = document.getElementById("clearHistory");
  heading.insertBefore(wrap, trash || null);

  var toggle = wrap.querySelector(".hs-toggle");
  var input = wrap.querySelector(".hs-input");
  var clearBtn = wrap.querySelector(".hs-clear");

  var none = document.createElement("p");
  none.className = "history-none";
  none.hidden = true;
  none.textContent = "Aucun résultat.";
  list.parentNode.insertBefore(none, list.nextSibling);

  // Tsy mijery accent sy lanjan'ny litera
  function normalize(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function haystack(session) {
    var parts = [session.title || ""];

    (session.messages || []).forEach(function (m) {
      if (typeof m.content === "string") parts.push(m.content);
    });

    return normalize(parts.join(" \n "));
  }

  function applyFilter() {
    var q = normalize(input.value).trim();

    var a = api();
    var sessions = a && a.getSessions ? a.getSessions() : [];
    var map = {};

    sessions.forEach(function (s) { map[s.id] = s; });

    var total = 0;
    var shown = 0;

    list.querySelectorAll(".history-item").forEach(function (row) {
      total++;

      var s = map[row.dataset.sessionId];

      var ok = !q || (s
        ? haystack(s).indexOf(q) !== -1
        : normalize(row.textContent).indexOf(q) !== -1);

      row.style.display = ok ? "" : "none";
      if (ok) shown++;
    });

    none.hidden = !(q && total > 0 && shown === 0);
  }

  function expand() {
    heading.classList.add("searching");

    setTimeout(function () {
      input.focus();
      heading.scrollIntoView({ block: "nearest" });
    }, 140);
  }

  // Miverina ho orbe raha foana ny soratra
  function collapse() {
    if (input.value.trim()) return;
    heading.classList.remove("searching");
  }

  function resetSearch() {
    input.value = "";
    heading.classList.remove("has-text");
    applyFilter();
  }

  var searchTimer = null;

  toggle.addEventListener("click", function () {
    if (!heading.classList.contains("searching")) {
      expand();
    } else if (input.value.trim()) {
      input.focus();
    } else {
      collapse();
    }
  });

  input.addEventListener("input", function () {
    heading.classList.toggle("has-text", !!input.value);

    clearTimeout(searchTimer);
    searchTimer = setTimeout(applyFilter, 120);
  });

  input.addEventListener("blur", function () {
    setTimeout(collapse, 150);
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      resetSearch();
      heading.classList.remove("searching");
      input.blur();
    }
  });

  clearBtn.addEventListener("click", function () {
    resetSearch();
    input.focus();
  });

  // ---------- Renommer ----------
  function decorate() {
    list.querySelectorAll(".history-item").forEach(function (row) {
      if (row.querySelector(".history-rename")) return;

      var del = row.querySelector(".history-delete");

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-rename";
      btn.title = "Renommer";
      btn.setAttribute("aria-label", "Renommer cette conversation");
      btn.innerHTML = PENCIL;

      row.insertBefore(btn, del || null);
    });
  }

  function startRename(row) {
    if (!row || row.querySelector(".history-edit")) return;

    var open = row.querySelector(".history-open");
    var titleEl = row.querySelector(".history-title");
    if (!open) return;

    var field = document.createElement("input");
    field.type = "text";
    field.className = "history-edit";
    field.value = titleEl ? titleEl.textContent : "";
    field.maxLength = 60;
    field.setAttribute("aria-label", "Nouveau nom de la conversation");

    open.style.display = "none";
    row.insertBefore(field, open);

    field.focus();
    field.select();

    var done = false;

    function finish(save) {
      if (done) return;
      done = true;

      var a = api();

      if (save && a && a.renameSession) {
        // Raha mahomby dia averina avy any amin'ny script.js ny lisitra
        if (a.renameSession(row.dataset.sessionId, field.value)) return;
      }

      field.remove();
      open.style.display = "";
    }

    field.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        finish(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        finish(false);
      }
    });

    field.addEventListener("blur", function () {
      finish(true);
    });
  }

  list.addEventListener("click", function (event) {
    var btn = event.target.closest(".history-rename");
    if (!btn) return;

    startRename(btn.closest(".history-item"));
  });

  var timer = null;

  new MutationObserver(function () {
    clearTimeout(timer);

    timer = setTimeout(function () {
      decorate();
      applyFilter();
    }, 40);
  }).observe(list, { childList: true });

  decorate();
})();