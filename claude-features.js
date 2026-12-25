/* GILARIS AI — Fonctionnalités façon Claude
   À charger APRÈS script.js (et après les autres fichiers .js).
   Projets, mémoire, recherche (Ctrl+K), conversations favorites, fichiers/PDF,
   menu « + », mode privé, sources web, « Réflexion », bouton Stop, profil. */
(function () {
  "use strict";

  var KEY = "gilaris_features_v1";

  var DEFAULTS = {
    name: "",
    memoryOn: true,
    memory: [],
    projects: [],
    starred: [],
    activeProject: "",
    web: "auto"
  };

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && typeof raw === "object") return Object.assign({}, DEFAULTS, raw);
    } catch (e) {}

    return Object.assign({}, DEFAULTS);
  }

  var S = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }

  function api() { return window.GILARIS_API || null; }

  function toast(text) {
    var a = api();
    if (a && a.toast) a.toast(text);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function activeSession() {
    var a = api();
    return a && a.getActiveSession ? a.getActiveSession() : null;
  }

  function findProject(id) {
    for (var i = 0; i < S.projects.length; i++) {
      if (S.projects[i].id === id) return S.projects[i];
    }

    return null;
  }

  function icon(path) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + path + "</svg>";
  }

  var I = {
    plus: icon('<path d="M12 5v14M5 12h14"/>'),
    file: icon('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),
    image: icon('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>'),
    globe: icon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
    folder: icon('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    ghost: icon('<path d="M5 21V11a7 7 0 0 1 14 0v10l-3-2-2 2-2-2-2 2-2-2z"/><circle cx="10" cy="11" r="1"/><circle cx="14" cy="11" r="1"/>'),
    gear: icon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    search: icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    star: icon('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    brain: icon('<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>'),
    key: icon('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h.01M12 8h.01M16 8h.01M8 12h8M8 16h8"/>'),
    out: icon('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
    close: icon('<path d="m6 6 12 12M18 6 6 18"/>'),
    stop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    trash: icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')
  };

  /* ================= CSS ================= */
  var css = [
    ".cl-greeting{margin:10px 0 0;font-size:clamp(26px,6vw,36px);font-weight:400;line-height:1.2;color:var(--text,#edf5ff)}",
    ".cl-name-link{display:inline-block;margin-top:6px;padding:0;border:0;background:none;color:var(--muted,#9db4d6);font-size:14px;text-decoration:underline;cursor:pointer}",

    ".cl-attach{display:flex;flex-wrap:wrap;gap:8px;padding:0 4px 8px}",
    ".cl-attach:empty{display:none}",
    ".cl-chip{display:inline-flex;align-items:center;gap:8px;max-width:100%;padding:6px 6px 6px 12px;border-radius:12px;font-size:14px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}",
    ".cl-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:200px}",
    ".cl-chip button{display:grid;place-items:center;width:24px;height:24px;padding:0;border:0;border-radius:50%;background:none;color:inherit;cursor:pointer}",
    ".cl-chip button svg{width:14px;height:14px}",

    ".cl-banner{display:flex;flex-wrap:wrap;gap:8px;margin:0 4px 8px}",
    ".cl-banner:empty{display:none}",
    ".cl-tag{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:13px;background:rgba(139,92,255,.16);box-shadow:inset 0 0 0 1px rgba(139,92,255,.4)}",
    ".cl-tag svg{width:14px;height:14px}",
    ".cl-tag button{padding:0 0 0 2px;border:0;background:none;color:inherit;cursor:pointer;font-size:15px;line-height:1}",

    ".cl-pop{position:fixed;z-index:100010;min-width:250px;max-width:min(92vw,320px);padding:6px;border-radius:16px;color:#e6f7ff;background:#0a1634;box-shadow:0 12px 40px rgba(0,0,0,.55),inset 0 0 0 1px rgba(0,240,255,.25)}",
    ".cl-pop button{display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;border:0;border-radius:10px;background:none;color:inherit;font-size:15.5px;text-align:left;cursor:pointer}",
    ".cl-pop button:hover{background:rgba(255,255,255,.08)}",
    ".cl-pop button svg{flex:0 0 auto;width:19px;height:19px;color:#4fd8ff}",
    ".cl-pop em{margin-left:auto;font-style:normal;font-size:13px;color:#9db4d6}",
    ".cl-pop hr{margin:6px 8px;border:0;border-top:1px solid rgba(255,255,255,.1)}",
    "body.light-theme .cl-pop{color:#1f1e1d;background:#fff}",

    ".cl-plus{display:grid;place-items:center}",
    "#attachButton{display:none!important}",

    ".cl-back{position:fixed;inset:0;z-index:100008;display:flex;align-items:flex-start;justify-content:center;padding:8vh 14px 14px;background:rgba(0,0,0,.6)}",
    ".cl-modal{display:flex;flex-direction:column;width:100%;max-width:560px;max-height:84vh;border-radius:20px;color:#e6f7ff;background:linear-gradient(160deg,#0b1a3d,#060d24);box-shadow:0 20px 60px rgba(0,0,0,.6),inset 0 1px 0 rgba(0,240,255,.3)}",
    "body.light-theme .cl-modal{color:#1f1e1d;background:#fff}",
    ".cl-mhead{display:flex;align-items:center;justify-content:space-between;padding:16px 18px 8px}",
    ".cl-mhead strong{font-size:18px;font-weight:600}",
    ".cl-x{display:grid;place-items:center;width:34px;height:34px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:inherit;cursor:pointer}",
    ".cl-x svg{width:16px;height:16px}",
    ".cl-mbody{overflow:auto;padding:4px 18px 18px}",
    ".cl-mbody p{margin:0 0 12px;font-size:14px;line-height:1.5;color:#9db4d6}",
    ".cl-in,.cl-ta{width:100%;box-sizing:border-box;padding:12px 14px;border:0;border-radius:12px;background:rgba(255,255,255,.08);color:inherit;font-size:16px;outline:0}",
    ".cl-ta{min-height:110px;resize:vertical;line-height:1.5}",
    "body.light-theme .cl-in,body.light-theme .cl-ta{background:rgba(0,0,0,.06)}",
    ".cl-list{display:flex;flex-direction:column;gap:6px;margin-top:12px}",
    ".cl-item{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);font-size:15px}",
    ".cl-item.on{box-shadow:inset 0 0 0 1px rgba(0,240,255,.6)}",
    ".cl-item .grow{flex:1;min-width:0}",
    ".cl-item .grow b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".cl-item .grow small{display:block;margin-top:2px;font-size:13px;color:#9db4d6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".cl-item button.go{border:0;background:none;color:inherit;text-align:left;font-size:15px;cursor:pointer;flex:1;min-width:0;padding:0}",
    ".cl-btn{padding:9px 15px;border:0;border-radius:999px;cursor:pointer;font-size:14.5px;color:#e6f7ff;background:rgba(79,216,255,.16);box-shadow:inset 0 0 0 1px rgba(79,216,255,.45)}",
    ".cl-btn.primary{color:#02101c;font-weight:600;background:linear-gradient(135deg,#00f0ff,#8b5cff 70%,#ff3df2);box-shadow:none}",
    ".cl-btn.danger{color:#ffb3ef;background:rgba(255,61,242,.14);box-shadow:inset 0 0 0 1px rgba(255,61,242,.45)}",
    ".cl-row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}",
    ".cl-mini{padding:6px 10px;border:0;border-radius:8px;background:rgba(255,255,255,.08);color:inherit;font-size:13px;cursor:pointer}",
    ".cl-kbd{display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:15px}",
    ".cl-kbd code{padding:2px 8px;border-radius:6px;background:rgba(255,255,255,.1);font-family:inherit!important;font-size:14px}",
    ".cl-switch{display:flex;align-items:center;justify-content:space-between;padding:6px 0 10px;font-size:15px}",

    ".cl-profile{display:flex;align-items:center;gap:12px;width:100%;margin-top:6px;padding:10px;border:0;border-top:1px solid rgba(255,255,255,.09);border-radius:12px;background:none;color:inherit;text-align:left;cursor:pointer}",
    ".cl-profile:hover{background:rgba(255,255,255,.06)}",
    ".cl-avatar{display:grid;place-items:center;flex:0 0 auto;width:36px;height:36px;border-radius:50%;font-weight:600;color:#02101c;background:linear-gradient(135deg,#00f0ff,#8b5cff 70%,#ff3df2)}",
    ".cl-profile b{display:block;font-size:15.5px;font-weight:600}",
    ".cl-profile small{display:block;font-size:12.5px;color:#9db4d6}",
    "body > button[style*=\"2147483000\"]{display:none!important}",

    ".history-star{display:grid;place-items:center;flex:0 0 auto;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:none;color:#7c95bb;cursor:pointer}",
    ".history-star svg{width:15px;height:15px}",
    ".history-star.on{color:#ffcf5a}",
    ".history-star.on svg{fill:currentColor}",

    ".thinking-block{margin:0 0 12px;padding:8px 12px;border-radius:12px;font-size:15px;color:#9db4d6;background:rgba(255,255,255,.05)}",
    ".thinking-block summary{cursor:pointer;font-weight:500;list-style:none}",
    ".thinking-block summary::before{content:'▸ '}",
    ".thinking-block[open] summary::before{content:'▾ '}",
    ".thinking-text{margin-top:8px;white-space:pre-wrap;line-height:1.55;font-size:14.5px}",
    ".live-status{margin:0 0 10px;font-size:15px;color:#4fd8ff}",
    ".cl-sources{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px;padding-top:12px;border-top:1px solid rgba(255,255,255,.09)}",
    ".cl-sources>span{flex:0 0 100%;font-size:13px;color:#9db4d6}",
    "body .message-content .cl-sources a{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:6px 12px;border-radius:999px;font-size:13.5px;text-decoration:none!important;color:inherit!important;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}",
    ".cl-sources a:hover{background:rgba(255,255,255,.12)}",
    ".cl-sources a b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:210px;font-weight:500}",
    ".cl-sources a i{font-style:normal;color:#9db4d6}",

    ".send-button.is-stop{color:#02101c;background:#e6f7ff;animation:none}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  /* ================= INSTRUCTIONS POUR L'IA ================= */
  var attachments = [];

  function instruction() {
    var parts = [];
    var a = api();
    var s = activeSession();

    // Conversation neuve : elle rejoint le projet actif
    if (s && !s.projectId && S.activeProject && findProject(S.activeProject) &&
        s.messages && s.messages.length <= 1) {
      s.projectId = S.activeProject;
      if (a && a.save) a.save();
    }

    var p = s ? findProject(s.projectId) : null;

    if (S.name) parts.push("L'utilisateur s'appelle " + S.name);

    if (S.memoryOn && S.memory.length) {
      parts.push("À retenir sur l'utilisateur : " +
        S.memory.slice(0, 30).map(function (m) { return m.text; }).join(" ; "));
    }

    if (p && p.instructions) {
      parts.push("Projet « " + p.name + " », instructions à suivre : " +
        p.instructions.slice(0, 1500));
    }

    return parts.join(". ");
  }

  function takeAttachment() {
    if (!attachments.length) return "";

    var out = attachments.map(function (f) {
      return "\n\n[Fichier joint : " + f.name + (f.truncated ? " (tronqué)" : "") + "]\n" +
        f.text + "\n[Fin du fichier]";
    }).join("");

    attachments = [];
    renderAttach();

    return out;
  }

  window.GILARIS_FEATURES = {
    stream: true,
    instruction: instruction,
    takeAttachment: takeAttachment
  };

  Object.defineProperty(window.GILARIS_FEATURES, "webSearch", {
    get: function () {
      return S.web === "on" ? true : S.web === "off" ? false : undefined;
    }
  });

  /* ================= FENÊTRES ================= */
  var modal = null;

  function closeModal() {
    if (modal) modal.remove();
    modal = null;
  }

  function openModal(title) {
    closeModal();

    var back = document.createElement("div");
    back.className = "cl-back";

    back.innerHTML =
      '<section class="cl-modal" role="dialog" aria-modal="true">' +
      '<header class="cl-mhead"><strong></strong>' +
      '<button type="button" class="cl-x" aria-label="Fermer">' + I.close + "</button></header>" +
      '<div class="cl-mbody"></div></section>';

    back.querySelector("strong").textContent = title;

    back.addEventListener("click", function (e) {
      if (e.target === back || e.target.closest(".cl-x")) closeModal();
    });

    document.body.appendChild(back);
    modal = back;

    return back.querySelector(".cl-mbody");
  }

  /* ---- Recherche (Ctrl+K) ---- */
  function openSearch() {
    var body = openModal("Rechercher dans les conversations");

    body.innerHTML =
      '<input class="cl-in" type="text" placeholder="Rechercher…" autocomplete="off">' +
      '<div class="cl-list"></div>';

    var input = body.querySelector("input");
    var list = body.querySelector(".cl-list");

    function show() {
      var q = norm(input.value).trim();
      var a = api();
      var sessions = a && a.getSessions ? a.getSessions() : [];
      var shown = 0;

      list.innerHTML = "";

      sessions.forEach(function (s) {
        if (!s.messages || !s.messages.length || shown >= 25) return;

        var snippet = "";
        var hit = !q || norm(s.title).indexOf(q) !== -1;

        if (q) {
          for (var i = 0; i < s.messages.length; i++) {
            var text = String(s.messages[i].content || "");
            var at = norm(text).indexOf(q);

            if (at !== -1) {
              hit = true;
              snippet = text.slice(Math.max(0, at - 30), at + 70).replace(/\s+/g, " ");
              break;
            }
          }
        } else {
          snippet = String(s.messages[s.messages.length - 1].content || "").slice(0, 80);
        }

        if (!hit) return;
        shown++;

        var item = document.createElement("div");
        item.className = "cl-item";

        var go = document.createElement("button");
        go.type = "button";
        go.className = "go";
        go.innerHTML = '<span class="grow"><b></b><small></small></span>';
        go.querySelector("b").textContent = s.title || "Conversation";
        go.querySelector("small").textContent = snippet;

        go.addEventListener("click", function () {
          closeModal();

          var row = document.querySelector(
            '.history-item[data-session-id="' + s.id + '"] .history-open'
          );

          if (row) row.click();
        });

        item.appendChild(go);
        list.appendChild(item);
      });

      if (!shown) {
        list.innerHTML = '<p style="margin:8px 2px">Aucun résultat.</p>';
      }
    }

    input.addEventListener("input", show);
    show();
    setTimeout(function () { input.focus(); }, 50);
  }

  /* ---- Projets ---- */
  function openProjects(editId) {
    var body = openModal(editId === undefined ? "Projets" : "Projet");

    if (editId !== undefined) {
      var p = editId ? findProject(editId) : null;

      body.innerHTML =
        "<p>Un projet garde des instructions que GILARIS AI suit dans toutes ses conversations.</p>" +
        '<input class="cl-in" type="text" maxlength="60" placeholder="Nom du projet">' +
        '<textarea class="cl-ta" maxlength="1500" style="margin-top:10px" ' +
        'placeholder="Instructions. Ex : Je construis un site vitrine en HTML/CSS/JS, explique simplement."></textarea>' +
        '<div class="cl-row"><button type="button" class="cl-btn primary" data-a="ok">Enregistrer</button>' +
        '<button type="button" class="cl-btn" data-a="back">Retour</button></div>';

      var nameEl = body.querySelector("input");
      var instEl = body.querySelector("textarea");

      if (p) {
        nameEl.value = p.name;
        instEl.value = p.instructions || "";
      }

      body.addEventListener("click", function (e) {
        var b = e.target.closest("[data-a]");
        if (!b) return;

        if (b.dataset.a === "back") {
          openProjects();
          return;
        }

        var name = nameEl.value.trim();

        if (!name) {
          nameEl.focus();
          return;
        }

        if (p) {
          p.name = name;
          p.instructions = instEl.value.trim();
        } else {
          S.projects.push({ id: uid(), name: name, instructions: instEl.value.trim() });
        }

        save();
        openProjects();
      });

      return;
    }

    body.innerHTML =
      "<p>Regroupez vos conversations autour d'un sujet, avec des instructions permanentes.</p>" +
      '<button type="button" class="cl-btn primary" data-a="new">+ Nouveau projet</button>' +
      '<div class="cl-list"></div>';

    var list = body.querySelector(".cl-list");

    if (!S.projects.length) {
      list.innerHTML = '<p style="margin-top:8px">Aucun projet pour le moment.</p>';
    }

    S.projects.forEach(function (p) {
      var item = document.createElement("div");
      item.className = "cl-item" + (S.activeProject === p.id ? " on" : "");

      item.innerHTML =
        '<span class="grow"><b></b><small></small></span>' +
        '<button type="button" class="cl-mini" data-a="use"></button>' +
        '<button type="button" class="cl-mini" data-a="edit">Modifier</button>' +
        '<button type="button" class="cl-mini" data-a="del" aria-label="Supprimer">' + I.trash + "</button>";

      item.querySelector("b").textContent = p.name;
      item.querySelector("small").textContent = p.instructions || "Sans instructions";
      item.querySelector('[data-a="use"]').textContent = S.activeProject === p.id ? "Désactiver" : "Utiliser";
      item.querySelector('[data-a="del"] svg').style.cssText = "width:14px;height:14px;vertical-align:middle";

      item.addEventListener("click", function (e) {
        var b = e.target.closest("[data-a]");
        if (!b) return;

        if (b.dataset.a === "use") {
          S.activeProject = S.activeProject === p.id ? "" : p.id;
          save();

          var a = api();
          var s = activeSession();

          // Conversation vide : elle rejoint tout de suite le projet
          if (s && S.activeProject && (!s.messages || !s.messages.length)) s.projectId = S.activeProject;
          if (a && a.save) a.save();

          openProjects();
          refreshBanner();
        } else if (b.dataset.a === "edit") {
          openProjects(p.id);
        } else if (b.dataset.a === "del") {
          S.projects = S.projects.filter(function (x) { return x.id !== p.id; });
          if (S.activeProject === p.id) S.activeProject = "";
          save();
          openProjects();
          refreshBanner();
        }
      });

      list.appendChild(item);
    });

    body.querySelector('[data-a="new"]').addEventListener("click", function () {
      openProjects("");
    });
  }

  /* ---- Mémoire ---- */
  function openMemory() {
    var body = openModal("Mémoire");

    function draw() {
      body.innerHTML =
        "<p>GILARIS AI garde ces informations pour mieux vous répondre. " +
        "Écrivez aussi « souviens-toi que … » dans le chat pour en ajouter.</p>" +
        '<label class="cl-switch"><span>Utiliser la mémoire</span>' +
        '<input type="checkbox" ' + (S.memoryOn ? "checked" : "") + "></label>" +
        '<div class="cl-row" style="margin-top:0"><input class="cl-in" type="text" maxlength="200" ' +
        'placeholder="Ajouter une information…" style="flex:1"><button type="button" class="cl-btn primary" data-a="add">Ajouter</button></div>' +
        '<div class="cl-list"></div>';

      var list = body.querySelector(".cl-list");

      if (!S.memory.length) list.innerHTML = '<p style="margin-top:8px">Rien en mémoire.</p>';

      S.memory.forEach(function (m) {
        var item = document.createElement("div");
        item.className = "cl-item";
        item.innerHTML = '<span class="grow"><b style="white-space:normal;font-weight:400"></b></span>' +
          '<button type="button" class="cl-mini" data-id="' + m.id + '" aria-label="Supprimer">' + I.trash + "</button>";
        item.querySelector("b").textContent = m.text;
        item.querySelector("svg").style.cssText = "width:14px;height:14px;vertical-align:middle";
        list.appendChild(item);
      });
    }

    draw();

    body.addEventListener("change", function (e) {
      if (e.target.type === "checkbox") {
        S.memoryOn = e.target.checked;
        save();
      }
    });

    body.addEventListener("click", function (e) {
      var del = e.target.closest("[data-id]");

      if (del) {
        S.memory = S.memory.filter(function (m) { return m.id !== del.dataset.id; });
        save();
        draw();
        return;
      }

      if (e.target.closest('[data-a="add"]')) {
        var input = body.querySelector(".cl-in");
        var text = input.value.trim();

        if (text) {
          addMemory(text);
          draw();
        }
      }
    });
  }

  function addMemory(text) {
    text = String(text).replace(/\s+/g, " ").trim().slice(0, 200);
    if (!text) return false;

    var key = norm(text);

    for (var i = 0; i < S.memory.length; i++) {
      if (norm(S.memory[i].text) === key) return false;
    }

    S.memory.unshift({ id: uid(), text: text });
    S.memory = S.memory.slice(0, 40);
    save();

    return true;
  }

  /* ---- Profil ---- */
  function openProfile() {
    var body = openModal("Profil");

    body.innerHTML =
      "<p>Comment GILARIS AI doit-il vous appeler ?</p>" +
      '<input class="cl-in" type="text" maxlength="40" placeholder="Votre prénom">' +
      '<div class="cl-row"><button type="button" class="cl-btn primary">Enregistrer</button></div>';

    var input = body.querySelector("input");
    input.value = S.name;

    function ok() {
      S.name = input.value.trim();
      save();
      refreshProfile();
      refreshGreeting();
      closeModal();
    }

    body.querySelector(".cl-btn").addEventListener("click", ok);

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") ok();
    });

    setTimeout(function () { input.focus(); }, 50);
  }

  /* ---- Raccourcis ---- */
  function openShortcuts() {
    var body = openModal("Raccourcis clavier");

    body.innerHTML =
      '<div class="cl-kbd">' +
      "<code>Ctrl + K</code><span>Rechercher dans les conversations</span>" +
      "<code>Ctrl + Maj + O</code><span>Nouvelle conversation</span>" +
      "<code>Ctrl + /</code><span>Afficher les raccourcis</span>" +
      "<code>Entrée</code><span>Envoyer le message</span>" +
      "<code>Maj + Entrée</code><span>Nouvelle ligne</span>" +
      "<code>Échap</code><span>Fermer une fenêtre</span></div>";
  }

  /* ================= MENUS FLOTTANTS ================= */
  var pop = null;

  function closePop() {
    if (pop) pop.remove();
    pop = null;
  }

  function openPop(anchor, items, above) {
    closePop();

    pop = document.createElement("div");
    pop.className = "cl-pop";

    items.forEach(function (it) {
      if (it === "-") {
        pop.appendChild(document.createElement("hr"));
        return;
      }

      var b = document.createElement("button");
      b.type = "button";
      b.innerHTML = it.icon + "<span></span>" + (it.hint ? "<em></em>" : "");
      b.querySelector("span").textContent = it.label;
      if (it.hint) b.querySelector("em").textContent = it.hint;

      b.addEventListener("click", function () {
        closePop();
        it.run();
      });

      pop.appendChild(b);
    });

    document.body.appendChild(pop);

    var r = anchor.getBoundingClientRect();
    var w = pop.offsetWidth;
    var h = pop.offsetHeight;
    var left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));

    pop.style.left = left + "px";
    pop.style.top = (above ? Math.max(8, r.top - h - 8) : Math.min(r.bottom + 8, window.innerHeight - h - 8)) + "px";
  }

  document.addEventListener("click", function (e) {
    if (pop && !pop.contains(e.target) && !e.target.closest(".cl-plus, .cl-profile")) closePop();
  });

  /* ================= FICHIERS (texte, code, PDF) ================= */
  var TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|xml|html?|css|js|mjs|ts|tsx|jsx|py|php|java|c|cpp|h|cs|go|rs|rb|sql|sh|yml|yaml|toml|ini|log|env)$/i;
  var MAX_CHARS = 40000;
  var pdfLoading = null;

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfLoading) return pdfLoading;

    var base = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";

    pdfLoading = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = base + "pdf.min.js";

      s.onload = function () {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.js";
        resolve(window.pdfjsLib);
      };

      s.onerror = function () {
        pdfLoading = null;
        reject(new Error("pdf.js"));
      };

      document.head.appendChild(s);
    });

    return pdfLoading;
  }

  function readPdf(file) {
    return loadPdfJs().then(function (lib) {
      return file.arrayBuffer().then(function (buf) {
        return lib.getDocument({ data: buf }).promise;
      });
    }).then(function (pdf) {
      var total = Math.min(pdf.numPages, 40);
      var chain = Promise.resolve("");

      for (var n = 1; n <= total; n++) {
        (function (page) {
          chain = chain.then(function (acc) {
            if (acc.length > MAX_CHARS) return acc;

            return pdf.getPage(page).then(function (p) {
              return p.getTextContent();
            }).then(function (c) {
              return acc + c.items.map(function (i) { return i.str; }).join(" ") + "\n\n";
            });
          });
        })(n);
      }

      return chain;
    });
  }

  function addFile(file) {
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      toast("Fichier trop lourd (8 Mo maximum).");
      return;
    }

    var isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
    var isText = /^text\//.test(file.type) || TEXT_EXT.test(file.name);

    if (!isPdf && !isText) {
      toast("Format non pris en charge. Utilisez PDF, TXT, MD, CSV, JSON ou un fichier de code.");
      return;
    }

    toast("Lecture de " + file.name + "…");

    var reading = isPdf ? readPdf(file) : file.text();

    reading.then(function (text) {
      text = String(text || "").replace(/\u0000/g, "").trim();

      if (!text) {
        toast("Aucun texte lisible dans ce fichier.");
        return;
      }

      var truncated = text.length > MAX_CHARS;

      attachments.push({
        name: file.name,
        text: truncated ? text.slice(0, MAX_CHARS) : text,
        truncated: truncated
      });

      renderAttach();
    }).catch(function () {
      toast(isPdf
        ? "Impossible de lire ce PDF (connexion nécessaire la première fois)."
        : "Impossible de lire ce fichier.");
    });
  }

  var attachBox = null;

  function renderAttach() {
    if (!attachBox) return;

    attachBox.innerHTML = "";

    attachments.forEach(function (f, i) {
      var chip = document.createElement("div");
      chip.className = "cl-chip";
      chip.innerHTML = I.file.replace("<svg", '<svg width="16" height="16"') +
        "<span></span><button type=\"button\" aria-label=\"Retirer\">" + I.close + "</button>";
      chip.querySelector("span").textContent = f.name;

      chip.querySelector("button").addEventListener("click", function () {
        attachments.splice(i, 1);
        renderAttach();
      });

      attachBox.appendChild(chip);
    });
  }

  var fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.hidden = true;
  fileInput.multiple = true;
  fileInput.accept = ".pdf,.txt,.md,.csv,.tsv,.json,.xml,.html,.css,.js,.ts,.py,.php,.java,.c,.cpp,.sql,.sh,.yml,.yaml,text/*,application/pdf";
  document.body.appendChild(fileInput);

  fileInput.addEventListener("change", function () {
    Array.prototype.forEach.call(fileInput.files, addFile);
    fileInput.value = "";
  });

  // Glisser-déposer + coller
  document.addEventListener("dragover", function (e) {
    if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") !== -1) {
      e.preventDefault();
    }
  });

  document.addEventListener("drop", function (e) {
    var files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return;

    e.preventDefault();

    Array.prototype.forEach.call(files, function (f) {
      if (/^image\//.test(f.type)) {
        var imageInput = document.getElementById("imageInput");

        if (imageInput) {
          var dt = new DataTransfer();
          dt.items.add(f);
          imageInput.files = dt.files;
          imageInput.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } else {
        addFile(f);
      }
    });
  });

  /* ================= COMPOSER : « + », BANNIÈRE, STOP ================= */
  var shell = document.querySelector(".composer-shell");
  var tools = document.querySelector(".composer-tools");
  var sendBtn = document.getElementById("sendButton");
  var area = document.getElementById("composerArea");

  function webLabel() {
    return S.web === "on" ? "Activée" : S.web === "off" ? "Désactivée" : "Auto";
  }

  function togglePrivate() {
    var s = activeSession();
    if (!s) return;

    s.incognito = !s.incognito;

    var a = api();
    if (a && a.save) a.save();

    toast(s.incognito
      ? "Conversation privée : elle ne sera pas enregistrée."
      : "Conversation enregistrée normalement.");

    refreshBanner();
  }

  function openPlus(anchor) {
    var s = activeSession();

    openPop(anchor, [
      { icon: I.file, label: "Ajouter un fichier ou PDF", run: function () { fileInput.click(); } },
      { icon: I.image, label: "Ajouter une photo", run: function () {
          var b = document.getElementById("attachButton");
          if (b) b.click();
        } },
      "-",
      { icon: I.globe, label: "Recherche web", hint: webLabel(), run: function () {
          S.web = S.web === "auto" ? "on" : S.web === "on" ? "off" : "auto";
          save();
          toast("Recherche web : " + webLabel());
        } },
      { icon: I.folder, label: "Projets", hint: S.activeProject && findProject(S.activeProject)
          ? findProject(S.activeProject).name : "", run: function () { openProjects(); } },
      { icon: I.ghost, label: "Conversation privée", hint: s && s.incognito ? "Oui" : "Non", run: togglePrivate },
      "-",
      { icon: I.gear, label: "Paramètres", run: function () {
          var g = document.querySelector(".settings-orb");
          if (g) g.click();
        } }
    ], true);
  }

  if (tools) {
    var plus = document.createElement("button");
    plus.type = "button";
    plus.className = "tool-button cl-plus";
    plus.title = "Ajouter";
    plus.setAttribute("aria-label", "Ajouter");
    plus.innerHTML = I.plus;

    plus.addEventListener("click", function () {
      if (pop) closePop();
      else openPlus(plus);
    });

    tools.insertBefore(plus, tools.firstChild);
  }

  if (shell) {
    attachBox = document.createElement("div");
    attachBox.className = "cl-attach";
    shell.insertBefore(attachBox, shell.firstChild);

    // Coller un fichier depuis le presse-papiers
    shell.addEventListener("paste", function (e) {
      var files = e.clipboardData && e.clipboardData.files;

      if (files && files.length && !/^image\//.test(files[0].type)) {
        e.preventDefault();
        Array.prototype.forEach.call(files, addFile);
      }
    });
  }

  var banner = null;

  if (area && shell) {
    banner = document.createElement("div");
    banner.className = "cl-banner";
    area.insertBefore(banner, shell);
  }

  function refreshBanner() {
    if (!banner) return;

    var s = activeSession();
    var p = s && s.projectId ? findProject(s.projectId) : null;

    if (!p && S.activeProject && (!s || !s.messages || !s.messages.length)) {
      p = findProject(S.activeProject);
    }

    var html = "";

    if (s && s.incognito) {
      html += '<span class="cl-tag">' + I.ghost + "Conversation privée, non enregistrée</span>";
    }

    if (p) {
      html += '<span class="cl-tag">' + I.folder + '<span class="pn"></span></span>';
    }

    if (banner.dataset.sig === html + (p ? p.name : "")) return;

    banner.dataset.sig = html + (p ? p.name : "");
    banner.innerHTML = html;

    var pn = banner.querySelector(".pn");
    if (pn && p) pn.textContent = p.name;
  }

  // Bouton envoyer ⇄ bouton stop
  var stopMode = false;

  function refreshStop() {
    var a = api();
    var busy = !!(a && a.isBusy && a.isBusy());

    if (!sendBtn || busy === stopMode) return;

    stopMode = busy;
    sendBtn.classList.toggle("is-stop", busy);
    sendBtn.innerHTML = busy
      ? I.stop
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/></svg>';
    sendBtn.title = busy ? "Arrêter" : "Envoyer";
    sendBtn.setAttribute("aria-label", busy ? "Arrêter la génération" : "Envoyer le message");

    if (busy) sendBtn.disabled = false;
  }

  if (sendBtn) {
    sendBtn.addEventListener("click", function (e) {
      if (!stopMode) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      var a = api();
      if (a && a.stop) a.stop();
      toast("Génération arrêtée.");
    }, true);
  }

  /* ================= AVANT L'ENVOI : mémoire + fichiers ================= */
  document.addEventListener("submit", function () {
    var input = document.getElementById("messageInput") ||
      document.querySelector(".composer-shell textarea");

    if (!input) return;

    var text = input.value.trim();

    // « souviens-toi que … » / « tadidio fa … »
    var m = text.match(/^(?:souviens[- ]toi|retiens|rappelle[- ]toi|tadidio|aza adino)\s*(?:que|qu'|fa|:)?\s*(.{3,200})$/i);

    if (m && addMemory(m[1])) toast("Ajouté à la mémoire.");

    if (attachments.length) {
      if (!text) text = "Analyse le fichier joint et résume son contenu.";

      input.value = text + "\n" + attachments.map(function (f) { return "📎 " + f.name; }).join("\n");
    }
  }, true);

  /* ================= HISTORIQUE : FAVORIS ================= */
  var list = document.getElementById("historyList");
  var ordering = false;

  function decorateHistory() {
    if (!list || ordering) return;

    ordering = true;
    observer.disconnect();

    var rows = Array.prototype.slice.call(list.querySelectorAll(".history-item"));

    rows.forEach(function (row) {
      var id = row.dataset.sessionId;
      var star = row.querySelector(".history-star");

      if (!star) {
        star = document.createElement("button");
        star.type = "button";
        star.className = "history-star";
        star.title = "Favori";
        star.setAttribute("aria-label", "Ajouter aux favoris");
        star.innerHTML = I.star;

        row.insertBefore(star, row.querySelector(".history-rename") || row.querySelector(".history-delete") || null);
      }

      star.classList.toggle("on", S.starred.indexOf(id) !== -1);
    });

    // Favoris en haut (ordre conservé)
    var starred = rows.filter(function (r) { return S.starred.indexOf(r.dataset.sessionId) !== -1; });
    var anchor = list.firstElementChild;

    starred.forEach(function (row) {
      if (row !== anchor) list.insertBefore(row, anchor);
      else anchor = anchor.nextElementSibling;
    });

    ordering = false;
    if (list) observer.observe(list, { childList: true });
  }

  var histTimer = null;

  var observer = new MutationObserver(function () {
    clearTimeout(histTimer);
    histTimer = setTimeout(decorateHistory, 60);
  });

  if (list) {
    list.addEventListener("click", function (e) {
      var star = e.target.closest(".history-star");
      if (!star) return;

      e.stopPropagation();

      var id = star.closest(".history-item").dataset.sessionId;
      var at = S.starred.indexOf(id);

      if (at === -1) S.starred.push(id);
      else S.starred.splice(at, 1);

      save();
      decorateHistory();
    });

    observer.observe(list, { childList: true });
    decorateHistory();
  }

    /* ================= MESSAGES : SOURCES + RÉFLEXION ================= */
  var messages = document.getElementById("messages");

  function decorateMessages() {
    if (!messages) return;

    var s = activeSession();
    if (!s || !s.messages) return;

    messages.querySelectorAll(".message-row.assistant:not(.is-streaming)").forEach(function (row) {
      if (row.dataset.clDone) return;

      var msg = null;

      for (var i = 0; i < s.messages.length; i++) {
        if (s.messages[i].id === row.dataset.messageId) { msg = s.messages[i]; break; }
      }

      if (!msg) return;

      row.dataset.clDone = "1";

      var content = row.querySelector(".message-content");
      if (!content) return;

      if (msg.thinking) {
        var think = document.createElement("details");
        think.className = "thinking-block";
        think.innerHTML = "<summary>Réflexion</summary><div class=\"thinking-text\"></div>";
        think.querySelector(".thinking-text").textContent = msg.thinking;
        content.insertBefore(think, content.firstChild);
      }

      if (msg.sources && msg.sources.length) {
        var box = document.createElement("div");
        box.className = "cl-sources";
        box.innerHTML = "<span>Sources</span>";

        msg.sources.forEach(function (src) {
          if (!/^https?:\/\//i.test(src.url || "")) return;

          var a = document.createElement("a");
          a.href = src.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";

          var host = "";
          try { host = new URL(src.url).hostname.replace(/^www\./, ""); } catch (e) {}

          a.innerHTML = "<b></b><i></i>";
          a.querySelector("b").textContent = src.title || host;
          a.querySelector("i").textContent = host;
          box.appendChild(a);
        });

        var actions = content.querySelector(".message-actions");

        if (actions) content.insertBefore(box, actions);
        else content.appendChild(box);
      }
    });
  }

  if (messages) {
    var msgTimer = null;

    new MutationObserver(function () {
      clearTimeout(msgTimer);
      msgTimer = setTimeout(decorateMessages, 80);
    }).observe(messages, { childList: true, subtree: true });
  }

  /* ================= ACCUEIL : SALUTATION ================= */
  var greeting = null;
  var nameLink = null;

  function refreshGreeting() {
    var welcome = document.querySelector(".welcome");
    if (!welcome) return;

    if (!greeting) {
      greeting = document.createElement("h2");
      greeting.className = "cl-greeting";

      nameLink = document.createElement("button");
      nameLink.type = "button";
      nameLink.className = "cl-name-link";
      nameLink.textContent = "Dites-moi votre prénom";
      nameLink.addEventListener("click", openProfile);

      var sub = welcome.querySelector(".hero-subtitle");

      welcome.insertBefore(greeting, sub || null);
      welcome.insertBefore(nameLink, sub || null);
    }

    var hour = new Date().getHours();
    var hello = hour >= 18 || hour < 4 ? "Bonsoir" : "Bonjour";

    greeting.textContent = S.name ? hello + ", " + S.name : hello;
    nameLink.hidden = !!S.name;
  }

  /* ================= PROFIL (bas du menu) ================= */
  var profile = null;

  function refreshProfile() {
    if (!profile) return;

    profile.querySelector(".cl-avatar").textContent = (S.name || "G").charAt(0).toUpperCase();
    profile.querySelector("b").textContent = S.name || "Mon profil";
  }

  var sidebar = document.querySelector(".sidebar");

  if (sidebar) {
    profile = document.createElement("button");
    profile.type = "button";
    profile.className = "cl-profile";
    profile.innerHTML = '<span class="cl-avatar"></span><span><b></b><small>GILARIS AI</small></span>';

    profile.addEventListener("click", function () {
      var items = [
        { icon: I.gear, label: "Paramètres", run: function () {
            var g = document.querySelector(".settings-orb");
            if (g) g.click();
          } },
        { icon: I.brain, label: "Mémoire", run: openMemory },
        { icon: I.folder, label: "Projets", run: function () { openProjects(); } },
        { icon: I.key, label: "Raccourcis clavier", run: openShortcuts },
        { icon: I.star, label: "Profil", run: openProfile }
      ];

      if (window.GILARIS_EXPORT) {
        items.push({ icon: I.file, label: "Exporter la conversation", run: function () {
          window.GILARIS_EXPORT.markdown();
        } });
      }

      if (typeof window.gilarisLogout === "function") {
        items.push("-", { icon: I.out, label: "Se déconnecter", run: window.gilarisLogout });
      }

      openPop(profile, items, true);
    });

    sidebar.appendChild(profile);
    refreshProfile();

    // Entrées « Rechercher » et « Projets » en haut du menu
    var nav = sidebar.querySelector(".main-nav");

    if (nav) {
      var make = function (iconSvg, label, run) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "nav-item";
        b.innerHTML = iconSvg + "<span></span>";
        b.querySelector("span").textContent = label;
        b.addEventListener("click", run);
        return b;
      };

      nav.insertBefore(make(I.folder, "Projets", function () { openProjects(); }), nav.firstChild);
      nav.insertBefore(make(I.search, "Rechercher", openSearch), nav.firstChild);
    }
  }

  /* ================= RACCOURCIS CLAVIER ================= */
  document.addEventListener("keydown", function (e) {
    var mod = e.ctrlKey || e.metaKey;

    if (e.key === "Escape") {
      closePop();
      if (modal) closeModal();
      return;
    }

    if (!mod) return;

    var k = e.key.toLowerCase();

    if (k === "k" && !e.shiftKey) {
      e.preventDefault();
      openSearch();
    } else if (k === "o" && e.shiftKey) {
      e.preventDefault();
      var a = api();
      if (a && a.newChat) a.newChat();
    } else if (k === "/") {
      e.preventDefault();
      openShortcuts();
    }
  });

  /* ================= BOUCLE LÉGÈRE ================= */
  setInterval(function () {
    refreshStop();
    refreshBanner();
    refreshGreeting();
  }, 400);

  refreshGreeting();
  refreshBanner();
  decorateMessages();
})();