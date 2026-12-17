/* Halal E-number guide: filter the list as you type. */
(() => {
  const q = document.getElementById("gq"), none = document.getElementById("gnone");
  if (!q) return;
  const rows = [...document.querySelectorAll(".gtable tbody tr")];
  const norm = (s) => s.toLowerCase().replace(/\s+/g, "");
  const run = () => {
    const v = norm(q.value);
    let shown = 0;
    for (const r of rows) {
      const hit = !v || norm(r.dataset.s).includes(v) || norm(r.dataset.s).includes(v.replace(/^(\d)/, "e$1"));
      r.hidden = !hit; if (hit) shown++;
    }
    none.hidden = shown > 0;
  };
  q.addEventListener("input", run);
  if (location.hash.startsWith("#q=")) { q.value = decodeURIComponent(location.hash.slice(3)); run(); }
})();
