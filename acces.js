/* GILARIS AI — Code fidirana (ACCESS_CODE) ho an'ny back-end
   À charger AVANT script.js dans index.html.
   Mampiditra ny header X-Gilaris-Key amin'ny fangatahana rehetra mankany amin'ny Worker. */
(function () {
  "use strict";

  var BACKEND = "https://gilaris-ai-cloud-v1.arisonwalker41.workers.dev/";
  var STORE = "gilaris_access_key_v1";

  var nativeFetch = window.fetch.bind(window);

    // Litera sy isa sy marika ASCII fotsiny no azo ampiasaina (header HTTP)
  function validKey(v) {
    return /^[\x21-\x7E]+$/.test(String(v || ""));
  }

  function readKey() {
    var v = "";

    try { v = localStorage.getItem(STORE) || ""; } catch (e) {}

    if (v && !validKey(v)) {
      try { localStorage.removeItem(STORE); } catch (e) {}
      return "";
    }

    return v;
  }

  function saveKey(value) {
    try { localStorage.setItem(STORE, value); } catch (e) {}
  }

  function forgetKey() {
    try { localStorage.removeItem(STORE); } catch (e) {}
  }

  var css = [
    ".gacc-back{position:fixed;inset:0;z-index:100005;display:flex;",
    "align-items:center;justify-content:center;padding:20px;",
    "background:rgba(2,6,21,.84)}",
    ".gacc,.gacc *{font-family:'Source Serif 4','Source Serif Pro',Charter,",
    "'Iowan Old Style',Georgia,serif}",
    ".gacc{width:100%;max-width:380px;padding:24px 22px 22px;",
    "border-radius:24px;text-align:center;color:#f0eee6;",
    "background:linear-gradient(160deg,#0b1a3d,#060d24);",
    "box-shadow:0 0 44px rgba(0,240,255,.25),inset 0 1px 0 rgba(0,240,255,.35)}",
    ".gacc-photo{width:112px;height:112px;margin:0 auto 14px;padding:3px;",
    "border-radius:50%;box-sizing:border-box;",
    "background:conic-gradient(from 0deg,#00f0ff,#8b5cff,#ff3df2,#00f0ff);",
    "box-shadow:0 0 26px rgba(0,240,255,.45)}",
    ".gacc-photo img{display:block;width:100%;height:100%;border-radius:50%;",
    "object-fit:cover;object-position:50% 10%;border:3px solid #060d24;",
    "box-sizing:border-box;background:#0b1a3d}",
    ".gacc h2{margin:0 0 8px;font-size:23px;font-weight:600;line-height:1.3;",
    "letter-spacing:0;color:#f0eee6}",
    ".gacc p{margin:0 0 16px;font-size:16px;line-height:1.6;color:#a8a69d}",
    ".gacc input{width:100%;box-sizing:border-box;padding:13px 15px;border:0;",
    "border-radius:14px;font-size:17px;text-align:center;color:#f0eee6;",
    "background:rgba(255,255,255,.09);outline:0}",
    ".gacc input::placeholder{color:#7d7b73}",
    ".gacc-err{min-height:20px;margin:8px 0 0;font-size:15px;color:#ff8ae8}",
    ".gacc-row{display:flex;gap:10px;margin-top:12px}",
    ".gacc button{flex:1;padding:13px;border:0;border-radius:999px;",
    "font-size:16px;font-weight:600;cursor:pointer;color:#f0eee6;",
    "background:rgba(255,255,255,.10)}",
    ".gacc button.ok{color:#02101c;",
    "background:linear-gradient(135deg,#00f0ff,#8b5cff 70%,#ff3df2)}"
  ].join("");

  var styled = false;
  var pending = null;

  // Mampiseho ny fanontaniana ; averina ny code, na "" raha foanana
  function askKey(errorText) {
    if (pending) return pending;

    if (!styled) {
      var st = document.createElement("style");
      st.textContent = css;
      document.head.appendChild(st);
      styled = true;
    }

    pending = new Promise(function (resolve) {
      function mount() {
        var back = document.createElement("div");
        back.className = "gacc-back";

        back.innerHTML =
          '<div class="gacc" role="dialog" aria-modal="true">' +
          '<div class="gacc-photo"><img src="assets/arison-hero-portrait.webp" ' +
          'alt="" onerror="this.parentNode.style.display=\'none\'"></div>' +
          "<h2>Code d'accès</h2>" +
          "<p>Ampidiro ny code fidirana mba hampiasana GILARIS AI.</p>" +
          '<input type="password" autocomplete="off" autocapitalize="off" ' +
          'spellcheck="false" placeholder="Code d\'accès">' +
          '<div class="gacc-err"></div>' +
          '<div class="gacc-row">' +
          '<button type="button" data-a="no">Annuler</button>' +
          '<button type="button" class="ok" data-a="ok">Valider</button>' +
          "</div></div>";

        var input = back.querySelector("input");
        var err = back.querySelector(".gacc-err");
        err.textContent = errorText || "";

        function done(value) {
          back.remove();
          pending = null;
          resolve(value);
        }

        back.addEventListener("click", function (e) {
          var b = e.target.closest("[data-a]");
          if (!b) return;

          if (b.getAttribute("data-a") === "no") {
            done("");
          } else if (!input.value.trim()) {
            err.textContent = "Soraty ny code.";
          } else if (!validKey(input.value.trim())) {
            err.textContent =
              "Litera sy isa fotsiny (tsy misy accent na marika manokana).";
          } else {
            done(input.value.trim());
          }
        });

        input.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            back.querySelector(".ok").click();
          }
        });

        document.body.appendChild(back);
        setTimeout(function () { input.focus(); }, 60);
      }

      if (document.body) mount();
      else document.addEventListener("DOMContentLoaded", mount);
    });

    return pending;
  }

  function withKey(input, init, key) {
    var base = init || {};
    var headers = new Headers(
      base.headers || (input && input.headers ? input.headers : undefined)
    );

    headers.set("X-Gilaris-Key", key);

    return Object.assign({}, base, { headers: headers });
  }

  window.fetch = async function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";

    // Ny fangatahana mankany amin'ny Worker ihany no tohizana eto
    if (url.indexOf(BACKEND) !== 0) {
      return nativeFetch(input, init);
    }

    var key = readKey();

    if (!key) {
      key = await askKey("");

      if (!key) {
        throw new Error(
          "Code d'accès requis. Ampidiro ny code mba hampiasana GILARIS AI."
        );
      }

      saveKey(key);
    }

    var res = await nativeFetch(input, withKey(input, init, key));

    // Code diso na novaina : averina anontaniana indray mandeha
    if (res.status === 401) {
      forgetKey();

      var again = await askKey("Code diso. Andramo indray.");

      if (!again) return res;

      saveKey(again);
      res = await nativeFetch(input, withKey(input, init, again));

      if (res.status === 401) forgetKey();
    }

    return res;
  };
})();
