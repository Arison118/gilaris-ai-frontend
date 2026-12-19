/* GILARIS AI — Pont Android natif (TTS, ASR, notifications, téléchargements)
   À charger EN PREMIER dans index.html (avant script.js).
   Actif seulement dans l'APK : si window.GilarisNative n'existe pas
   (navigateur normal), ce fichier ne fait rien. */
(function () {
  "use strict";

  var N = window.GilarisNative;
  if (!N) return;

  window.GILARIS_NATIVE = true;

  function def(obj, name, value) {
    try {
      Object.defineProperty(obj, name, {
        value: value, configurable: true, writable: true
      });
    } catch (e) {
      try { obj[name] = value; } catch (_) {}
    }
  }

  function parse(json, fallback) {
    try { return JSON.parse(json); } catch (e) { return fallback; }
  }

  function call(fn, ev) {
    if (typeof fn === "function") {
      try { fn(ev); } catch (e) { console.error(e); }
    }
  }

  // Ny micro sy ny service worker mitaky "secure context"
  if (!window.isSecureContext) {
    try {
      Object.defineProperty(window, "isSecureContext", {
        get: function () { return true; }, configurable: true
      });
    } catch (e) {}
  }

  var seq = 0;
  var utterances = {};
  var notifCallbacks = {};
  var recognition = null;

  // ==========================================
  // 1. LECTURE VOCALE (TextToSpeech Android)
  // ==========================================
  function GUtterance(text) {
    this.text = text === undefined ? "" : String(text);
    this.lang = "";
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
    this.voice = null;
    this.onstart = null;
    this.onend = null;
    this.onerror = null;
    this.onboundary = null;
    this.onpause = null;
    this.onresume = null;
    this.onmark = null;
  }

  var voices = [];
  var voiceListeners = [];

  var synth = { onvoiceschanged: null };

  function loadVoices() {
    var list = parse(N.ttsVoices(), []);

    if (list.length === voices.length) return;

    voices = list;

    var ev = { type: "voiceschanged" };

    call(synth.onvoiceschanged, ev);
    voiceListeners.forEach(function (fn) { call(fn, ev); });
  }

  synth.getVoices = function () {
    if (!voices.length) loadVoices();
    return voices;
  };

  synth.speak = function (u) {
    var id = "u" + (++seq);

    utterances[id] = u;

    var lang = u.lang || (u.voice && u.voice.lang) || "fr-FR";
    var uri = u.voice && u.voice.voiceURI ? u.voice.voiceURI : "";

    N.ttsSpeak(
      id,
      String(u.text || ""),
      lang,
      Number(u.rate) || 1,
      Number(u.pitch) || 1,
      uri
    );
  };

  synth.cancel = function () {
    var pending = utterances;
    utterances = {};

    N.ttsStop();

    Object.keys(pending).forEach(function (id) {
      var u = pending[id];
      call(u.onerror, { type: "error", error: "canceled", utterance: u });
    });
  };

  synth.pause = function () {};
  synth.resume = function () {};

  synth.addEventListener = function (type, fn) {
    if (type === "voiceschanged") voiceListeners.push(fn);
  };

  synth.removeEventListener = function (type, fn) {
    voiceListeners = voiceListeners.filter(function (f) { return f !== fn; });
  };

  Object.defineProperty(synth, "speaking", {
    get: function () { return Object.keys(utterances).length > 0; }
  });

  Object.defineProperty(synth, "pending", {
    get: function () { return Object.keys(utterances).length > 1; }
  });

  Object.defineProperty(synth, "paused", { get: function () { return false; } });

  def(window, "SpeechSynthesisUtterance", GUtterance);
  def(window, "speechSynthesis", synth);

  setTimeout(loadVoices, 800);
  setTimeout(loadVoices, 2500);

  // ==========================================
  // 2. DICTÉE VOCALE (SpeechRecognizer Android)
  // ==========================================
  function GRecognition() {
    this.lang = "fr-FR";
    this.continuous = false;
    this.interimResults = false;
    this.maxAlternatives = 1;
    this.onstart = null;
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this.onnomatch = null;
    this.onaudiostart = null;
    this.onspeechstart = null;
    this.onspeechend = null;
  }

  GRecognition.prototype.start = function () {
    if (recognition) {
      var err = new Error("recognition has already started");
      err.name = "InvalidStateError";
      throw err;
    }

    recognition = this;
    N.asrStart(this.lang || "fr-FR", !!this.interimResults);
  };

  GRecognition.prototype.stop = function () { N.asrStop(); };
  GRecognition.prototype.abort = function () { N.asrCancel(); };

  def(window, "SpeechRecognition", GRecognition);
  def(window, "webkitSpeechRecognition", GRecognition);

  // ==========================================
  // 3. NOTIFICATIONS (système Android)
  // ==========================================
  function GNotification(title, options) {
    options = options || {};

    this.title = String(title);
    this.body = String(options.body || "");
    this.tag = String(options.tag || "");
    this.onclick = null;
    this.onclose = null;
    this.onerror = null;
    this.onshow = null;

    N.notify(this.title, this.body, this.tag);
  }

  GNotification.prototype.close = function () {};

  Object.defineProperty(GNotification, "permission", {
    get: function () { return N.notifPermission(); }
  });

  GNotification.requestPermission = function (callback) {
    return new Promise(function (resolve) {
      var id = "n" + (++seq);

      notifCallbacks[id] = function (perm) {
        if (typeof callback === "function") callback(perm);
        resolve(perm);
      };

      N.notifRequest(id);
    });
  };

  def(window, "Notification", GNotification);

  try {
    if (window.ServiceWorkerRegistration) {
      ServiceWorkerRegistration.prototype.showNotification =
        function (title, options) {
          new GNotification(title, options);
          return Promise.resolve();
        };
    }
  } catch (e) {}

  // ==========================================
  // 4. TÉLÉCHARGEMENTS (blob: -> dossier Téléchargements)
  // ==========================================
  var nativeClick = HTMLAnchorElement.prototype.click;

  HTMLAnchorElement.prototype.click = function () {
    var a = this;

    if (a.hasAttribute("download") && /^blob:/i.test(a.href) && N.saveFile) {
      var name = a.getAttribute("download") || "fichier";

      fetch(a.href)
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          var reader = new FileReader();

          reader.onload = function () {
            var data = String(reader.result);

            N.saveFile(
              name,
              blob.type || "application/octet-stream",
              data.slice(data.indexOf(",") + 1)
            );
          };

          reader.readAsDataURL(blob);
        })
        .catch(function () { nativeClick.call(a); });

      return;
    }

    return nativeClick.call(a);
  };

  // ==========================================
  // 5. ÉVÉNEMENTS ENVOYÉS PAR KOTLIN
  // ==========================================
  window.__GN = {
    on: function (ev) {
      if (!ev) return;

      if (ev.t === "voices") {
        loadVoices();

      } else if (ev.t === "tts") {
        var u = utterances[ev.id];
        if (!u) return;

        if (ev.e === "start") {
          call(u.onstart, { type: "start", utterance: u });

        } else if (ev.e === "end") {
          delete utterances[ev.id];
          call(u.onend, {
            type: "end", utterance: u,
            charIndex: u.text.length, elapsedTime: 0
          });

        } else if (ev.e === "error") {
          delete utterances[ev.id];
          call(u.onerror, {
            type: "error", utterance: u,
            error: ev.error || "synthesis-failed"
          });
        }

      } else if (ev.t === "asr") {
        var r = recognition;
        if (!r) return;

        if (ev.e === "start") {
          call(r.onstart, { type: "start" });

        } else if (ev.e === "result") {
          var alt = [{ transcript: ev.text || "", confidence: 0.9 }];
          alt.isFinal = !!ev.final;

          var results = [alt];
          results.item = function (i) { return results[i]; };

          call(r.onresult, { type: "result", resultIndex: 0, results: results });

        } else if (ev.e === "error") {
          call(r.onerror, { type: "error", error: ev.error, message: "" });

        } else if (ev.e === "end") {
          recognition = null;
          call(r.onend, { type: "end" });
        }

      } else if (ev.t === "notif") {
        var cb = notifCallbacks[ev.id];

        if (cb) {
          delete notifCallbacks[ev.id];
          cb(ev.perm);
        }

      } else if (ev.t === "file") {
        var api = window.GILARIS_API;

        if (api && api.toast) {
          api.toast(ev.ok
            ? "Enregistré dans Téléchargements : " + ev.name
            : "Échec de l'enregistrement du fichier.");
        }
      }
    }
  };
})();
