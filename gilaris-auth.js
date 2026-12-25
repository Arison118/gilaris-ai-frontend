// ============================================================
// GILARIS AI — FIDIRANA ADMIN (Supabase Auth)
// Ampidiro alohan'ny script.js
// ============================================================
(() => {
  "use strict";

  const SUPABASE_URL = "https://kfbxnnzrkhqrndrbxttj.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_Gj7THpzgj2FtbQ6BGQUhow_iqbwz523";
  const BACKEND_ORIGIN = "https://gilaris-ai-cloud-v1.arisonwalker41.workers.dev";
  const SESSION_KEY = "gilaris_admin_session_v1";

  const nativeFetch = window.fetch.bind(window);

  // ----------------------------------------------------------
  // Session
  // ----------------------------------------------------------
  function readSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(data) {
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at:
        data.expires_at ||
        Math.floor(Date.now() / 1000) + (data.expires_in || 3600)
    };

    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {}

    return session;
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  async function authRequest(path, body, token) {
    const headers = {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY
    };

    if (token) headers.Authorization = "Bearer " + token;

    const response = await nativeFetch(SUPABASE_URL + path, {
      method: "POST",
      headers,
      body: JSON.stringify(body || {})
    });

    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  }

  async function getValidToken() {
    const session = readSession();
    if (!session || !session.access_token) return null;

    const now = Math.floor(Date.now() / 1000);

    if (session.expires_at - 60 > now) {
      return session.access_token;
    }

    if (!session.refresh_token) {
      clearSession();
      return null;
    }

    try {
      const result = await authRequest(
        "/auth/v1/token?grant_type=refresh_token",
        { refresh_token: session.refresh_token }
      );

      if (!result.ok || !result.data.access_token) {
        clearSession();
        return null;
      }

      return saveSession(result.data).access_token;
    } catch {
      return null;
    }
  }

  // ----------------------------------------------------------
  // Pejy login
  // ----------------------------------------------------------
  let overlay = null;
  let logoutButton = null;

  function buildOverlay() {
    overlay = document.createElement("div");
    overlay.id = "gilaris-login-overlay";
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;display:none;" +
      "align-items:center;justify-content:center;padding:20px;" +
      "background:#0b0d10;font-family:system-ui,-apple-system,Segoe UI,sans-serif;";

    overlay.innerHTML =
      '<form id="gilaris-login-form" autocomplete="on" style="width:100%;max-width:360px;' +
      "background:#15181d;border:1px solid #2a2f37;border-radius:16px;padding:28px;" +
      'color:#e8eaed;box-shadow:0 20px 60px rgba(0,0,0,.5);">' +
      '<h2 style="margin:0 0 6px;font-size:22px;">GILARIS AI</h2>' +
      '<p style="margin:0 0 20px;font-size:14px;color:#9aa0a6;">Fidirana ho an\'ny Admin ihany</p>' +
      '<input id="gilaris-email" type="email" placeholder="Email" required autocomplete="username" ' +
      'style="width:100%;box-sizing:border-box;padding:12px;margin-bottom:12px;border-radius:10px;' +
      'border:1px solid #2a2f37;background:#0b0d10;color:#e8eaed;font-size:16px;">' +
      '<input id="gilaris-password" type="password" placeholder="Teny miafina" required autocomplete="current-password" ' +
      'style="width:100%;box-sizing:border-box;padding:12px;margin-bottom:12px;border-radius:10px;' +
      'border:1px solid #2a2f37;background:#0b0d10;color:#e8eaed;font-size:16px;">' +
      '<div id="gilaris-login-error" style="min-height:20px;margin-bottom:10px;font-size:14px;color:#f28b82;"></div>' +
      '<button id="gilaris-login-btn" type="submit" ' +
      'style="width:100%;padding:12px;border:0;border-radius:10px;background:#1a9d5c;' +
      'color:#fff;font-size:16px;font-weight:600;cursor:pointer;">Hiditra</button>' +
      "</form>";

    document.body.appendChild(overlay);

    overlay
      .querySelector("#gilaris-login-form")
      .addEventListener("submit", onSubmit);
  }

  function showLogin(message) {
    if (!overlay) buildOverlay();

    overlay.style.display = "flex";

    if (logoutButton) logoutButton.style.display = "none";

    const error = overlay.querySelector("#gilaris-login-error");
    error.textContent = message || "";

    setTimeout(() => {
      const email = overlay.querySelector("#gilaris-email");
      if (email) email.focus();
    }, 50);
  }

  function hideLogin() {
    if (overlay) overlay.style.display = "none";
    showLogoutButton();
  }

  async function onSubmit(event) {
    event.preventDefault();

    const email = overlay.querySelector("#gilaris-email").value.trim();
    const passwordInput = overlay.querySelector("#gilaris-password");
    const button = overlay.querySelector("#gilaris-login-btn");
    const error = overlay.querySelector("#gilaris-login-error");

    error.textContent = "";
    button.disabled = true;
    button.textContent = "Miandry...";

    try {
      const result = await authRequest(
        "/auth/v1/token?grant_type=password",
        { email, password: passwordInput.value }
      );

      if (!result.ok || !result.data.access_token) {
        error.textContent = "Diso ny email na ny teny miafina.";
        return;
      }

      saveSession(result.data);
      passwordInput.value = "";
      hideLogin();
    } catch {
      error.textContent = "Tsy tafiditra ny tambajotra. Andramo indray.";
    } finally {
      button.disabled = false;
      button.textContent = "Hiditra";
    }
  }

  // ----------------------------------------------------------
  // Bokotra "Hivoaka"
  // ----------------------------------------------------------
  function showLogoutButton() {
    if (!logoutButton) {
      logoutButton = document.createElement("button");
      logoutButton.type = "button";
      logoutButton.textContent = "Hivoaka";
      logoutButton.style.cssText =
        "position:fixed;left:10px;bottom:10px;z-index:2147483000;" +
        "padding:6px 12px;border-radius:8px;border:1px solid #2a2f37;" +
        "background:rgba(21,24,29,.85);color:#9aa0a6;font-size:12px;cursor:pointer;";
      logoutButton.addEventListener("click", logout);
      document.documentElement.appendChild(logoutButton);
    }

    logoutButton.style.display = "block";
  }

  async function logout() {
    const session = readSession();
    clearSession();

    if (session && session.access_token) {
      try {
        await authRequest("/auth/v1/logout", {}, session.access_token);
      } catch {}
    }

    showLogin("Nivoaka ianao.");
  }

  window.gilarisLogout = logout;
  window.gilarisGetToken = getValidToken;

  // ----------------------------------------------------------
  // fetch: manampy token ho azy amin'ny fangatahana mankany amin'ny worker
  // ----------------------------------------------------------
  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";

    if (!url.startsWith(BACKEND_ORIGIN)) {
      return nativeFetch(input, init);
    }

    const token = await getValidToken();

    if (!token) {
      showLogin("Mila miditra aloha ianao.");
      throw new Error("Mila miditra aloha ianao.");
    }

    const options = Object.assign({}, init || {});
    const headers = new Headers(
      options.headers || (input instanceof Request ? input.headers : undefined)
    );

    headers.set("Authorization", "Bearer " + token);
    options.headers = headers;

    const response = await nativeFetch(input, options);

    if (response.status === 401 || response.status === 403) {
      clearSession();
      showLogin("Mila miditra indray ianao.");
    }

    return response;
  };

  // ----------------------------------------------------------
  // Fanombohana
  // ----------------------------------------------------------
  async function start() {
    buildOverlay();

    // Afenina ny tranokala mandra-pahamarinana ny session
    overlay.style.display = "flex";

    const token = await getValidToken();

    if (token) {
      hideLogin();
    } else {
      showLogin("");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();