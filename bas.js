/* GILARIS AI — bouton « midina ambany » */
(function () {
  "use strict";

  var css = [
    ".scroll-down-btn{position:fixed;left:50%;bottom:120px;z-index:40;",
    "width:42px;height:42px;display:grid;place-items:center;padding:0;",
    "border:0;border-radius:50%;color:#4fd8ff;cursor:pointer;",
    "background:radial-gradient(circle at 30% 24%,rgba(255,255,255,.30),transparent 36%),",
    "radial-gradient(circle at 50% 62%,rgba(0,240,255,.26),rgba(4,10,30,.92) 74%);",
    "box-shadow:0 0 18px rgba(0,240,255,.4),inset 0 -6px 10px rgba(0,0,0,.4),",
    "inset 0 2px 3px rgba(255,255,255,.28);",
    "opacity:0;pointer-events:none;transform:translate(-50%,8px) scale(.9);",
    "transition:opacity .2s ease,transform .2s ease}",
    ".scroll-down-btn.show{opacity:1;pointer-events:auto;",
    "transform:translate(-50%,0) scale(1)}",
    ".scroll-down-btn svg{width:20px;height:20px}",
    "body.light-theme .scroll-down-btn{color:#0b7fa6;",
    "background:radial-gradient(circle at 30% 24%,#fff,transparent 40%),#dbeafe;",
    "box-shadow:0 4px 16px rgba(60,100,200,.3)}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var btn = document.createElement("button");
  btn.type = "button";
  btn.id = "scrollDownBtn";
  btn.className = "scroll-down-btn";
  btn.setAttribute("aria-label", "Descendre en bas");
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>';
  document.body.appendChild(btn);

  var chat = document.getElementById("chatScroll");

  // Elanelana hatramin'ny farany (na ny pejy no mihetsika na ny chat)
  function distance() {
    var doc = document.documentElement;
    var dWin = doc.scrollHeight - (window.scrollY + window.innerHeight);
    var dChat = chat
      ? chat.scrollHeight - chat.scrollTop - chat.clientHeight
      : 0;

    return Math.max(dWin, dChat);
  }

  // Apetraka ambony ny barre d'écriture sy ny dock
  function place() {
    var top = window.innerHeight;

    var area = document.getElementById("composerArea");
    if (area) top = Math.min(top, area.getBoundingClientRect().top);

    var dock = document.querySelector(".bottom-dock");

    if (dock && getComputedStyle(dock).display !== "none") {
      top = Math.min(top, dock.getBoundingClientRect().top);
    }

    btn.style.bottom = Math.round(window.innerHeight - top + 14) + "px";
  }

  var visible = false;

  function update(force) {
    var show = distance() > 240;

    if (show !== visible) {
      visible = show;
      btn.classList.toggle("show", show);
      if (show) place();
    } else if (show && force === true) {
      place();
    }
  }

  var queued = false;

  function schedule() {
    if (queued) return;
    queued = true;

    requestAnimationFrame(function () {
      queued = false;
      update();
    });
  }

  document.addEventListener("scroll", schedule, true);
  window.addEventListener("resize", function () { update(true); });

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", schedule);
  }

    setInterval(function () { update(true); }, 1500);

  btn.addEventListener("click", function () {
    if (chat) chat.scrollTo({ top: chat.scrollHeight, behavior: "smooth" });

    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "smooth"
    });
  });

  update();
})();