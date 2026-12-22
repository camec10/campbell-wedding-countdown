// Slide-out menu for narrow screens (WS-LK-4). Without scripts the nav simply stays open.
(function () {
  var button = document.querySelector(".menu-button");
  var nav = document.getElementById("site-nav");
  if (!nav) return;
  // The Vendors page is in the menu only once at least one vendor is saved (WS-PG-15); the page itself is built by the Worker, so this asks it.
  var list = nav.querySelector("ul");
  if (list && window.fetch) fetch("/api/site-settings", { headers: { accept: "application/json" } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
    if (!s || !s.vendors) return;
    var li = document.createElement("li"), a = document.createElement("a");
    a.href = "/vendors"; a.textContent = "Vendors";
    if (location.pathname.replace(/\/$/, "") === "/vendors") a.setAttribute("aria-current", "page");
    li.appendChild(a);
    var items = list.querySelectorAll("li"), after = null;
    for (var i = 0; i < items.length; i++) { var l = items[i].querySelector("a"); if (l && l.getAttribute("href") === "/things-to-do") after = items[i]; }
    list.insertBefore(li, after ? after.nextSibling : null);
  }).catch(function () {});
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
