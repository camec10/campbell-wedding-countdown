// The one script the admin pages use, served by the Worker at /api/admin/admin.js (so it sits behind the Access sign-in too).
export const ADMIN_JS = `// Admin helper. Everything works without this file; it only asks before a delete.
(function () {
  document.addEventListener("click", function (e) {
    var t = e.target;
    var msg = t && t.getAttribute && t.getAttribute("data-confirm");
    if (msg && !window.confirm(msg)) e.preventDefault();
  });
})();
`;
