/* GILARIS AI — PWA : enregistrement + bouton d'installation */
(function () {
  "use strict";

  // Marqueur lu par le DIAGNOSTIC pour savoir que pwa.js est bien chargé
  window.__pwLoaded = true;

  var deferred = null;

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferred = event;
  });

  window.addEventListener("appinstalled", function () {
    deferred = null;
  });

  window.GILARIS_PWA = {
    canInstall: function () {
      return !!deferred;
    },

    install: function () {
      if (!deferred) return Promise.resolve(false);

      deferred.prompt();

      return deferred.userChoice.then(function (choice) {
        deferred = null;
        return choice && choice.outcome === "accepted";
      });
    }
  };

  var secure = location.protocol === "https:" ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  if ("serviceWorker" in navigator && secure) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
