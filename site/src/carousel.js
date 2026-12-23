// Home photo carousel (WS-PG-2): a continuous strip of photos drifting slowly from right to left, looping with no jump.
// The strip is a plain scrolling row, so a swipe or a trackpad moves it natively; the script only adds the drift,
// copies of the photos so the loop has no end. Nothing on the page controls it and a mouse pointer does not stop it. It never drifts by itself
// with reduced motion, nor while the visitor is moving it.
(function () {
  var box = document.querySelector(".carousel");
  if (!box) return;
  var strip = box.querySelector(".slides");
  var slides = Array.prototype.slice.call(strip.querySelectorAll(".slide"));
  if (slides.length < 2) return;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SPEED = 36; // pixels per second
  var busyUntil = 0;
  var setW = 0, pos = 0, last = 0, written = 0, frame = 0;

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
    // Something else moved the strip (a swipe or a trackpad): follow it and give the visitor a moment.
    if (Math.abs(strip.scrollLeft - written) > 1.5) { pos = strip.scrollLeft; busyUntil = t + 1800; }
    wrap();
    if (reduced || t < busyUntil) { if (Math.abs(strip.scrollLeft - pos) > 1.5) { write(); } written = strip.scrollLeft; return; }
    pos += SPEED * dt;
    wrap();
    write();
  }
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
