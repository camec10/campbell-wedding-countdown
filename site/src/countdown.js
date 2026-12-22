// Live countdown on Home (WS-PG-2), in the visitor's own time zone. Days = calendar days from the visitor's today to the wedding date;
// hours, minutes, seconds = time left until the visitor's next local midnight (when the days drop by one). Zeros from the wedding day on.
// With reduced motion it is set once.
(function () {
  var el = document.getElementById("countdown");
  if (!el) return;
  var p = el.getAttribute("data-date").split("-").map(Number);
  var target = Date.UTC(p[0], p[1] - 1, p[2]);
  var parts = {};
  ["days", "hours", "minutes", "seconds"].forEach(function (u) { parts[u] = el.querySelector('[data-unit="' + u + '"]'); });
  function tick() {
    var now = new Date();
    var days = Math.round((target - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    var left = 0;
    if (days > 0) left = Math.max(0, Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
    else days = 0;
    parts.days.textContent = days;
    parts.hours.textContent = Math.floor(left / 3600);
    parts.minutes.textContent = Math.floor(left % 3600 / 60);
    parts.seconds.textContent = left % 60;
    return days > 0;
  }
  var more = tick();
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (more && !still) { var t = setInterval(function () { if (!tick()) clearInterval(t); }, 1000); }
})();
