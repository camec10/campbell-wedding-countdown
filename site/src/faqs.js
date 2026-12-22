// Fills the FAQ's contact lines and RSVP deadline from the Worker (WS-PG-8, WS-PG-9). The page reads fine without it.
(function () {
  var contact = document.getElementById("faq-contact");
  var deadline = document.getElementById("faq-deadline");
  if (!contact && !deadline) return;
  fetch("/api/site-settings", { headers: { accept: "application/json" } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
    if (!s) return;
    if (deadline && s.deadline) deadline.textContent = s.deadline;
    if (!contact || !s.contactLines || !s.contactLines.length) return;
    contact.textContent = "";
    s.contactLines.forEach(function (line) {
      var p = document.createElement("span");
      p.className = "contact-line";
      p.appendChild(document.createTextNode(line));
      var m = line.match(/\+?\d[\d\s().-]{8,}\d/);
      if (m) {
        var num = m[0].replace(/[^\d+]/g, "");
        [["Call", "tel:"], ["Text", "sms:"]].forEach(function (k) {
          var a = document.createElement("a");
          a.href = k[1] + num; a.textContent = k[0];
          p.appendChild(document.createTextNode(" · ")); p.appendChild(a);
        });
      }
      contact.appendChild(p);
    });
  }).catch(function () {});
})();
