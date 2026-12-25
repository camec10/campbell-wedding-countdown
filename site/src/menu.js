// Slide-out menu for narrow screens (WS-LK-4). Without scripts the nav simply stays open.
(function () {
  var button = document.querySelector(".menu-button");
  var nav = document.getElementById("site-nav");
  if (!nav) return;
  if (!button) return;
  var close = nav.querySelector(".menu-close");
  var backdrop = document.createElement("div");
  backdrop.className = "menu-backdrop";
  backdrop.hidden = true;
  document.body.appendChild(backdrop);

  function set(open) {
    button.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
    backdrop.hidden = !open;
    document.body.classList.toggle("menu-open", open);
    if (open && close) close.focus();
    else if (!open) button.focus();
  }
  button.addEventListener("click", function () { set(button.getAttribute("aria-expanded") !== "true"); });
  if (close) close.addEventListener("click", function () { set(false); });
  backdrop.addEventListener("click", function () { set(false); });
  nav.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a")) set(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && button.getAttribute("aria-expanded") === "true") set(false);
  });
  // Growing past the breakpoint with the menu open closes it so the page can scroll again.
  if (window.matchMedia) {
    var wide = window.matchMedia("(min-width: 900px)");
    var onChange = function () { if (wide.matches && button.getAttribute("aria-expanded") === "true") set(false); };
    if (wide.addEventListener) wide.addEventListener("change", onChange);
  }
})();
