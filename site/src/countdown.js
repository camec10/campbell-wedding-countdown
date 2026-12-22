// Live countdown on Home (WS-PG-2): days, hours, minutes, seconds; stops at zero. With reduced motion it is set once.
(function () {
  var el = document.getElementById("countdown");
  if (!el) return;
  var target = Date.parse(el.getAttribute("data-target"));
  var parts = {};
  ["days", "hours", "minutes", "seconds"].forEach(function (u) { parts[u] = el.querySelector('[data-unit="' + u + '"]'); });
  function tick() {
    var left = Math.max(0, Math.floor((target - Date.now()) / 1000));
    parts.days.textContent = Math.floor(left / 86400);
    parts.hours.textContent = Math.floor(left % 86400 / 3600);
    parts.minutes.textContent = Math.floor(left % 3600 / 60);
    parts.seconds.textContent = left % 60;
    return left;
  }
  var left = tick();
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (left > 0 && !still) { var t = setInterval(function () { if (tick() === 0) clearInterval(t); }, 1000); }
})();
