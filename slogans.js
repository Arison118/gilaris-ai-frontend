/* GILARIS AI — slogan qui change chaque minute */
(function () {
  var SLOGANS = [
    "Votre assistant intelligent",
    "Là où l'imagination rencontre le code",
    "Apprenez. Créez. Innovez.",
    "Du rêve au code, en un instant",
    "Chaque question ouvre une porte",
    "Le futur s'écrit avec vous",
    "Pensez grand, construisez plus vite",
    "Votre idée, notre intelligence",
    "Explorez sans limites",
    "L'intelligence au service de vos idées"
  ];

  var el = document.getElementById("heroSlogan");
  if (!el) return;

  function pick() {
    return SLOGANS[Math.floor(Date.now() / 60000) % SLOGANS.length];
  }

  function show(text) {
    if (el.textContent === text) return;
    el.classList.add("is-fading");
    setTimeout(function () {
      el.textContent = text;
      el.classList.remove("is-fading");
    }, 500);
  }

  el.textContent = pick();

  function schedule() {
    var wait = 60000 - (Date.now() % 60000) + 50;
    setTimeout(function () {
      show(pick());
      schedule();
    }, wait);
  }

  schedule();
})();