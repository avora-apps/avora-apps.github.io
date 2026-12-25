/* The menu of every page except the home page: one open panel at a time, closes on a click outside, on Esc and on ×. */
(() => {
  const all = () => [...document.querySelectorAll(".avm-d[open]")];
  const close = (back) => all().forEach((d) => { d.open = false; if (back) d.querySelector("summary").focus(); });
  addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest(".avm-x")) return close(true);
    if (t.closest(".avb-x")) { document.querySelector(".avb").hidden = true; dispatchEvent(new Event("resize")); return; }
    const inside = t.matches(".avm-d") ? null : t.closest(".avm-d");   // a click on the dark ground lands on the <details> itself
    all().forEach((d) => { if (d !== inside || t.closest(".avm-panel a")) d.open = false; });
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && all().length) { e.stopPropagation(); close(true); } }, true);
  const lock = () => document.documentElement.classList.toggle("avm-open", !!document.querySelector(".avm-menu[open]"));
  document.addEventListener("toggle", lock, true);
})();
