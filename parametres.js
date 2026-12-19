/* GILARIS AI — Paramètres : langue, style, taille du texte, voix, données */
(function () {
  "use strict";

  var KEY = "gilaris_settings_v1";

  var DEFAULTS = {
    lang: "auto",
    persona: "standard",
    custom: "",
    extra: "",
    size: "normal",
    voiceURI: "",
    rate: 1
  };

  var SIZES = { small: 13.5, normal: 15, large: 17, xlarge: 19 };

  var PERSONAS = {
    standard: "",
    teacher: "Adopte le rôle d'un enseignant patient : explique pas à pas, avec des exemples simples et des analogies",
    dev: "Adopte le rôle d'un développeur senior : donne du code propre et commenté, puis explique brièvement les choix",
    concise: "Réponds de façon courte et directe, sans introduction ni conclusion inutiles",
    creative: "Sois créatif et inspirant, propose plusieurs idées originales"
  };

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "null");

      if (raw && typeof raw === "object") {
        return Object.assign({}, DEFAULTS, raw);
      }
    } catch (e) {}

    return Object.assign({}, DEFAULTS);
  }

  var state = load();

  // Ny script.js no mamaky an'io (fiteny, style, feo, hafainganana)
  window.GILARIS_SETTINGS = state;

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {}
  }

  // Manambatra ny persona + ny instructions manokana ho soratra tokana
  function rebuildExtra() {
    var parts = [];

    var p = PERSONAS[state.persona];
    if (p) parts.push(p);

    var c = String(state.custom || "").replace(/\s+/g, " ").trim();
    if (c) parts.push("Préférences de l'utilisateur : " + c);

    state.extra = parts.join(". ");
  }

  rebuildExtra();

  // ---------- CSS ----------
  var css = [
    "body .message-row:not(.user) .message-content{font-size:var(--g-msg-size,17px)!important}",
    "body .message-row.user .message-content{font-size:calc(var(--g-msg-size,17px) - 1px)!important}",
    "body.gset-open{overflow:hidden}",
    ".sidebar-head .head-actions{display:flex;align-items:center;gap:10px}",
    ".gset-backdrop{position:fixed;inset:0;z-index:100001;display:flex;",
    "align-items:flex-end;justify-content:center;background:rgba(0,0,0,.62);",
    "backdrop-filter:blur(4px)}",
    ".gset{width:100%;max-width:520px;max-height:88vh;display:flex;",
    "flex-direction:column;border-radius:26px 26px 0 0;color:#e6f7ff;",
    "background:linear-gradient(160deg,#0b1a3d,#060d24);",
    "box-shadow:0 -10px 50px rgba(0,240,255,.18),inset 0 1px 0 rgba(0,240,255,.35)}",
    ".gset-head{display:flex;align-items:center;justify-content:space-between;",
    "padding:16px 18px 10px}",
    ".gset-head strong{font-size:18px;letter-spacing:.04em}",
    ".gset-x{display:grid;place-items:center;width:38px;height:38px;padding:0;",
    "border:0;border-radius:50%;color:#ff8ae8;cursor:pointer;",
    "background:radial-gradient(circle at 30% 24%,rgba(255,255,255,.3),transparent 36%),",
    "radial-gradient(circle at 50% 62%,rgba(255,61,242,.3),rgba(4,10,30,.9) 74%);",
    "box-shadow:0 0 14px rgba(255,61,242,.4)}",
    ".gset-x svg{width:18px;height:18px}",
    ".gset-body{overflow:auto;padding:4px 18px calc(22px + env(safe-area-inset-bottom))}",
    ".gset-group{padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08)}",
    ".gset-group h3{margin:0 0 4px;font-size:15px;color:#4fd8ff}",
    ".gset-hint{margin:0 0 10px;font-size:12.5px;color:#9db4d6;line-height:1.4}",
    ".gset-chips{display:flex;flex-wrap:wrap;gap:8px}",
    ".gset-chip{padding:9px 14px;border:0;border-radius:999px;cursor:pointer;",
    "background:rgba(255,255,255,.08);color:inherit;font-size:14px}",
    ".gset-chip.is-on{color:#02101c;font-weight:600;",
    "background:linear-gradient(135deg,#00f0ff,#8b5cff 70%,#ff3df2);",
    "box-shadow:0 0 16px rgba(0,240,255,.4)}",
    ".gset-sample{margin:12px 0 0;font-family:'Source Serif 4',Georgia,serif;",
    "font-size:var(--g-msg-size,17px);line-height:1.5;color:#f0eee6}",
    ".gset select,.gset textarea{width:100%;padding:11px 12px;border:0;",
    "border-radius:12px;background:rgba(255,255,255,.08);color:inherit;font-size:14px}",
    ".gset textarea{margin-top:12px;resize:vertical;line-height:1.4;font-family:inherit}",
    ".gset textarea::placeholder{color:#7c95bb}",
    ".gset-count{margin-top:4px;text-align:right;font-size:11.5px;color:#7c95bb}",
    ".gset select option{color:#111}",
    ".gset-row{display:flex;align-items:center;justify-content:space-between;",
    "margin:12px 0 6px;font-size:14px}",
    ".gset input[type=range]{width:100%;accent-color:#4fd8ff}",
    ".gset-btn{margin:10px 8px 0 0;padding:10px 16px;border:0;border-radius:999px;",
    "cursor:pointer;color:#e6f7ff;font-size:14px;font-weight:500;",
    "background:rgba(79,216,255,.16);box-shadow:inset 0 0 0 1px rgba(79,216,255,.45)}",
    ".gset-btn.danger{color:#ffb3ef;background:rgba(255,61,242,.14);",
    "box-shadow:inset 0 0 0 1px rgba(255,61,242,.45)}",
    ".gset-about{margin:16px 0 0;text-align:center;font-size:12px;color:#7c95bb}",
    ".gset [hidden]{display:none!important}",
    "body.light-theme .gset{color:#1f1e1d;background:linear-gradient(160deg,#fff,#eaf1ff)}",
    "body.light-theme .gset-chip,body.light-theme .gset select,",
    "body.light-theme .gset textarea{background:rgba(0,0,0,.07)}",
    "body.light-theme .gset-sample{color:#1f1e1d}",
    "body.light-theme .gset-group h3{color:#0b7fa6}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  function icon(path) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + path + "</svg>";
  }

  var TUNE = icon(
    '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/>' +
    '<circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/>' +
    '<circle cx="18" cy="18" r="2"/>'
  );

  var CLOSE = icon('<path d="m6 6 12 12M18 6 6 18"/>');

  // ---------- Applique ----------
  function apply() {
    var px = SIZES[state.size] || 17;
    document.documentElement.style.setProperty("--g-msg-size", px + "px");
  }

  apply();

  // ---------- Panneau ----------
  function chips(key, items) {
    return '<div class="gset-chips" data-key="' + key + '">' +
      items.map(function (it) {
        return '<button type="button" class="gset-chip" data-val="' +
          it[0] + '">' + it[1] + "</button>";
      }).join("") + "</div>";
  }

  var PANEL = [
    '<section class="gset" role="dialog" aria-modal="true" aria-label="Paramètres">',
    '<header class="gset-head"><strong>Paramètres</strong>',
    '<button type="button" class="gset-x" data-act="close" aria-label="Fermer">',
    CLOSE, "</button></header>",
    '<div class="gset-body">',

    '<div class="gset-group"><h3>Langue des réponses</h3>',
    '<p class="gset-hint">« Auto » : GILARIS AI répond dans la langue de votre message.</p>',
    chips("lang", [
      ["auto", "Auto"], ["mg", "Malagasy"], ["fr", "Français"], ["en", "English"]
    ]),
    "</div>",

    '<div class="gset-group"><h3>Style de réponse</h3>',
    '<p class="gset-hint">Choisissez comment GILARIS AI doit vous répondre.</p>',
    chips("persona", [
      ["standard", "Standard"], ["teacher", "Enseignant"],
      ["dev", "Développeur"], ["concise", "Concis"], ["creative", "Créatif"]
    ]),
    '<textarea id="gsetCustom" rows="3" maxlength="400" ',
    'placeholder="Instructions personnalisées. Ex : Je suis étudiant à Madagascar, ',
    'explique-moi simplement avec des exemples HTML/CSS/JS."></textarea>',
    '<div class="gset-count" id="gsetCount"></div>',
    "</div>",

    '<div class="gset-group"><h3>Taille du texte</h3>',
    chips("size", [
      ["small", "Petit"], ["normal", "Normal"],
      ["large", "Grand"], ["xlarge", "Très grand"]
    ]),
    '<p class="gset-sample">Voici un exemple de texte de réponse.</p>',
    "</div>",

    '<div class="gset-group"><h3>Lecture vocale</h3>',
    '<select id="gsetVoice" aria-label="Voix"></select>',
    '<div class="gset-row"><span>Vitesse</span><span id="gsetRateVal"></span></div>',
    '<input type="range" id="gsetRate" min="0.7" max="1.4" step="0.1">',
    '<button type="button" class="gset-btn" data-act="test">Tester la voix</button>',
    "</div>",

    '<div class="gset-group" id="gsetInstall" hidden><h3>Application</h3>',
    '<p class="gset-hint">Installez GILARIS AI sur votre écran d\'accueil.</p>',
    '<button type="button" class="gset-btn" data-act="install">Installer l\'application</button>',
    "</div>",

    '<div class="gset-group"><h3>Données</h3>',
    '<button type="button" class="gset-btn" data-act="export-md">Exporter cette conversation (.md)</button>',
    '<button type="button" class="gset-btn" data-act="export-json">Exporter tout l\'historique (.json)</button>',
    '<button type="button" class="gset-btn danger" data-act="clear">Effacer les conversations</button>',
    '<button type="button" class="gset-btn" data-act="reset">Réinitialiser les paramètres</button>',
    "</div>",

    '<p class="gset-about">GILARIS AI · NEXUS V2.0 · ARISONTECH</p>',
    "</div></section>"
  ].join("");

  var overlay = null;

  function fillVoices() {
    var sel = overlay && overlay.querySelector("#gsetVoice");
    if (!sel) return;

    var synth = window.speechSynthesis;
    var voices = synth && synth.getVoices ? synth.getVoices() : [];

    sel.innerHTML = "";
    sel.add(new Option("Automatique (français)", ""));

    voices.slice().sort(function (a, b) {
      var fa = /^fr/i.test(a.lang) ? 0 : 1;
      var fb = /^fr/i.test(b.lang) ? 0 : 1;

      return fa - fb || a.name.localeCompare(b.name);
    }).forEach(function (v) {
      sel.add(new Option(v.name + " (" + v.lang + ")", v.voiceURI));
    });

    sel.value = state.voiceURI || "";
    if (sel.value !== (state.voiceURI || "")) sel.value = "";
  }

  if (window.speechSynthesis && window.speechSynthesis.addEventListener) {
    window.speechSynthesis.addEventListener("voiceschanged", function () {
      if (overlay) fillVoices();
    });
  }

  function refresh() {
    if (!overlay) return;

    overlay.querySelectorAll(".gset-chips").forEach(function (group) {
      var key = group.getAttribute("data-key");

      group.querySelectorAll(".gset-chip").forEach(function (chip) {
        chip.classList.toggle(
          "is-on",
          chip.getAttribute("data-val") === String(state[key])
        );
      });
    });

    var rate = overlay.querySelector("#gsetRate");
    if (rate) rate.value = state.rate;

    var val = overlay.querySelector("#gsetRateVal");
    if (val) val.textContent = "×" + Number(state.rate).toFixed(1);

    var area = overlay.querySelector("#gsetCustom");

    if (area && document.activeElement !== area) {
      area.value = state.custom || "";
    }

    var count = overlay.querySelector("#gsetCount");

    if (count) {
      count.textContent = String((state.custom || "").length) + " / 400";
    }
  }

  function testVoice() {
    var synth = window.speechSynthesis;

    if (!synth || typeof SpeechSynthesisUtterance === "undefined") return;

    synth.cancel();

    var u = new SpeechSynthesisUtterance("Bonjour, je suis GILARIS AI.");

    var v = (synth.getVoices() || []).find(function (x) {
      return x.voiceURI === state.voiceURI;
    });

    u.lang = v ? v.lang : "fr-FR";
    if (v) u.voice = v;
    u.rate = Number(state.rate) || 1;

    synth.speak(u);
  }

  function close() {
    if (!overlay) return;

    overlay.remove();
    overlay = null;
    document.body.classList.remove("gset-open");
  }

  function onClick(event) {
    var t = event.target;

    if (t === overlay) {
      close();
      return;
    }

    var chip = t.closest(".gset-chip");

    if (chip) {
      var key = chip.parentNode.getAttribute("data-key");
      state[key] = chip.getAttribute("data-val");

      if (key === "persona") rebuildExtra();

      save();
      apply();
      refresh();
      return;
    }

    var act = t.closest("[data-act]");
    if (!act) return;

    var name = act.getAttribute("data-act");

    if (name === "close") {
      close();

    } else if (name === "test") {
      testVoice();

    } else if (name === "install") {
      if (window.GILARIS_PWA && window.GILARIS_PWA.install) {
        window.GILARIS_PWA.install().then(function () {
          var box = overlay && overlay.querySelector("#gsetInstall");
          if (box) box.hidden = true;
        });
      }

    } else if (name === "export-md") {
      if (window.GILARIS_EXPORT) window.GILARIS_EXPORT.markdown();

    } else if (name === "export-json") {
      if (window.GILARIS_EXPORT) window.GILARIS_EXPORT.json();

    } else if (name === "clear") {
      close();

      if (window.GILARIS_API && window.GILARIS_API.clearHistory) {
        window.GILARIS_API.clearHistory();
      }

    } else if (name === "reset") {
      Object.assign(state, DEFAULTS);

      rebuildExtra();
      save();
      apply();
      fillVoices();
      refresh();
    }
  }

  function open() {
    close();

    overlay = document.createElement("div");
    overlay.className = "gset-backdrop";
    overlay.innerHTML = PANEL;

    document.body.appendChild(overlay);
    document.body.classList.add("gset-open");

    var canInstall = window.GILARIS_PWA &&
      window.GILARIS_PWA.canInstall &&
      window.GILARIS_PWA.canInstall();

    overlay.querySelector("#gsetInstall").hidden = !canInstall;

    fillVoices();
    refresh();

    overlay.addEventListener("click", onClick);

    overlay.addEventListener("input", function (e) {
      if (e.target.id === "gsetRate") {
        state.rate = Number(e.target.value);
        save();
        refresh();

      } else if (e.target.id === "gsetCustom") {
        state.custom = String(e.target.value).slice(0, 400);

        rebuildExtra();
        save();

        var count = overlay.querySelector("#gsetCount");

        if (count) {
          count.textContent = String(state.custom.length) + " / 400";
        }
      }
    });

    overlay.addEventListener("change", function (e) {
      if (e.target.id === "gsetVoice") {
        state.voiceURI = e.target.value;
        save();
      }
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") close();
  });

  // ---------- Bouton orbe ao amin'ny loha-sidebar ----------
  var head = document.querySelector(".sidebar-head");
  var closeBtn = document.getElementById("closeSidebar");

  if (head) {
    var actions = document.createElement("div");
    actions.className = "head-actions";

    var gear = document.createElement("button");
    gear.type = "button";
    gear.className = "icon-button settings-orb";
    gear.title = "Paramètres";
    gear.setAttribute("aria-label", "Paramètres");
    gear.innerHTML = TUNE;

    head.appendChild(actions);
    actions.appendChild(gear);

    // Afindra ao anaty andiany ny bouton X (mijanona mandeha ny asany)
    if (closeBtn) actions.appendChild(closeBtn);

    gear.addEventListener("click", open);
  }
})();