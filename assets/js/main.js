/* Avora Apps — ana sayfa. İçerik: apps.js (uygulamalar) ve i18n.js (metinler). */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LANGS = Object.keys(I18N);
  const STORE_KEY = "avora.lang";
  // Girişte ufuktan yükselen telefonlar, soldan sağa (ortadaki en yüksek).
  const STAGE = ["pawlyn", "radarpilot", "okloop", "1839cam", "halalfoodradar", "skinblush", "lighto"];

  /* ---------- Dil ---------- */
  function pickLang() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    if (fromUrl && I18N[fromUrl]) return fromUrl;
    try { const saved = localStorage.getItem(STORE_KEY); if (saved && I18N[saved]) return saved; } catch (e) {}
    for (const l of navigator.languages || [navigator.language || "en"]) {
      const code = String(l).toLowerCase().split("-")[0];
      if (I18N[code]) return code;
    }
    return "en";
  }
  let lang = pickLang();
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;

  /* ---------- Parçalar ---------- */
  const LOGO = `<svg class="mark" viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M18 82 L50 20 L82 82" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path class="mark-sun" d="M33 82 A17 17 0 0 1 67 82 Z" fill="currentColor"/></svg>`;
  const GLOBE = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>`;
  const CLOSE = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

  function appIcon(a, cls = "") {
    if (a.icon) return `<img class="app-icon ${cls}" src="${esc(a.icon)}" alt="" width="64" height="64" loading="lazy" decoding="async">`;
    return `<span class="app-icon mono ${cls}" style="--a:${a.accent}" aria-hidden="true">${esc(a.name.charAt(0))}</span>`;
  }

  // Ziyaretçinin dilinde gerçek ekran, yoksa İngilizce, o da yoksa eldeki ilk dil.
  function screenFor(a) {
    const langs = (a.screens || "").split(" ").filter(Boolean);
    const l = langs.includes(lang) ? lang : (langs.includes("en") ? "en" : langs[0] || "");
    return l ? `assets/img/screens/${a.id}-${l}.webp` : "";
  }

  function phone(a, first) {
    return `
      <div class="phone" aria-hidden="true">
        <img class="phone-shot" src="${screenFor(a)}" alt="" width="720" height="1560" ${first ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>
        ${a.island === false ? "" : '<span class="phone-island"></span>'}
      </div>`;
  }

  // Kartların satır düzeni: 3'lü ve 2'li satırlar sırayla, tek kart yalnız kalmaz. Dönen dizi: kart geniş mi?
  function rowPlan(n) {
    const wide = [];
    let three = true;
    while (n > 0) {
      const k = n === 1 ? 1 : n === 2 || n === 4 ? 2 : three ? 3 : 2;
      for (let i = 0; i < k; i++) wide.push(k !== 3);
      n -= k; three = !three;
    }
    return wide;
  }

  const mailto = (subject) => `mailto:${esc(SITE.email)}?subject=${encodeURIComponent(subject)}`;
  const platforms = (a) => [a.ios === true && "<bdi>iOS</bdi>", a.android === true && "<bdi>Android</bdi>"].filter(Boolean).join(" · ");

  /* ---------- Header / çekmece / dil penceresi (bir kez) ---------- */
  function chrome() {
    if (!$("#siteHeader")) document.body.insertAdjacentHTML("afterbegin", `
      <a class="skip" href="#main"></a>
      <header class="site-header" id="siteHeader">
        <a class="logo" href="#top" aria-label="Avora Apps">${LOGO}<span>AVORA</span></a>
        <nav class="nav-center" id="navCenter"></nav>
        <div class="nav-right">
          <button class="nav-btn lang-btn" id="langOpen" aria-haspopup="dialog">${GLOBE}<span id="langCode"></span></button>
          <button class="nav-btn" id="menuOpen" aria-expanded="false" aria-controls="drawer"></button>
        </div>
      </header>
      <div class="scrim" id="scrim"></div>
      <aside class="drawer" id="drawer" aria-hidden="true" tabindex="-1">
        <button class="icon-btn drawer-close" data-close></button>
        <div id="drawerBody"></div>
      </aside>
      <div class="lang-sheet" id="langSheet" role="dialog" aria-modal="true" aria-hidden="true" tabindex="-1">
        <div class="lang-card">
          <div class="lang-head"><span id="langTitle"></span><button class="icon-btn" data-close>${CLOSE}</button></div>
          <ul class="lang-grid">${LANGS.map((l) => `<li><button data-lang="${l}" lang="${l}" dir="${I18N[l].dir}"><span>${esc(I18N[l].label)}</span><small>${l.toUpperCase()}</small></button></li>`).join("")}</ul>
        </div>
      </div>`);

    const drawer = $("#drawer"), sheet = $("#langSheet"), menuBtn = $("#menuOpen");
    let lastFocus = null;
    const open = (which) => {
      close();
      lastFocus = document.activeElement;
      document.body.classList.add(which === "drawer" ? "drawer-open" : "sheet-open");
      const el = which === "drawer" ? drawer : sheet;
      el.setAttribute("aria-hidden", "false");
      if (which === "drawer") menuBtn.setAttribute("aria-expanded", "true");
      setTimeout(() => el.focus(), 50);
    };
    const close = () => {
      const was = document.body.classList.contains("drawer-open") || document.body.classList.contains("sheet-open");
      document.body.classList.remove("drawer-open", "sheet-open");
      drawer.setAttribute("aria-hidden", "true");
      sheet.setAttribute("aria-hidden", "true");
      menuBtn.setAttribute("aria-expanded", "false");
      if (was && lastFocus) lastFocus.focus({ preventScroll: true });
    };
    menuBtn.addEventListener("click", () => open("drawer"));
    $("#langOpen").addEventListener("click", () => open("sheet"));
    $("#scrim").addEventListener("click", close);
    sheet.addEventListener("click", (e) => { if (e.target === sheet) close(); });
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) close();
      const lb = e.target.closest("[data-lang]");
      if (lb) { setLang(lb.dataset.lang); close(); }
      if (e.target.closest(".drawer a")) close();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  }

  /* ---------- İçerik ---------- */
  const toolsNav = () => window.TOOLS_NAV && (window.TOOLS_NAV[lang] || window.TOOLS_NAV.en);
  const svg = (d, w = 1.7) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ARROW = '<span aria-hidden="true" class="arr">→</span>';

  function toolStrip() {
    const d = toolsNav(); if (!d) return "";
    const feat = new Set((d.feat || []).map((f) => f[0]));
    return `<nav class="tool-more" aria-label="${esc(d.title)}"><h3>${esc(d.title)}</h3><ul>${d.items.filter(([u]) => !feat.has(u)).map(([u, n]) => `<li><a href="${esc(u)}">${esc(n)}</a></li>`).join("")}<li><a class="all" href="${esc(d.url)}">${esc(d.all)}${ARROW}</a></li></ul></nav>`;
  }

  const toolRow = (u, n, s, ic) => `
            <a class="tool" href="${esc(u)}">
              <span class="tool-ico">${svg(ic)}</span>
              <span><strong>${esc(n)}</strong><span>${esc(s)}</span></span>${ARROW}
            </a>`;

  // "Free tools" link for the menus, from tools-nav.js
  function toolsLink(li) {
    const N = window.TOOLS_NAV; if (!N) return "";
    const d = N[lang] || N.en; if (!d.nav) return "";
    const a = `<a href="${esc(d.url)}">${esc(d.nav)}</a>`;
    return li ? `<li>${a}</li>` : a;
  }

  function render() {
    const L = I18N[lang] || I18N.en, booksUrl = `${lang === "en" ? "" : "/" + lang}/books/`;
    document.documentElement.lang = lang;
    document.documentElement.dir = L.dir || "ltr";
    document.title = t("meta.title");
    $('meta[name="description"]').setAttribute("content", t("meta.description"));

    $(".skip").textContent = t("a11y.skip");
    $("#langCode").textContent = lang.toUpperCase();
    $("#langOpen").setAttribute("aria-label", t("nav.language"));
    $("#langTitle").textContent = t("nav.language");
    $("#menuOpen").textContent = t("nav.menu");
    $(".drawer-close").innerHTML = CLOSE;
    $(".drawer-close").setAttribute("aria-label", t("nav.close"));
    $$("[data-lang]").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === lang));

    $("#navCenter").innerHTML = `
      <a href="#apps">${esc(t("nav.apps"))}</a>
      <a href="#studio">${esc(t("nav.studio"))}</a>
      <a href="/pulse/">News Pulse</a>
      <a href="/pdf-editor/">${esc(t("nav.pdf"))}</a>
      <a href="/doc-editor/">${esc(t("nav.doc"))}</a>
      <a href="/sheet-editor/">${esc(t("nav.sheet"))}</a>
      ${toolsLink()}
      <a href="${booksUrl}">${esc(t("nav.books"))}</a>
      <a href="#about">${esc(t("nav.about"))}</a>
      <a href="#contact">${esc(t("nav.contact"))}</a>`;

    $("#drawerBody").innerHTML = `
      <p class="drawer-label">${esc(t("nav.apps"))}</p>
      <ul class="drawer-apps">
        ${APPS.map((a) => `<li><a href="#${a.id}">${appIcon(a)}<span><strong><bdi>${esc(a.name)}</bdi></strong><small>${esc(t(`apps.${a.id}.category`))}</small></span></a></li>`).join("")}
      </ul>
      <p class="drawer-label">Avora</p>
      <ul class="drawer-links">
        <li><a href="#studio">${esc(t("nav.studio"))}</a></li>
        <li><a href="/pulse/">News Pulse</a></li>
        <li><a href="/pdf-editor/">${esc(t("nav.pdf"))}</a></li>
        <li><a href="/doc-editor/">${esc(t("nav.doc"))}</a></li>
        <li><a href="/sheet-editor/">${esc(t("nav.sheet"))}</a></li>
        ${toolsLink(true)}
        <li><a href="${booksUrl}">${esc(t("nav.books"))}</a></li>
        <li><a href="#about">${esc(t("nav.about"))}</a></li>
        <li><a href="#contact">${esc(t("nav.contact"))}</a></li>
        <li><a href="privacy.html">${esc(t("app.privacy"))}</a></li>
        <li><a href="${esc(SITE.impressum)}">${esc(t("footer.impressum"))}</a></li>
      </ul>
      <button class="drawer-lang" data-open-lang>${GLOBE}<span>${esc(L.label)}</span></button>`;
    $("[data-open-lang]").addEventListener("click", () => { $("#langOpen").click(); });

    // "Big ideas. Beautifully simple." -> iki satır
    const tagParts = (s) => {
      const m = String(s).match(/^(.+?[.。।،，])\s*(.+)$/);
      return m ? `<span>${esc(m[1])}</span> <span>${esc(m[2])}</span>` : esc(s);
    };

    const shown = STAGE.map((id) => APPS.find((a) => a.id === id)).filter((a) => a && screenFor(a));
    const mid = (shown.length - 1) / 2;
    const hero = `
      <section class="hero" id="top">
        <div class="wrap hero-copy">
          <h1 class="hero-title">${tagParts(t("hero.tagline"))}</h1>
          <p class="lead">${esc(t("hero.sub"))}</p>
          <div class="actions">
            <a class="btn btn-ink" href="#apps">${esc(t("hero.cta1"))}</a>
            <a class="btn btn-line" href="#about">${esc(t("hero.cta2"))}</a>
          </div>
        </div>
        <div class="stage">
          <div class="sun" aria-hidden="true"></div>
          <ul class="risers" aria-label="${esc(t("nav.apps"))}">
            ${shown.map((a, i) => { const d = Math.abs(i - mid); return `<li style="--d:${d};--drop:${(0.02 + 0.115 * d * d).toFixed(3)}"><a href="#${a.id}" aria-label="${esc(a.name)}">${phone(a, true)}</a></li>`; }).join("")}
          </ul>
        </div>
      </section>`;

    const live = APPS.filter((a) => a.status === "live"), next = APPS.filter((a) => a.status !== "live");
    const APPLE = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14"/></svg>`;
    const card = (a, wide, isLive) => {
      const soon = a.status === "soon";
      return `
        <article class="app${wide ? " wide" : ""}${isLive ? " live" : ""}" id="${a.id}" style="--tile:${a.tile};--on:${a.on}">
          <div class="app-id">${appIcon(a)}<div><h3><a href="${esc(a.folder)}"><bdi>${esc(a.name)}</bdi></a></h3><p>${esc(t(`apps.${a.id}.category`))}</p></div></div>
          <p class="tagline${t(`apps.${a.id}.tagline`).length > 84 ? " long" : ""}">${esc(t(`apps.${a.id}.tagline`))}</p>
          <div class="app-foot">
            ${a.appStore ? `<a class="store" href="${esc(a.appStore)}" rel="noopener">${APPLE}${esc(t("app.appStore"))}</a>` : ""}
            <p class="app-meta">
              <span>${platforms(a)}${soon ? ` · ${esc(t("app.soon"))}` : a.android === "soon" ? ` · <bdi>Android</bdi>: ${esc(t("app.soon"))}` : ""}</span>
              ${soon ? `<a href="${mailto(`${a.name}: ${t("app.notifySubject")}`)}">${esc(t("app.notify"))}</a>` : ""}
            </p>
          </div>
          <div class="app-art">${screenFor(a) ? phone(a) : `<img class="app-icon big-icon" src="${esc(a.icon)}" alt="" width="512" height="512" loading="lazy" decoding="async">`}</div>
        </article>`;
    };
    const liveWide = rowPlan(live.length), nextWide = rowPlan(next.length);

    const apps = `
      <section class="section apps" id="apps">
        <div class="wrap">
          <header class="sec-head">
            <h2>${esc(t("apps.title"))}</h2>
            <p class="lead">${esc(t("apps.body"))}</p>
          </header>
          <div class="app-grid">${live.map((a, i) => card(a, liveWide[i], true)).join("")}${next.map((a, i) => card(a, nextWide[i])).join("")}</div>
        </div>
      </section>`;

    const feat = (toolsNav() || {}).feat || [];
    const tools = `
      <section class="section tools" id="tools">
        <div class="wrap">
          <header class="sec-head">
            <h2>${esc(t("tools.title"))}</h2>
            <p class="lead">${esc(t("tools.eyebrow"))}</p>
          </header>
          <div class="tool-cols">
            <div class="pulse">
              <a class="pulse-head" href="/pulse/"><strong lang="en">News Pulse</strong><span>${esc(t("tools.pulse"))}</span></a>
              <ul class="pulse-list" id="pulseList" lang="en" dir="ltr"></ul>
            </div>
            <div>
              ${toolRow("/pdf-editor/", t("nav.pdf"), t("tools.pdf"), '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 17l1-3 5-5 2 2-5 5z"/>')}
              ${toolRow("/doc-editor/", t("nav.doc"), t("tools.doc"), '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 12.5l1.2 5 1.8-3.6 1.8 3.6 1.2-5"/>')}
              ${toolRow("/sheet-editor/", t("nav.sheet"), t("tools.sheet"), '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 14.75h18M9 4v16"/>')}
              ${feat.map((f) => toolRow(...f)).join("")}
              ${toolStrip()}
            </div>
          </div>
        </div>
      </section>`;

    const books = `
      <section class="section books" id="books">
        <div class="wrap books-grid">
          <a class="books-cover" href="${booksUrl}" tabindex="-1" aria-hidden="true"><img src="/books/img/read-it-again-detective-480.webp" srcset="/books/img/read-it-again-detective-480.webp 480w, /books/img/read-it-again-detective-960.webp 960w" sizes="(max-width: 899px) 60vw, 360px" alt="" width="960" height="1200" loading="lazy" decoding="async"></a>
          <div>
            <h2>${esc(t("books.title"))}</h2>
            <p class="lead">${esc(t("books.body"))}</p>
            <div class="books-foot"><a class="btn btn-ink" href="${booksUrl}">${esc(t("books.cta"))}</a><span>${esc(t("books.soon"))}</span></div>
          </div>
        </div>
      </section>`;

    const studio = `
      <section class="section studio" id="studio">
        <div class="wrap">
          <div class="studio-top">
            <h2>${esc(t("studio.title"))}</h2>
            <div class="studio-side">
              <p class="lead">${esc(t("studio.body"))}</p>
              <a class="btn btn-sun" href="${mailto("Avora Studio · " + t("studio.subject"))}">${esc(t("studio.cta"))}</a>
              <p class="note">${esc(t("contact.reply"))}</p>
            </div>
          </div>
          <ul class="trio">
            ${[1, 2, 3].map((n) => `<li><strong>${esc(t(`studio.s${n}t`))}</strong><span>${esc(t(`studio.s${n}`))}</span></li>`).join("")}
          </ul>
          <div class="studio-low">
            <div>
              <h3>${esc(t("studio.stepsTitle"))}</h3>
              <ol class="steps">
                ${[1, 2, 3].map((n) => `<li><i aria-hidden="true">${n}</i><strong>${esc(t(`studio.step${n}t`))}</strong><span>${esc(t(`studio.step${n}`))}</span></li>`).join("")}
              </ol>
              <p class="proof">${esc(t("studio.proof"))}</p>
            </div>
            <div>
              <h3>${esc(t("studio.faqTitle"))}</h3>
              <div class="faq">
                ${[1, 2, 3, 4, 5].map((n) => `<details><summary>${esc(t(`studio.q${n}`))}</summary><p>${esc(t(`studio.a${n}`))}</p></details>`).join("")}
              </div>
            </div>
          </div>
        </div>
      </section>`;

    const about = `
      <section class="section about" id="about">
        <div class="wrap">
          <div class="about-grid">
            <h2>${esc(t("about.title"))}</h2>
            <p class="lead">${esc(t("about.body"))} <b>${esc(t("about.privacy"))}</b></p>
          </div>
          <figure class="story" id="story">
            <video muted playsinline preload="none" width="1920" height="1080" poster="/assets/video/story-poster.jpg" src="/assets/video/story.mp4" aria-label="${esc([1, 2, 3, 4, 5, 6, 7, 8].map((n) => t(`story.c${n}`)).join(" "))}"></video>
            <figcaption aria-hidden="true"></figcaption>
            <button type="button" class="story-sound"></button>
            <button type="button" class="story-btn" aria-label="${esc(t("story.play"))}"></button>
          </figure>
          <div class="stats">
            <div><strong>${APPS.length}</strong><span>${esc(t("about.stat1"))}</span></div>
            <div><strong>${LANGS.length}</strong><span>${esc(t("about.stat2"))}</span></div>
            <div><strong>${svg('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>', 1.9)}</strong><span>${esc(t("about.stat3"))}</span></div>
          </div>
        </div>
      </section>`;

    const contact = `
      <section class="section contact" id="contact">
        <div class="wrap">
          <h2>${esc(t("contact.title"))}</h2>
          <p class="lead">${esc(t("contact.body"))}</p>
          <a class="mail" href="mailto:${esc(SITE.email)}" dir="ltr">${esc(SITE.email)}</a>
          <p class="note">${esc(t("contact.reply"))}</p>
          <p class="topics"><span>${esc(t("contact.topics"))}</span>
            <a href="${mailto(t("contact.support"))}">${esc(t("contact.support"))}</a>
            <a href="${mailto("Avora Studio · " + t("contact.business"))}">${esc(t("contact.business"))}</a>
            <a href="${mailto(t("contact.press"))}">${esc(t("contact.press"))}</a>
          </p>
          <footer class="site-footer">
            <a class="foot-logo" href="#top">${LOGO}<span>© ${SITE.year} ${esc(SITE.name)}</span></a>
            <span>${esc(t("footer.rights"))}</span>
            <nav class="foot-links">
              <a href="/pulse/">News Pulse</a>
              <a href="/pdf-editor/">${esc(t("nav.pdf"))}</a>
              <a href="/doc-editor/">${esc(t("nav.doc"))}</a>
              <a href="/sheet-editor/">${esc(t("nav.sheet"))}</a>
              ${toolsNav() ? `<a href="${esc(toolsNav().url)}">${esc(toolsNav().all)}</a>` : ""}
              <a href="${booksUrl}">${esc(t("nav.books"))}</a>
              <a href="privacy.html">${esc(t("app.privacy"))}</a>
              <a href="${esc(SITE.impressum)}">${esc(t("footer.impressum"))}</a>
              <a href="mailto:${esc(SITE.email)}">${esc(t("nav.contact"))}</a>
            </nav>
          </footer>
        </div>
      </section>`;

    $("#main").innerHTML = hero + apps + tools + books + studio + about + contact;
    fillPulse();
    story();
    stage3d();
    updateHeader();
  }

  /* ---------- Giriş sahnesi 3D (three.js): sayfa yüklendikten sonra gelir; WebGL yoksa düz telefonlar kalır ---------- */
  // Halkadaki sıra: ortadaki telefon ve sağından başlayarak diğerleri; ilk yedisi düz sahnedekiyle aynı yerde.
  const RING = ["1839cam", "halalfoodradar", "skinblush", "lighto", "kitescan", "tefter", "ovelo", "examencivique", "platesure", "pawlyn", "radarpilot", "okloop"];
  let scene3d = null, showApp = null;
  async function stage3d() {
    if (document.readyState !== "complete") await new Promise((ok) => window.addEventListener("load", ok, { once: true }));
    const force = /[?&]3d=force/.test(location.search), net = navigator.connection;
    if (scene3d === false || !window.WebGL2RenderingContext || !window.ResizeObserver || (net && net.saveData)) return;
    const el = $(".stage"), ring = [...RING, ...APPS.map((a) => a.id).filter((id) => !RING.includes(id))].map((id) => APPS.find((a) => a.id === id)).filter(Boolean);
    const at = (a, n) => ring[(ring.indexOf(a) + n + ring.length) % ring.length];
    const flat = () => { scene3d = false; $(".stage").classList.remove("is-3d"); $$(".stage3d, .stage .now").forEach((n) => n.remove()); };
    try {
      if (!scene3d) scene3d = (async () => {
        await new Promise((ok) => (window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 1500 }) : setTimeout(ok, 200)));
        const { create } = await import("./hero3d.js?v=a63d0b91");
        const s = await create({
          force, small: Math.min(screen.width, screen.height) < 700, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onFront: (app) => showApp && showApp(app.id),
          onOpen: () => $(".stage .now a").click()
        });
        s.onLost(flat);
        return s;
      })();
      const scene = await scene3d;
      if (!scene || !el.isConnected) return;
      const now = document.createElement("div");
      now.className = "now";
      now.innerHTML = `<button type="button">${svg('<path d="M14.5 5.5L8 12l6.5 6.5"/>', 2.2)}</button><a href="#apps"></a><button type="button">${svg('<path d="M9.5 5.5L16 12l-6.5 6.5"/>', 2.2)}</button>`;
      const [prev, link, next] = now.children;
      prev.addEventListener("click", () => scene.go(-1));
      next.addEventListener("click", () => scene.go(1));
      showApp = (id) => {
        const a = ring.find((x) => x.id === id);
        link.href = `#${a.id}`;
        link.innerHTML = `<strong><bdi>${esc(a.name)}</bdi></strong><span dir="auto">${esc(t(`apps.${a.id}.category`))}</span>`;
        prev.setAttribute("aria-label", at(a, -1).name);
        next.setAttribute("aria-label", at(a, 1).name);
      };
      el.append(now);
      await scene.attach(el, ring.map((a) => ({ id: a.id, name: a.name, tile: a.tile, on: a.on, icon: a.icon, src: screenFor(a), island: !!screenFor(a) && a.island !== false })));
      el.classList.add("is-3d");
      if (force) window.__scene = scene;
    } catch (e) { flat(); }
  }

  /* ---------- Hikâyemiz filmi: görününce oynar, yazılar ziyaretçinin dilinde ---------- */
  let storyWatch = null;
  function story() {
    const box = $("#story"), video = box.querySelector("video"), cap = box.querySelector("figcaption"), btn = box.querySelector(".story-btn"), snd = box.querySelector(".story-sound");
    const lines = [[0.7, 3.4], [5.4, 9.5], [13, 16.1], [18.6, 22], [23.1, 26.3], [27.2, 30.7], [32.2, 35.4], [37.3, 40.8]]; // saniye
    const icons = { play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14"/>', again: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4.5V9H9"/>' };
    let stopped = matchMedia("(prefers-reduced-motion: reduce)").matches; // kendiliğinden başlamasın
    const face = () => {
      const k = video.ended ? "again" : video.paused ? "play" : "pause";
      box.dataset.state = k;
      btn.innerHTML = svg(icons[k], 2.2);
      btn.setAttribute("aria-label", t(k === "pause" ? "story.pause" : "story.play"));
    };
    const play = () => { const p = video.play(); if (p) p.catch(face); };
    const toggle = () => { if (video.paused || video.ended) { stopped = false; play(); } else { stopped = true; video.pause(); } };
    ["play", "pause", "ended"].forEach((e) => video.addEventListener(e, face));
    video.addEventListener("timeupdate", () => {
      const i = lines.findIndex(([a, b]) => video.currentTime >= a && video.currentTime < b);
      if (i >= 0) cap.textContent = t(`story.c${i + 1}`);
      box.classList.toggle("has-line", i >= 0);
    });
    // Tarayıcılar sesli filmi kendiliğinden başlatmaz: sessiz başlar, ilk "Sesi aç" filmi baştan sesli oynatır
    let heard = false;
    const sound = () => {
      snd.innerHTML = `${svg(video.muted ? '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', 2)}<span>${esc(t(video.muted ? "story.soundOn" : "story.soundOff"))}</span>`;
      box.classList.toggle("is-loud", !video.muted);
    };
    snd.addEventListener("click", () => {
      video.muted = !video.muted;
      if (!video.muted) { if (!heard) video.currentTime = 0; heard = true; stopped = false; play(); }
      sound();
    });
    sound();
    btn.addEventListener("click", toggle);
    video.addEventListener("click", toggle);
    face();
    if (storyWatch) storyWatch.disconnect();
    if (!("IntersectionObserver" in window)) return;
    storyWatch = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!stopped && !video.ended) play(); } else if (!video.paused) video.pause();
    }, { threshold: 0.45 });
    storyWatch.observe(video);
  }

  /* ---------- News Pulse: latest three posts (English only) ---------- */
  let pulsePosts = null;
  function fillPulse() {
    const list = $("#pulseList");
    if (!list) return;
    const draw = (posts) => {
      const fmt = (d) => { try { return new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }); } catch (e) { return d; } };
      list.innerHTML = posts.slice(0, 3).map((p) => `
        <li><a href="/pulse/${encodeURIComponent(p.slug)}/">
          ${p.image ? `<img src="/pulse/img/${encodeURIComponent(p.image)}" alt="" width="960" height="640" loading="lazy" decoding="async">` : ""}
          <span><small>${esc(p.tag || "News")} · ${esc(fmt(p.date))}</small><b>${esc(p.title)}</b></span>
        </a></li>`).join("");
    };
    if (pulsePosts) return draw(pulsePosts);
    fetch("/pulse/posts.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : []))
      .then((posts) => {
        pulsePosts = (Array.isArray(posts) ? posts : [])
          .filter((p) => p && p.slug && p.title)
          .sort((a, b) => `${b.date} ${b.time || ""}`.localeCompare(`${a.date} ${a.time || ""}`));
        if ($("#pulseList")) draw(pulsePosts);
      })
      .catch(() => {});
  }

  function setLang(l) {
    if (!I18N[l] || l === lang) return;
    lang = l;
    try { localStorage.setItem(STORE_KEY, l); } catch (e) {}
    const url = new URL(location.href);
    url.searchParams.delete("lang");
    history.replaceState(null, "", url);
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }

  /* ---------- Kaydırınca üst menünün altına ince çizgi ---------- */
  function updateHeader() {
    $("#siteHeader").classList.toggle("is-scrolled", window.scrollY > 8);
  }

  chrome();
  render();
  window.addEventListener("scroll", updateHeader, { passive: true });
})();
