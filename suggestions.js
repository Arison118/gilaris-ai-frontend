/* GILARIS AI — Suggestions de suite eo ambanin'ny valiny farany */
(function () {
  "use strict";

  var messages = document.getElementById("messages");
  if (!messages) return;

  var css = [
    ".suggestions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;",
    "padding-top:12px;border-top:1px solid rgba(255,255,255,.08)}",
    ".suggest-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;",
    "padding:8px 13px;border:0;border-radius:999px;cursor:pointer;text-align:left;",
    "font-family:Inter,system-ui,sans-serif!important;font-size:13.5px;",
    "line-height:1.3;color:#cfeeff;background:rgba(79,216,255,.10);",
    "box-shadow:inset 0 0 0 1px rgba(79,216,255,.38);",
    "transition:background .2s ease,transform .15s ease}",
    ".suggest-chip:active{transform:scale(.97);background:rgba(79,216,255,.22)}",
    ".suggest-chip svg{flex:0 0 auto;width:14px;height:14px;color:#ff6ac1}",
    "body.light-theme .suggest-chip{color:#0b4a63;background:rgba(11,127,166,.08);",
    "box-shadow:inset 0 0 0 1px rgba(11,127,166,.35)}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var SPARK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>';

  var TEXTS = {
    mg: {
      example: "Omeo ohatra hafa",
      simpler: "Hazavao tsotra kokoa",
      summary: "Fintino amin'ny teboka 3",
      exercise: "Omeo fanazaran-tena kely",
      explainCode: "Hazavao isaky ny andalana ity code ity",
      comments: "Ampio fanamarihana (commentaires) ao anaty code",
      improve: "Omeo version tsara kokoa",
      addCss: "Ampio CSS hanatsara ny endriny",
      addJs: "Ampio JavaScript mba hampihetsika azy"
    },
    fr: {
      example: "Donne un autre exemple",
      simpler: "Explique plus simplement",
      summary: "Résume en 3 points",
      exercise: "Donne-moi un petit exercice",
      explainCode: "Explique ce code ligne par ligne",
      comments: "Ajoute des commentaires au code",
      improve: "Propose une version améliorée",
      addCss: "Ajoute du CSS pour l'embellir",
      addJs: "Ajoute du JavaScript pour le rendre interactif"
    },
    en: {
      example: "Give another example",
      simpler: "Explain it more simply",
      summary: "Summarize in 3 points",
      exercise: "Give me a small exercise",
      explainCode: "Explain this code line by line",
      comments: "Add comments to the code",
      improve: "Suggest an improved version",
      addCss: "Add CSS to style it",
      addJs: "Add JavaScript to make it interactive"
    }
  };

  // Fiteny : safidin'ny mpampiasa, na ho azy araka ny soratra
  function pickLang(text) {
    var pref = (window.GILARIS_SETTINGS || {}).lang;

    if (pref === "mg" || pref === "fr" || pref === "en") return pref;

    var t = " " + String(text).toLowerCase() + " ";

    var mg = (t.match(/ (ny|sy|ary|dia|amin['’]ny|izay|ireo|ity|io|fa|no|ao|izany) /g) || []).length;
    var fr = (t.match(/ (le|la|les|des|un|une|et|est|pour|dans|que|qui|vous|avec) /g) || []).length;
    var en = (t.match(/ (the|and|is|are|for|with|that|this|you|to|of) /g) || []).length;

    if (mg > 2 && mg >= fr && mg >= en) return "mg";
    if (en > fr) return "en";

    return "fr";
  }

  function blockLabels(row) {
    var labels = [];

    row.querySelectorAll(".code-block").forEach(function (b) {
      var span = b.querySelector(".code-header > span");
      labels.push(span ? span.textContent.trim().toLowerCase() : "");
    });

    return labels;
  }

  function choose(row, text) {
    var t = TEXTS[pickLang(text)];
    var labels = blockLabels(row);
    var out = [];

    if (labels.length) {
      var hasHtml = labels.indexOf("html") !== -1;
      var hasCss = labels.indexOf("css") !== -1;
      var hasJs = labels.indexOf("js") !== -1 ||
        labels.indexOf("javascript") !== -1;

      out.push(t.explainCode);
      out.push(hasHtml && !hasCss ? t.addCss : t.comments);
      out.push(hasHtml && !hasJs ? t.addJs : t.improve);

    } else {
      out.push(t.example, t.simpler);
      out.push(text.length > 700 ? t.summary : t.exercise);
    }

    return out
      .filter(function (v, i) { return out.indexOf(v) === i; })
      .slice(0, 3);
  }

  function decorate() {
    // Tsy ampiana raha mbola mivoaka par litera ny valiny
    if (messages.querySelector(".is-streaming")) return;

    var rows = messages.querySelectorAll(".message-row");
    var lastRow = rows.length ? rows[rows.length - 1] : null;

    // Fafana ny suggestions ao amin'ny andalana tsy farany
    messages.querySelectorAll(".suggestions").forEach(function (s) {
      if (!lastRow || !lastRow.contains(s)) s.remove();
    });

    if (!lastRow || !lastRow.classList.contains("assistant")) return;

    var content = lastRow.querySelector(".message-content");

    if (!content || content.querySelector(".suggestions")) return;

    var text = (content.textContent || "").trim();

    // Tsy asiana amin'ny hafatra diso
    if (!text || /^⚠/.test(text)) return;

    var items = choose(lastRow, text);
    if (!items.length) return;

    var wrap = document.createElement("div");
    wrap.className = "suggestions";

    items.forEach(function (label) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "suggest-chip";
      btn.setAttribute("data-text", label);
      btn.innerHTML = SPARK + "<span></span>";
      btn.lastChild.textContent = label;

      wrap.appendChild(btn);
    });

    content.appendChild(wrap);
  }

  messages.addEventListener("click", function (event) {
    var chip = event.target.closest(".suggest-chip");
    if (!chip) return;

    var a = window.GILARIS_API;
    var text = chip.getAttribute("data-text");

    if (!a || !a.sendText || !text) return;
    if (a.isBusy && a.isBusy()) return;

    a.sendText(text);
  });

  var timer = null;

  new MutationObserver(function () {
    clearTimeout(timer);
    timer = setTimeout(decorate, 100);
  }).observe(messages, { childList: true, subtree: true });

  decorate();
})();