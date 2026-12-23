// The one script the admin pages use, served by the Worker at /api/admin/admin.js (so it sits behind the Access sign-in too).
export const ADMIN_JS = `// Admin helper. Everything works without this file; it asks before a delete and adds a Copy button where one is offered.
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("button[data-copy]"), function (b) { b.hidden = false; });
  // Parties screen: tap a party to see only its guests. Without this script both tables are simply shown in full.
  var prow = document.querySelectorAll("tr.party-row"), grow = document.querySelectorAll("tr.guest-row");
  var note = document.getElementById("guest-filter"), noteText = document.getElementById("guest-filter-text"), picked = "";
  function pick(id) {
    picked = id;
    Array.prototype.forEach.call(prow, function (r) {
      var on = !!id && r.getAttribute("data-party") === id;
      r.classList.toggle("is-selected", on);
      var b = r.querySelector("button.party-pick"); if (b) b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    Array.prototype.forEach.call(grow, function (r) { r.classList.toggle("is-filtered-out", !!id && r.getAttribute("data-party") !== id); });
    if (note) {
      note.hidden = !id; // shown on wide screens only (the style sheet); on a phone the party card opens instead
      if (id) { var n = document.querySelector('tr.party-row[data-party="' + id + '"] .party-pick'); noteText.textContent = "Showing " + (n ? n.textContent : "one party"); }
    }
  }
  Array.prototype.forEach.call(prow, function (r) {
    var id = r.getAttribute("data-party"), name = r.querySelector(".party-name");
    if (!name || !r.querySelector(".party-guests")) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "party-pick"; b.setAttribute("aria-pressed", "false"); b.textContent = name.textContent;
    name.textContent = ""; name.appendChild(b);
    b.addEventListener("click", function () { pick(picked === id ? "" : id); });
  });
  // Phones: the full Guests list starts folded behind a button (the style sheet only folds it on a phone, so a resize never leaves guests hidden).
  var tog = document.getElementById("guests-toggle"), list = document.getElementById("guest-list");
  if (tog && list) {
    tog.hidden = false; list.classList.add("is-folded");
    tog.addEventListener("click", function () {
      var open = list.classList.toggle("is-folded") === false;
      tog.setAttribute("aria-expanded", open ? "true" : "false");
      tog.textContent = open ? "Hide guests" : "Show all guests";
    });
  }
  var clear = document.getElementById("guest-filter-clear");
  if (clear) clear.addEventListener("click", function () { pick(""); });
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
