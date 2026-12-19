/* GILARIS AI — fitiliana vonjimaika : asehoy ny antony marina rehefa tsy tafiditra ny Worker */
(function () {
  "use strict";

  var prev = window.fetch;

  window.fetch = async function (input, init) {
    try {
      return await prev(input, init);
    } catch (e) {
      var url = typeof input === "string" ? input : (input && input.url) || "";

      if (url.indexOf("workers.dev") === -1 || (e && e.name === "AbortError")) {
        throw e;
      }

      throw new Error(
        "Diagnostic : " + (e && e.name) + " — " + (e && e.message) +
        " | origin = " + location.origin
      );
    }
  };
})();
