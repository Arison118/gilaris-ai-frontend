// ============================================================
// GILARIS AI — FITAHIRIZANA RESAKA AO AMIN'NY SUPABASE
// Ampidiro aorian'ny gilaris-auth.js, alohan'ny script.js
// ============================================================
(() => {
  "use strict";

  const SUPABASE_URL = "https://kfbxnnzrkhqrndrbxttj.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_Gj7THpzgj2FtbQ6BGQUhow_iqbwz523";
  const KEY = "gilaris_ai_nexus_v2";
  const MAX_BYTES = 4 * 1024 * 1024;

  const nativeFetch = window.fetch.bind(window);
  const origSetItem = Storage.prototype.setItem;

  let ready = false; // tsy alefa any ambony raha tsy vita ny fampitahana voalohany
  let timer = null;
  let retries = 0;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const time = v => Date.parse(v) || 0;

  function userIdFrom(token) {
    try {
      const b = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(b)).sub || null;
    } catch {
      return null;
    }
  }

  function stripImages(state) {
    return {
      ...state,
      sessions: (state.sessions || []).map(s => ({
        ...s,
        messages: (s.messages || []).map(m =>
          m.imageData || m.generatedImage
            ? { ...m, imageData: null, generatedImage: null }
            : m
        )
      }))
    };
  }

  // Fahatsiarovana, paramètres, projet... (avy amin'ny fichier hafa): tahirizina miaraka amin'ny resaka
  const EXTRA_RE = /memoire|memory|projet|project|parametre|settings|prefs|gilaris_features|gilaris_settings/i;
  const EXTRA_SKIP = /admin_session|token|auth|supabase|^sb-|theme|cloud_reload/i;
  const MAX_EXTRA = 200 * 1024;

  function collectExtras() {
    const extras = {};

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k === KEY || !EXTRA_RE.test(k) || EXTRA_SKIP.test(k)) continue;

        const v = localStorage.getItem(k);
        if (typeof v === "string" && v.length <= MAX_EXTRA) extras[k] = v;
      }
    } catch {}

    return extras;
  }

  // Averina ny extras tsy hita eto an-toerana (tsy manoratra ambonin'ny efa ao)
  function restoreExtras(extras) {
    let changed = false;

    Object.keys(extras || {}).forEach(k => {
      if (EXTRA_SKIP.test(k) || k === KEY) return;

      try {
        if (localStorage.getItem(k) === null && typeof extras[k] === "string") {
          origSetItem.call(localStorage, k, extras[k]);
          changed = true;
        }
      } catch {}
    });

    return changed;
  }

  // Fampitahana: ny vaovao indrindra no raisina isaky ny resaka
  function mergeStates(local, cloud) {
    const result = { ...(local || {}), sessions: [...((local && local.sessions) || [])] };
    let changed = false;

    ((cloud && cloud.sessions) || []).forEach(cs => {
      const i = result.sessions.findIndex(s => s.id === cs.id);

      if (i === -1) {
        result.sessions.push(cs);
        changed = true;
      } else if (time(cs.updatedAt) > time(result.sessions[i].updatedAt)) {
        result.sessions[i] = cs;
        changed = true;
      }
    });

    result.sessions.sort((a, b) => time(b.updatedAt) - time(a.updatedAt));

    if (!result.activeId && cloud && cloud.activeId) result.activeId = cloud.activeId;

    return { state: result, changed };
  }

  async function api(path, options, token) {
    return nativeFetch(SUPABASE_URL + "/rest/v1/" + path, {
      ...options,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        ...((options && options.headers) || {})
      }
    });
  }

  async function upload() {
    if (!ready || !window.gilarisGetToken) return;

    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;

      const state = stripImages(JSON.parse(raw));
      if (!state.sessions || !state.sessions.length) return;

      state.extras = collectExtras();

      if (JSON.stringify(state).length > MAX_BYTES) return;

      const token = await window.gilarisGetToken();
      const userId = token && userIdFrom(token);
      if (!userId) return;

      const saved = await api(
        "chat_backups?on_conflict=user_id",
        {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            user_id: userId,
            data: state,
            updated_at: new Date().toISOString()
          })
        },
                token
      );

      if (saved.ok) retries = 0;
    } catch (error) {
      console.warn("Cloud: tsy voatahiry:", error);

      // Andramo indray (hatramin'ny 3 indray mandeha) raha tapaka vetivety ny internet
      if (retries < 3) {
        retries++;
        clearTimeout(timer);
        timer = setTimeout(upload, 15000 * retries);
      }
    }
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(upload, 4000);
  }

  // Raha misy resaka voasoratra ao amin'ny localStorage, alefa any amin'ny Supabase
  Storage.prototype.setItem = function (key, value) {
    origSetItem.apply(this, arguments);
    if (this === window.localStorage && (key === KEY || (EXTRA_RE.test(key) && !EXTRA_SKIP.test(key)))) schedule();
  };

  async function init() {
    let token = null;

    // Miandry ny fidirana admin
    for (let i = 0; i < 120 && !token; i++) {
      token = window.gilarisGetToken ? await window.gilarisGetToken() : null;
      if (!token) await sleep(1500);
    }
    if (!token) return;

    try {
      const response = await api("chat_backups?select=data&limit=1", { method: "GET" }, token);

      if (response.ok) {
        const rows = await response.json();

        if (rows.length && rows[0].data) {
          const local = JSON.parse(localStorage.getItem(KEY) || "null");
          const { state, changed: chatsChanged } = mergeStates(local, rows[0].data);
          const extrasChanged = restoreExtras(rows[0].data.extras);
          const changed = chatsChanged || extrasChanged;

          if (changed && !sessionStorage.getItem("gilaris_cloud_reload")) {
            delete state.extras;
            origSetItem.call(localStorage, KEY, JSON.stringify(state));
            sessionStorage.setItem("gilaris_cloud_reload", "1");
            location.reload();
            return;
          }
        }
      }
    } catch (error) {
      console.warn("Cloud: tsy azo vakina:", error);
    }

    sessionStorage.removeItem("gilaris_cloud_reload");
    ready = true;
    schedule();
  }

  window.gilarisCloudMerge = mergeStates; // ho an'ny fitsapana
  init();
})();