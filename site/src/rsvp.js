// Live character counter for the dietary box (WS-RS-3). The form works without it.
(function () {
  var box = document.getElementById("dietary");
  var count = document.getElementById("dietary-count");
  if (!box || !count) return;
  var max = count.getAttribute("data-max");
  function update() { count.textContent = Array.from(box.value).length + "/" + max; }
  box.addEventListener("input", update);
  update();
})();
