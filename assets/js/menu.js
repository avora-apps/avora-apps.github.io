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

/* Turkish: long words may break between syllables (invisible soft hyphens), so that straight lines get no wide gaps. Names (capital letter) stay whole. */
(() => {
  if (document.documentElement.lang !== "tr") return;
  const V = "aeıioöuüâîûAEIİOÖUÜ";
  const split = (w) => {
    let out = "", from = 0, prev = -1;
    for (let i = 0; i < w.length; i++) if (V.includes(w[i])) {
      const at = i - prev === 1 ? i : i - 1;
      if (prev >= 0 && at > 2 && w.length - at > 1) { out += w.slice(from, at) + "\u00AD"; from = at; }
      prev = i;
    }
    return out + w.slice(from);
  };
  window.avSyllables = (root) => {
    for (const e of root.querySelectorAll("p, li, dd")) {
      if (e.closest(".avm, footer, nav, [lang=en], [translate=no]") || getComputedStyle(e).textAlign !== "justify") continue;
      for (let n, w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); (n = w.nextNode());) {
        const t = n.data.replace(/(?<![\p{L}\p{N}.@/_-])(?:(?<=^\s*|[.!?:]\s+)[A-ZÇĞİÖŞÜ])?[a-zçğıöşüâîû]{7,}(?![\p{L}\p{N}@/_-]|\.\p{L})/gu, split);
        if (t !== n.data) n.data = t;
      }
    }
  };
  avSyllables(document);
})();
