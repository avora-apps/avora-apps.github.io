/* Avora Apps — ana sayfa. İçerik: apps.js (uygulamalar) ve i18n.js (metinler). */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LANGS = Object.keys(I18N);
  const STORE_KEY = "avora.lang";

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
  const CHEVRON = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function appIcon(a, cls = "") {
    if (a.icon) return `<img class="app-icon ${cls}" src="${esc(a.icon)}" alt="" width="64" height="64" loading="lazy" decoding="async">`;
    return `<span class="app-icon mono ${cls}" style="--a:${a.accent}" aria-hidden="true">${esc(a.name.charAt(0))}</span>`;
  }

  // Real screen in the visitor's language, else English, else the drawn mockup.
  function screenFor(a) {
    const langs = (a.screens || "").split(" ").filter(Boolean);
    const l = langs.includes(lang) ? lang : (langs.includes("en") ? "en" : "");
    return l ? `assets/img/screens/${a.id}-${l}.webp` : "";
  }

  function phone(a) {
    const src = screenFor(a);
    const shell = (inner, cls = "") => `
      <div class="phone${cls}" style="--a:${a.accent};--a2:${a.accent2 || a.accent};--pbg:${a.bg}" data-mode="${a.mode}" aria-hidden="true">
        <div class="phone-screen">${inner}</div>
      </div>`;
    if (src) {
      return shell(`
          <img class="phone-shot" src="${src}" alt="" width="720" height="1560" loading="lazy" decoding="async">
          ${a.island === false ? "" : '<div class="phone-island"></div>'}`, " has-shot");
    }
    return shell(`
          <div class="phone-island"></div>
          <div class="phone-status"><span>9:41</span><span class="bars"><i></i><i></i><i></i></span></div>
          <div class="phone-hero">${appIcon(a, "lg")}<strong>${esc(a.name)}</strong></div>
          <div class="phone-ui">
            <span class="ui-card wide"><i></i><i class="s"></i></span>
            <span class="ui-card"><i></i></span><span class="ui-card accent"><i></i></span>
            <span class="ui-row"><b></b><i></i></span>
            <span class="ui-row"><b></b><i class="s"></i></span>
          </div>
          <div class="phone-home"></div>`);
  }

  const mailto = (subject) => `mailto:${esc(SITE.email)}?subject=${encodeURIComponent(subject)}`;
  const platforms = (a) => [a.ios === true && "iOS", a.android === true && "Android"].filter(Boolean).join(" · ");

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
  function toolStrip() {
    const N = window.TOOLS_NAV; if (!N) return "";
    const d = N[lang] || N.en;
    const feat = new Set((d.feat || []).map((f) => f[0]));
    return `<nav class="tool-strip reveal" aria-label="${esc(d.title)}"><h3>${esc(d.title)}</h3><ul>${d.items.filter(([u]) => !feat.has(u)).map(([u, n]) => `<li><a href="${esc(u)}">${esc(n)}</a></li>`).join("")}<li><a class="all" href="${esc(d.url)}">${esc(d.all)} <span aria-hidden="true" class="arr">→</span></a></li></ul></nav>`;
  }

  // "Free tools" link for the menus, from tools-nav.js
  function toolsLink(li) {
    const N = window.TOOLS_NAV; if (!N) return "";
    const d = N[lang] || N.en; if (!d.nav) return "";
    const a = `<a href="${esc(d.url)}">${esc(d.nav)}</a>`;
    return li ? `<li>${a}</li>` : a;
  }

  function featTools() {
    const N = window.TOOLS_NAV; if (!N) return "";
    const d = N[lang] || N.en; if (!d.feat || !d.feat.length) return "";
    return `<div class="tool-grid tool-feat">${d.feat.map(([u, n, s, ic]) => `
            <a class="tool reveal" href="${esc(u)}">
              <span class="tool-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></span>
              <strong>${esc(n)}</strong><span>${esc(s)}</span>
              <span class="go">${esc(t("tools.open"))}<span aria-hidden="true" class="arr">→</span></span>
            </a>`).join("")}
          </div>`;
  }

  function render() {
    const L = I18N[lang] || I18N.en;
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
      ${toolsLink()}
      <a href="#about">${esc(t("nav.about"))}</a>
      <a href="#contact">${esc(t("nav.contact"))}</a>`;

    $("#drawerBody").innerHTML = `
      <p class="drawer-label">${esc(t("nav.apps"))}</p>
      <ul class="drawer-apps">
        ${APPS.map((a) => `<li><a href="#${a.id}">${appIcon(a)}<span><strong>${esc(a.name)}</strong><small>${esc(t(`apps.${a.id}.category`))}</small></span></a></li>`).join("")}
      </ul>
      <p class="drawer-label">Avora</p>
      <ul class="drawer-links">
        <li><a href="#studio">${esc(t("nav.studio"))}</a></li>
        <li><a href="/pulse/">News Pulse</a></li>
        <li><a href="/pdf-editor/">${esc(t("nav.pdf"))}</a></li>
        <li><a href="/doc-editor/">${esc(t("nav.doc"))}</a></li>
        ${toolsLink(true)}
        <li><a href="#about">${esc(t("nav.about"))}</a></li>
        <li><a href="#contact">${esc(t("nav.contact"))}</a></li>
        <li><a href="privacy.html">${esc(t("app.privacy"))}</a></li>
        <li><a href="${esc(SITE.impressum)}">${esc(t("footer.impressum"))}</a></li>
      </ul>
      <button class="drawer-lang" data-open-lang>${GLOBE}<span>${esc(L.label)}</span></button>`;
    $("[data-open-lang]").addEventListener("click", () => { $("#langOpen").click(); });

    // "Big ideas. Beautifully simple." -> second sentence gets the dawn accent.
    const tagParts = (s) => {
      const m = String(s).match(/^(.+?[.。।،，])\s*(.+)$/);
      return m ? `${esc(m[1])} <em>${esc(m[2])}</em>` : esc(s);
    };

    const hero = `
      <section class="hero" data-theme="dark" id="top">
        <div class="sky" aria-hidden="true"><div class="stars"></div><div class="glow"></div><div class="sun"></div><div class="haze"></div></div>
        <div class="hero-inner">
          <p class="kicker reveal">${LOGO}<span>Avora Apps</span></p>
          <h1 class="hero-title reveal">${tagParts(t("hero.tagline"))}</h1>
          <p class="hero-sub reveal">${esc(t("hero.sub"))}</p>
          <div class="actions reveal">
            <a class="btn btn-sun" href="#apps">${esc(t("hero.cta1"))}</a>
            <a class="btn btn-ghost" href="#about">${esc(t("hero.cta2"))}</a>
          </div>
        </div>
        <ul class="orbit" aria-label="${esc(t("nav.apps"))}" style="--n:${APPS.length}">
          ${APPS.map((a, i) => `<li style="--i:${i}"><a href="#${a.id}" title="${esc(a.name)}">${appIcon(a)}<span class="sr">${esc(a.name)}</span></a></li>`).join("")}
        </ul>
      </section>`;

    const card = (a) => {
      const soon = a.status === "soon";
      return `
        <article class="app-card reveal" id="${a.id}" data-mode="${a.mode}" style="--bg:${a.bg};--a:${a.accent};--a2:${a.accent2 || a.accent}">
          <div class="card-text">
            <div class="card-id">${appIcon(a)}<div><h3><a href="${esc(a.folder)}">${esc(a.name)}</a></h3><p class="cat">${esc(t(`apps.${a.id}.category`))}</p></div></div>
            <p class="tagline">${esc(t(`apps.${a.id}.tagline`))}</p>
            <p class="meta"><span>${platforms(a)}</span>${soon ? `<span class="chip">${esc(t("app.soon"))}</span>` : a.android === "soon" ? `<span class="chip">Android: ${esc(t("app.soon"))}</span>` : ""}</p>
            <p class="card-links">
              <a class="go" href="${esc(a.folder)}">${esc(t("app.learn"))}<span aria-hidden="true" class="arr">→</span></a>
              ${a.appStore ? `<a class="store" href="${esc(a.appStore)}" rel="noopener">${esc(t("app.appStore"))}</a>` : ""}
              <a href="${esc(a.folder)}privacy.html">${esc(t("app.privacy"))}</a>
              ${soon ? `<a href="${mailto(`${a.name}: ${t("app.notifySubject")}`)}">${esc(t("app.notify"))}</a>` : ""}
            </p>
          </div>
          <div class="card-visual">${phone(a)}</div>
        </article>`;
    };

    const apps = `
      <section class="section apps" data-theme="dark" id="apps">
        <div class="wrap">
          <header class="sec-head reveal">
            <p class="eyebrow">${esc(t("apps.eyebrow"))}</p>
            <h2>${esc(t("apps.title"))}</h2>
            <p class="lead">${esc(t("apps.body"))}</p>
          </header>
          <div class="app-grid">${APPS.map(card).join("")}</div>
        </div>
      </section>`;

    const tools = `
      <section class="section tools" data-theme="dark" id="tools">
        <div class="wrap">
          <header class="sec-head reveal">
            <p class="eyebrow">${esc(t("tools.eyebrow"))}</p>
            <h2>${esc(t("tools.title"))}</h2>
          </header>
          <div class="tool-grid">
            <div class="tool tool-pulse reveal">
              <a class="tool-main" href="/pulse/">
                <span class="tool-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-6 4 13 2.5-7H21"/></svg></span>
                <strong lang="en">News Pulse</strong><span>${esc(t("tools.pulse"))}</span>
                <span class="go">${esc(t("tools.open"))}<span aria-hidden="true" class="arr">→</span></span>
              </a>
              <ul class="pulse-list" id="pulseList" lang="en" dir="ltr"></ul>
            </div>
            <a class="tool reveal" href="/pdf-editor/">
              <span class="tool-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 17l1-3 5-5 2 2-5 5z"/></svg></span>
              <strong>${esc(t("nav.pdf"))}</strong><span>${esc(t("tools.pdf"))}</span>
              <span class="doc-art" aria-hidden="true"><i></i><i></i><i><b></b><b></b><b></b><b class="sig"></b></i></span>
              <span class="go">${esc(t("tools.open"))}<span aria-hidden="true" class="arr">→</span></span>
            </a>
            <a class="tool reveal" href="/doc-editor/">
              <span class="tool-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 12.5l1.2 5 1.8-3.6 1.8 3.6 1.2-5"/></svg></span>
              <strong>${esc(t("nav.doc"))}</strong><span>${esc(t("tools.doc"))}</span>
              <span class="doc-art doc-w" aria-hidden="true"><i></i><i></i><i><b></b><b></b><b></b><b></b><b class="cur"></b></i></span>
              <span class="go">${esc(t("tools.open"))}<span aria-hidden="true" class="arr">→</span></span>
            </a>
          </div>
          ${featTools()}
          ${toolStrip()}
        </div>
      </section>`;

    const STUDIO_ICONS = [
      `<path d="M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M11 18h2"/>`,
      `<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 8h18M8 21h8"/>`,
      `<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="8" cy="8" r="1.5"/>`
    ];
    const studio = `
      <section class="section studio" data-theme="dark" id="studio">
        <div class="wrap">
          <div class="studio-top">
            <header class="sec-head reveal">
              <p class="eyebrow" lang="en">${esc(t("studio.eyebrow"))}</p>
              <h2>${esc(t("studio.title"))}</h2>
              <p class="lead">${esc(t("studio.body"))}</p>
              <div class="actions">
                <a class="btn btn-ink" href="${mailto("Avora Studio · " + t("studio.subject"))}">${esc(t("studio.cta"))}</a>
              </div>
              <p class="note">${esc(t("contact.reply"))}</p>
            </header>
            <ul class="services reveal">
              ${[1, 2, 3].map((n) => `<li><span class="svc-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${STUDIO_ICONS[n - 1]}</svg></span><div><strong>${esc(t(`studio.s${n}t`))}</strong><span>${esc(t(`studio.s${n}`))}</span></div></li>`).join("")}
            </ul>
          </div>
          <h3 class="sub reveal">${esc(t("studio.stepsTitle"))}</h3>
          <ol class="steps reveal">
            ${[1, 2, 3].map((n) => `<li><span class="step-no">0${n}</span><strong>${esc(t(`studio.step${n}t`))}</strong><span>${esc(t(`studio.step${n}`))}</span></li>`).join("")}
          </ol>
          <p class="proof reveal">${esc(t("studio.proof"))}</p>
          <div class="faq-wrap reveal">
            <h3 class="sub">${esc(t("studio.faqTitle"))}</h3>
            <div class="faq">
              ${[1, 2, 3, 4, 5].map((n) => `<details><summary>${esc(t(`studio.q${n}`))}</summary><p>${esc(t(`studio.a${n}`))}</p></details>`).join("")}
            </div>
          </div>
        </div>
      </section>`;

    const about = `
      <section class="section about" data-theme="dark" id="about">
        <div class="sky" aria-hidden="true"><div class="glow"></div><div class="sun"></div></div>
        <div class="wrap about-inner reveal">
          <div class="about-mark">${LOGO}</div>
          <p class="eyebrow">${esc(t("about.eyebrow"))}</p>
          <h2>${esc(t("about.title"))}</h2>
          <p class="lead">${esc(t("about.body"))}</p>
          <div class="stats">
            <div><strong>${APPS.length}</strong><span>${esc(t("about.stat1"))}</span></div>
            <div><strong>${LANGS.length}</strong><span>${esc(t("about.stat2"))}</span></div>
            <div><strong><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg></strong><span>${esc(t("about.stat3"))}</span></div>
          </div>
          <p class="privacy-line">${esc(t("about.privacy"))}</p>
        </div>
      </section>`;

    const contact = `
      <section class="section contact" data-theme="dark" id="contact">
        <div class="wrap contact-inner reveal">
          <p class="eyebrow">${esc(t("contact.eyebrow"))}</p>
          <h2>${esc(t("contact.title"))}</h2>
          <p class="lead">${esc(t("contact.body"))}</p>
          <a class="mail" href="mailto:${esc(SITE.email)}" dir="ltr">${esc(SITE.email)}</a>
          <p class="note">${esc(t("contact.reply"))}</p>
          <p class="topics"><span>${esc(t("contact.topics"))}</span>
            <a href="${mailto(t("contact.support"))}">${esc(t("contact.support"))}</a>
            <a href="${mailto("Avora Studio · " + t("contact.business"))}">${esc(t("contact.business"))}</a>
            <a href="${mailto(t("contact.press"))}">${esc(t("contact.press"))}</a>
          </p>
        </div>
        <footer class="site-footer wrap">
          <a class="foot-logo" href="#top">${LOGO}<span>© ${SITE.year} ${esc(SITE.name)}</span></a>
          <nav class="foot-links">
            <a href="/pulse/">News Pulse</a>
            <a href="/pdf-editor/">${esc(t("nav.pdf"))}</a>
            <a href="/doc-editor/">${esc(t("nav.doc"))}</a>
            ${window.TOOLS_NAV ? `<a href="${esc((window.TOOLS_NAV[lang] || window.TOOLS_NAV.en).url)}">${esc((window.TOOLS_NAV[lang] || window.TOOLS_NAV.en).all)}</a>` : ""}
            <a href="privacy.html">${esc(t("app.privacy"))}</a>
            <a href="${esc(SITE.impressum)}">${esc(t("footer.impressum"))}</a>
            <a href="mailto:${esc(SITE.email)}">${esc(t("nav.contact"))}</a>
          </nav>
          <span class="foot-rights">${esc(t("footer.rights"))}</span>
        </footer>
      </section>`;

    $("#main").innerHTML = hero + apps + tools + studio + about + contact;
    fillPulse();
    reveal();
    updateHeader();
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
          ${p.image ? `<img src="/pulse/img/${encodeURIComponent(p.image)}" alt="" width="96" height="64" loading="lazy" decoding="async">` : ""}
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

  /* ---------- Header rengi bölüme göre ---------- */
  function updateHeader() {
    const hdr = $("#siteHeader");
    const y = 28;
    for (const s of $$("[data-theme]", $("#main"))) {
      const r = s.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) { hdr.dataset.on = s.dataset.theme; break; }
    }
    hdr.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  /* ---------- Görünür olunca belirme ---------- */
  let io;
  function reveal() {
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.15 });
    $$(".reveal").forEach((el) => io.observe(el));
  }

  chrome();
  render();
  window.addEventListener("scroll", updateHeader, { passive: true });
  window.addEventListener("resize", updateHeader);
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("ready")));
})();
