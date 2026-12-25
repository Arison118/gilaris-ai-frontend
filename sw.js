/* GILARIS AI — service worker : réseau d'abord, cache en secours */
var CACHE = "gilaris-ai-v19";

var CORE = [
  "./",
  "index.html",
  "style.css",
  "futuriste.css",
  "claude-ui.css",
  "claude-features.js",
  "claude-style.css",
  "identite.css",
  "performance.css",
  "lecture.css",
  "diagnostic.js",
  "diagnostic-expert.js",
  "gilaris-auth.js",
  "gilaris-cloud.js",
  "gilaris-status.js",
  "script.js",
  "acces.js",
  "slogans.js",
  "regenerer.js",
  "bas.js",
  "apercu.js",
  "historique.js",
  "pwa.js",
  "parametres.js",
  "suggestions.js",
  "export.js",
  "debug.js",
  "manifest.json",
  "assets/Arison.webp",
  "assets/gilaris-robot.webp"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // Tsy hijanona raha misy fichier tsy hita
      return Promise.all(
        CORE.map(function (url) {
          return cache.add(url).catch(function () {});
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url = new URL(req.url);

  // Ny backend IA (workers.dev) sy ny API hafa dia tsy kasihina
  var sameOrigin = url.origin === self.location.origin;
  var fonts = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

  if (!sameOrigin && !fonts) return;

  // Same-origin : tsy ampiasaina ny cache HTTP taloha ny navigateur (mba hahazo ny version vaovao foana)
  var network = !sameOrigin
    ? fetch(req)
    : req.mode === "navigate"
      ? fetch(req.url, { cache: "no-cache", credentials: "same-origin" })
      : fetch(req, { cache: "no-cache" });

  event.respondWith(
    network.then(function (res) {
      if (res && res.status !== 206 && (res.ok || res.type === "opaque")) {
        var copy = res.clone();
        // Ho an'ny fichier ao amin'ny site : tahirizina tsy misy query (v=3, _=...) mba tsy hitambesatra ny cache
        var key = sameOrigin && req.mode !== "navigate"
          ? new Request(url.origin + url.pathname)
          : req;
        caches.open(CACHE).then(function (c) { return c.put(key, copy); }).catch(function () {});
      }

      return res;

    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") return caches.match("index.html");
        return Response.error();
      });
    })
  );
});
