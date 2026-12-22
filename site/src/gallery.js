// Villa photo gallery (WS-PG-4): a tap or click on a small photo shows it in the big spot; a swipe on the big photo, or the
// left and right arrow keys on a small one, move to the neighbour. Without this script each small photo is a plain link that opens it.
(function () {
  var box = document.querySelector(".villa-gallery");
  if (!box) return;
  var main = box.querySelector(".villa-photo");
  var links = Array.prototype.slice.call(box.querySelectorAll(".villa-thumb"));
  if (!main || links.length < 2) return;
  var current = 0;

  function focusClasses(el) {
    return Array.prototype.filter.call(el.classList, function (c) { return /^f[xy]-\d+$/.test(c); }).join(" ");
  }
  function show(i, focus) {
    current = (i + links.length) % links.length;
    var thumb = links[current].querySelector("img");
    main.className = "villa-photo " + focusClasses(thumb);
    main.setAttribute("src", thumb.getAttribute("src"));
    main.setAttribute("alt", links[current].getAttribute("aria-label").replace(/^Photo \d+ of \d+: /, ""));
    ["width", "height"].forEach(function (a) {
      if (thumb.hasAttribute(a)) main.setAttribute(a, thumb.getAttribute(a)); else main.removeAttribute(a);
    });
    links.forEach(function (l, n) { if (n === current) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); });
    if (focus) links[current].focus();
  }
  links.forEach(function (l, n) {
    l.removeAttribute("target");
    l.addEventListener("click", function (e) { e.preventDefault(); show(n, false); });
    l.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); show(n + 1, true); }
      if (e.key === "ArrowLeft") { e.preventDefault(); show(n - 1, true); }
    });
  });

  var startX = null;
  main.addEventListener("pointerdown", function (e) { startX = e.clientX; });
  main.addEventListener("pointerup", function (e) {
    if (startX === null) return;
    var dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1), false);
  });
  main.addEventListener("pointercancel", function () { startX = null; });
})();
