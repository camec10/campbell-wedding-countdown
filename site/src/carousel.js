// Home photo carousel (WS-PG-2): a continuous strip of photos drifting slowly from right to left, looping with no jump.
// The strip is a plain scrolling row, so a swipe, a trackpad or the arrow keys move it natively; the script only adds the drift,
// copies of the photos so the loop has no end, and the Previous, Pause and Next buttons. It never drifts by itself with
// reduced motion, nor while a mouse pointer or keyboard focus is on it, while the visitor is moving it, or after they pause it.
(function () {
  var box = document.querySelector(".carousel");
  if (!box) return;
  var strip = box.querySelector(".slides");
  var slides = Array.prototype.slice.call(strip.querySelectorAll(".slide"));
  if (slides.length < 2) return;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SPEED = 36; // pixels per second
  var paused = reduced, held = false, busyUntil = 0;
  var setW = 0, pos = 0, last = 0, written = 0, frame = 0;

  var bar = document.createElement("div");
  bar.className = "carousel-controls";
  var prev = button("\u2039", "Previous photo");
  var play = button(paused ? "\u25B6" : "\u275A\u275A", paused ? "Play slideshow" : "Pause slideshow");
  var next = button("\u203A", "Next photo");
  [prev, play, next].forEach(function (n) { bar.appendChild(n); });
  box.appendChild(bar);

  function button(text, label) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-label", label);
    return b;
  }
  // Every photo loads at once so the strip has its full width; the copies are hidden from screen readers.
  slides.forEach(function (s) { var im = s.querySelector("img"); if (im) { im.removeAttribute("loading"); im.addEventListener("load", measure); } });
  var copies = [];
  function clones() {
    return slides.map(function (s) {
      var c = s.cloneNode(true);
      c.removeAttribute("role"); c.removeAttribute("aria-roledescription"); c.removeAttribute("aria-label");
      c.setAttribute("aria-hidden", "true");
      var im = c.querySelector("img"); if (im) { im.setAttribute("alt", ""); im.removeAttribute("loading"); }
      copies.push(c);
      return c;
    });
  }
  // One set in front (for moving backwards), the originals, then enough sets behind to fill the width twice over.
  function build() {
    copies.forEach(function (c) { if (c.parentNode) c.parentNode.removeChild(c); });
    copies = [];
    clones().forEach(function (c) { strip.insertBefore(c, slides[0]); });
    setW = setWidth();
    var sets = setW ? Math.ceil(strip.clientWidth / setW) + 1 : 3;
    for (var n = 0; n < sets; n++) clones().forEach(function (c) { strip.appendChild(c); });
  }
  function setWidth() { return slides[0].offsetLeft - copies[0].offsetLeft; }
  function measure() {
    var w = setWidth();
    if (!w || Math.abs(w - setW) < 1) return;
    var rel = setW ? (pos - setW) / setW : 0;
    setW = w;
    pos = setW + rel * setW;
    write();
  }
  function write() { strip.scrollLeft = pos; written = strip.scrollLeft; }
  function wrap() {
    if (!setW) return;
    if (pos >= 2 * setW) pos -= setW;
    else if (pos < setW) pos += setW;
  }
  function tick(t) {
    frame = requestAnimationFrame(tick);
    var dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (!setW) return;
    // Something else moved the strip (a swipe, a key, a smooth scroll from a button): follow it and give the visitor a moment.
    if (Math.abs(strip.scrollLeft - written) > 1.5) { pos = strip.scrollLeft; busyUntil = t + 1800; }
    wrap();
    if (paused || held || t < busyUntil) { if (Math.abs(strip.scrollLeft - pos) > 1.5) { write(); } written = strip.scrollLeft; return; }
    pos += SPEED * dt;
    wrap();
    write();
  }
  function go(dir) {
    var step = slides[0].offsetWidth;
    pos = strip.scrollLeft; busyUntil = performance.now() + 2500;
    strip.scrollBy({ left: dir * step, behavior: reduced ? "auto" : "smooth" });
  }

  prev.addEventListener("click", function () { go(-1); });
  next.addEventListener("click", function () { go(1); });
  play.addEventListener("click", function () {
    paused = !paused;
    play.textContent = paused ? "\u25B6" : "\u275A\u275A";
    play.setAttribute("aria-label", paused ? "Play slideshow" : "Pause slideshow");
  });
  // A touch screen also sends mouse events after a tap, and a tapped button keeps focus; only a real mouse pointer or keyboard focus holds the strip still.
  box.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") held = true; });
  box.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") held = false; });
  box.addEventListener("focusin", function (e) { held = !!(e.target.matches && e.target.matches(":focus-visible")); });
  box.addEventListener("focusout", function () { held = false; });
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
  });
  // Phones fire "resize" when the address bar slides away during a scroll, though only the height changes: ignore that.
  // A real width change (turning the phone) rebuilds the copies but keeps the same photo in view.
  var lastW = box.clientWidth;
  window.addEventListener("resize", function () {
    if (box.clientWidth === lastW) return;
    lastW = box.clientWidth;
    var rel = setW ? (pos - setW) / setW : 0;
    build();
    pos = setW + rel * setW; write();
  });
  build();
  pos = setW; write();
  frame = requestAnimationFrame(function (t) { last = t; tick(t); });
})();
