// ============================================================
// GILARIS AI — SATAN'NY AI (quota, token, AI mihantona)
// Ampidiro aorian'ny gilaris-auth.js
// ============================================================
(() => {
  "use strict";

  console.log("gilaris-status.js: voakarakara");

  const BACKEND = "https://gilaris-ai-cloud-v1.arisonwalker41.workers.dev";

  let button = null;
  let panel = null;

  const esc = v =>
    String(v == null ? "" : v).replace(/[&<>"']/g, c => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));

  const num = v => Number(v || 0).toLocaleString("fr-FR");

  async function get(path) {
    try {
      const response = await window.fetch(BACKEND + path, { method: "GET" });
      const data = await response.json().catch(() => ({}));
      return response.ok ? data : { error: data.error || "Erreur " + response.status };
    } catch (error) {
      return { error: error.message || "Tsy tafiditra" };
    }
  }

  function row(label, value) {
    return (
      '<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;' +
      'border-bottom:1px solid #2a2f37;"><span style="color:#9aa0a6;">' +
      esc(label) + "</span><b>" + value + "</b></div>"
    );
  }

  function render(quota, usage, providers) {
    let html = "";

    // Quota 24 ora
    html += '<h3 style="margin:14px 0 6px;font-size:15px;">Quota 24 ora</h3>';
    if (quota.error) {
      html += '<p style="color:#f28b82;">' + esc(quota.error) + "</p>";
    } else {
      const q = quota.quota || {};
      html +=
        row("Nampiasaina", num(q.used) + " / " + num(q.limit)) +
        row("Mbola ambiny", num(q.remaining)) +
        row("Eo am-pamaliana", num(q.pending));
    }

    // Token 24 ora
    html += '<h3 style="margin:14px 0 6px;font-size:15px;">Token 24 ora</h3>';
    if (usage.error) {
      html += '<p style="color:#f28b82;">' + esc(usage.error) + "</p>";
    } else {
      const s = (usage.usage && usage.usage.summary) || {};
      html +=
        row("Fangatahana", num(s.requests)) +
        row("Antso Groq", num(s.groq_api_calls)) +
        row("Token mivoaka sy miditra", num(s.total_tokens));
    }

    // AI
    html += '<h3 style="margin:14px 0 6px;font-size:15px;">AI</h3>';
    if (providers.error) {
      html += '<p style="color:#f28b82;">' + esc(providers.error) + "</p>";
    } else {
      const list = providers.providers || {};

      Object.keys(list).forEach(name => {
        const p = list[name];
        let state = "✅ Mandeha";
        let color = "#81c995";

        if (!p.configured) {
          state = "⚪ Tsy misy key";
          color = "#9aa0a6";
        } else if (p.cooldown_seconds > 0) {
          state = "⏳ Miandry " + p.cooldown_seconds + " s";
          color = "#fdd663";
        }

        html +=
          '<div style="padding:8px 0;border-bottom:1px solid #2a2f37;">' +
          '<div style="display:flex;justify-content:space-between;">' +
          "<b>" + esc(name) + '</b><span style="color:' + color + ';">' + state + "</span></div>" +
          (p.last_error
            ? '<div style="font-size:12px;color:#9aa0a6;margin-top:4px;word-break:break-word;">' +
              "Erreur farany: " + esc(String(p.last_error).slice(0, 160)) + "</div>"
            : "") +
          "</div>";
      });

      html +=
        '<p style="font-size:12px;color:#9aa0a6;margin-top:10px;">' +
        "Fanamarihana: ny fandrasana (⏳) dia voatahiry vetivety ao amin'ny worker, ka mety tsy hita foana." +
        " Ny quota Groq marina dia jereo ao amin'ny console.groq.com.</p>";
    }

    return html;
  }

  async function open() {
    if (!panel) {
      panel = document.createElement("div");
      panel.style.cssText =
        "position:fixed;inset:0;z-index:2147483200;display:none;align-items:center;" +
        "justify-content:center;padding:16px;background:rgba(0,0,0,.65);" +
        "font-family:system-ui,-apple-system,Segoe UI,sans-serif;";

      panel.innerHTML =
        '<div style="width:100%;max-width:420px;max-height:85vh;overflow:auto;' +
        'background:#15181d;border:1px solid #2a2f37;border-radius:16px;padding:18px;color:#e8eaed;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<h2 style="margin:0;font-size:18px;">Satan\'ny AI</h2>' +
        '<button type="button" data-close style="border:0;background:none;color:#9aa0a6;font-size:22px;cursor:pointer;">✕</button>' +
        '</div><div data-body style="margin-top:6px;">Miandry...</div>' +
        '<button type="button" data-refresh style="margin-top:14px;width:100%;padding:10px;border-radius:10px;' +
        'border:1px solid #2a2f37;background:#0b0d10;color:#e8eaed;cursor:pointer;">Havaozina</button></div>';

      panel.addEventListener("click", event => {
        if (event.target === panel || event.target.closest("[data-close]")) {
          panel.style.display = "none";
        } else if (event.target.closest("[data-refresh]")) {
          load();
        }
      });

      document.body.appendChild(panel);
    }

    panel.style.display = "flex";
    load();
  }

  async function load() {
    const body = panel.querySelector("[data-body]");
    body.textContent = "Miandry...";

    const [quota, usage, providers] = await Promise.all([
      get("/api/quota"),
      get("/api/usage"),
      get("/api/providers")
    ]);

    body.innerHTML = render(quota, usage, providers);
  }

  function addButton() {
    button = document.createElement("button");
    button.type = "button";
    button.textContent = "📊 AI";
    button.style.cssText =
      "position:fixed!important;right:10px!important;bottom:200px!important;" +
      "z-index:2147483000!important;display:block!important;visibility:visible!important;" +
      "opacity:1!important;pointer-events:auto!important;transform:none!important;" +
      "padding:8px 14px;border-radius:10px;border:1px solid #2a2f37;" +
      "background:rgba(21,24,29,.92);color:#e8eaed;font-size:13px;cursor:pointer;";
    button.addEventListener("click", open);

    // Atao amin'ny <html> mba tsy ho voakasik'ny CSS ao amin'ny <body>
    document.documentElement.appendChild(button);

    // Fanamarinana: miseho ao amin'ny Diagnostic
    setTimeout(() => {
      try {
        const r = button.getBoundingClientRect();
        const s = getComputedStyle(button);
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);

          console.log(
          "gilaris-status.js: bokotra nampiana | " +
            JSON.stringify({
              x: Math.round(r.left),
              y: Math.round(r.top),
              w: Math.round(r.width),
              h: Math.round(r.height),
              display: s.display,
              visibility: s.visibility,
              opacity: s.opacity,
              eo_ambony: top ? top.tagName + (top.id ? "#" + top.id : "") + (top.className ? "." + String(top.className).slice(0, 40) : "") : null,
              viewport: window.innerWidth + "x" + window.innerHeight
            })
        );
      } catch (error) {
      console.error("gilaris-status.js: " + error.message);
      }
    }, 1500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", addButton);
  } else {
    addButton();
  }
})();