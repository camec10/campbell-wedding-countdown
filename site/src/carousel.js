// Home photo carousel (WS-PG-2): previous and next buttons, a pause button, a slow fade, a change every 6 seconds.
// It never moves by itself with reduced motion, nor while the pointer or focus is on it or after the visitor pauses it.
(function () {
  var box = document.querySelector(".carousel");
  if (!box) return;
  var slides = box.querySelectorAll(".slide");
  if (slides.length < 2) return;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var index = 0, timer = null, paused = reduced, held = false;

  var bar = document.createElement("div");
  bar.className = "carousel-controls";
  var prev = button("\u2039", "Previous photo");
  var play = button(paused ? "\u25B6" : "\u275A\u275A", paused ? "Play slideshow" : "Pause slideshow");
  var count = document.createElement("span");
  count.className = "carousel-count";
  count.setAttribute("aria-hidden", "true");
  var next = button("\u203A", "Next photo");
  [prev, play, count, next].forEach(function (n) { bar.appendChild(n); });
  box.appendChild(bar);

  function button(text, label) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-label", label);
    return b;
  }
  function show(i) {
    index = (i + slides.length) % slides.length;
    for (var k = 0; k < slides.length; k++) slides[k].classList.toggle("active", k === index);
    count.textContent = (index + 1) + " / " + slides.length;
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function start() { stop(); if (!paused && !held) timer = setInterval(function () { show(index + 1); }, 6000); }

  prev.addEventListener("click", function () { show(index - 1); start(); });
  next.addEventListener("click", function () { show(index + 1); start(); });
  play.addEventListener("click", function () {
    paused = !paused;
    play.textContent = paused ? "\u25B6" : "\u275A\u275A";
    play.setAttribute("aria-label", paused ? "Play slideshow" : "Pause slideshow");
    start();
  });
  box.addEventListener("mouseenter", function () { held = true; stop(); });
  box.addEventListener("mouseleave", function () { held = false; start(); });
  box.addEventListener("focusin", function () { held = true; stop(); });
  box.addEventListener("focusout", function () { held = false; start(); });
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { show(index - 1); start(); }
    else if (e.key === "ArrowRight") { show(index + 1); start(); }
  });
  var x0 = null;
  box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) { show(index + (dx < 0 ? 1 : -1)); start(); }
  });
  show(0);
  start();
})();
