// The one script the admin pages use, served by the Worker at /api/admin/admin.js (so it sits behind the Access sign-in too).
export const ADMIN_JS = `// Admin helper. Everything works without this file; it asks before a delete and adds a Copy button where one is offered.
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("button[data-copy]"), function (b) { b.hidden = false; });
  document.addEventListener("click", function (e) {
    var t = e.target;
    var from = t && t.getAttribute && t.getAttribute("data-copy");
    if (from) {
      var box = document.getElementById(from);
      box.select();
      var done = function () { t.textContent = "Copied"; };
      if (navigator.clipboard) navigator.clipboard.writeText(box.value).then(done, function () { document.execCommand("copy"); done(); });
      else { document.execCommand("copy"); done(); }
      return;
    }
    var msg = t && t.getAttribute && t.getAttribute("data-confirm");
    if (msg && !window.confirm(msg)) e.preventDefault();
  });
})();
`;
