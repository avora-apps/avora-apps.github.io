// 1839 Cam landing page: before/after slider and the "develop" reveal.
// The page works without this file; it only adds the interactions.
(function () {
  document.querySelectorAll("[data-ba]").forEach(function (box) {
    var range = box.querySelector(".ba-range");
    if (!range) return;
    box.classList.add("ba-on");
    var set = function () { box.style.setProperty("--pos", range.value + "%"); };
    range.addEventListener("input", set);
    set();
  });

  var dev = document.querySelector(".devprint");
  if (dev && "IntersectionObserver" in window &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    dev.classList.add("undeveloped");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { dev.classList.remove("undeveloped"); dev.classList.add("developing"); io.disconnect(); }
      });
    }, { threshold: 0.6 });
    io.observe(dev);
  }
})();
