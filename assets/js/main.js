/* Avora Apps — ana sayfa. İçerik: apps.js (uygulamalar) ve i18n.js (metinler). */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LANGS = Object.keys(I18N);
  const STORE_KEY = "avora.lang";
  // Girişte güneşin önündeki üç telefon (ortadaki öne çıkar).
  // Kendi sayfası yalnız kökte olan uygulamalar (dil klasörlerinde yok).
  const ROOT_ONLY = ["examencivique"];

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
    if (a.icon) return `<img class="app-icon ${cls}" src="/${esc(a.icon)}" alt="" width="64" height="64" loading="lazy" decoding="async">`;
    return `<span class="app-icon mono ${cls}" style="--a:${a.accent}" aria-hidden="true">${esc(a.name.charAt(0))}</span>`;
  }

  // Ziyaretçinin dilinde gerçek ekran, yoksa İngilizce, o da yoksa eldeki ilk dil.
  function screenFor(a) {
    const langs = (a.screens || "").split(" ").filter(Boolean);
    const l = langs.includes(lang) ? lang : (langs.includes("en") ? "en" : langs[0] || "");
    return l ? `/assets/img/screens/${a.id}-${l}.webp` : "";
  }

  function phone(a, first) {
    return `
      <div class="phone" aria-hidden="true">
        <img class="phone-shot" src="${screenFor(a)}" alt="" width="720" height="1560" ${first ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>
        ${a.island === false ? "" : '<span class="phone-island"></span>'}
      </div>`;
  }

  const appUrl = (a) => (lang === "en" || ROOT_ONLY.includes(a.id) ? `/${a.folder}` : `/${lang}/${a.folder}`);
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

  const EDITORS = [
    ["pdf", "/pdf-editor/", `<rect x="34" y="22" width="150" height="190" rx="10" fill="#fff"/><path d="M54 52h62M54 74h110M54 92h110M54 110h84" stroke="#d9d4cf" stroke-width="8" stroke-linecap="round"/><path d="M54 92h74" stroke="#ffd257" stroke-width="16" opacity=".75"/><path d="M60 158c14-22 22-20 20-6s6 14 14-2 14-14 12-2 8 10 26-4" fill="none" stroke="#17324a" stroke-width="4.5" stroke-linecap="round"/><g transform="translate(150 96) rotate(38)"><rect width="20" height="82" rx="4" fill="#ff6b3d"/><path d="M0 82h20l-10 22z" fill="#ffe3c2"/><path d="M6.5 96h7l-3.500 8z" fill="#17324a"/><rect width="20" height="12" rx="4" fill="#17324a"/></g>`],
    ["doc", "/doc-editor/", `<rect x="34" y="22" width="150" height="190" rx="10" fill="#fff"/><path d="M54 56h78" stroke="#17324a" stroke-width="13" stroke-linecap="round"/><path d="M54 84h110M54 102h110M54 120h66" stroke="#cfdbe2" stroke-width="8" stroke-linecap="round"/><path d="M130 110v20" stroke="#ff6b3d" stroke-width="4" stroke-linecap="round"/><rect x="54" y="142" width="110" height="70" rx="6" fill="#a9d5ea"/><path d="M54 200l32-34 22 22 18-16 38 38H54z" fill="#2f6f92"/><circle cx="142" cy="162" r="9" fill="#ffc23a"/>`],
    ["sheet", "/sheet-editor/", `<rect x="24" y="22" width="172" height="190" rx="10" fill="#fff"/><path d="M24 32a10 10 0 0 1 10-10h152a10 10 0 0 1 10 10v20H24z" fill="#2f8a63"/><path d="M24 82h172M24 112h172M24 142h172M81 52v160M138 52v160" stroke="#d5e3da" stroke-width="3"/><path d="M38 67h26M38 97h20M38 127h28M95 67h26M95 97h20M95 127h26" stroke="#b7c9be" stroke-width="7" stroke-linecap="round"/><rect x="139" y="83" width="56" height="28" fill="#fff" stroke="#ff6b3d" stroke-width="4"/><path d="M150 97h30" stroke="#17324a" stroke-width="7" stroke-linecap="round"/><rect x="40" y="176" width="16" height="36" fill="#ffc23a"/><rect x="62" y="160" width="16" height="52" fill="#ff8a5c"/><rect x="84" y="168" width="16" height="44" fill="#ffc23a"/>`]
  ];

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
      <a href="${booksUrl}">${esc(t("nav.books"))}</a>
      <a href="#studio">${esc(t("nav.studio"))}</a>
      <a href="/pulse/">News Pulse</a>
      <a href="/pdf-editor/">${esc(t("nav.pdf"))}</a>
      <a href="/doc-editor/">${esc(t("nav.doc"))}</a>
      <a href="/sheet-editor/">${esc(t("nav.sheet"))}</a>
      ${toolsLink()}
      <a href="#about">${esc(t("nav.about"))}</a>
      <a href="#contact">${esc(t("nav.contact"))}</a>`;

    $("#drawerBody").innerHTML = `
      <p class="drawer-label">${esc(t("nav.apps"))}</p>
      <ul class="drawer-apps">
        ${APPS.map((a) => `<li><a href="${appUrl(a)}">${appIcon(a)}<span><strong><bdi>${esc(a.name)}</bdi></strong><small>${esc(t(`apps.${a.id}.category`))}</small></span></a></li>`).join("")}
      </ul>
      <p class="drawer-label">Avora</p>
      <ul class="drawer-links">
        <li><a href="${booksUrl}">${esc(t("nav.books"))}</a></li>
        <li><a href="#studio">${esc(t("nav.studio"))}</a></li>
        <li><a href="/pulse/">News Pulse</a></li>
        <li><a href="/pdf-editor/">${esc(t("nav.pdf"))}</a></li>
        <li><a href="/doc-editor/">${esc(t("nav.doc"))}</a></li>
        <li><a href="/sheet-editor/">${esc(t("nav.sheet"))}</a></li>
        ${toolsLink(true)}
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
    const scene = (n, cls, first) => `<picture class="${cls}"><source media="(max-width: 799px)" srcset="/assets/img/manzara/${n}-m.webp"><img src="/assets/img/manzara/${n}.webp" alt="" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;

    // 1. Gün doğumu
    const copy = `
          <h1>${tagParts(t("hero.tagline"))}</h1>
          <p class="lead">${esc(t("hero.sub"))}</p>
          <div class="actions">
            <a class="btn btn-sun" href="#apps">${esc(t("nav.apps"))}</a>
            <a class="btn btn-glass" href="${booksUrl}">${esc(t("nav.books"))}</a>
            <a class="btn btn-glass" href="#studio">${esc(t("hero.web"))}</a>
            <a class="btn btn-glass" href="#tools">${esc((toolsNav() || {}).nav || t("tools.title"))}</a>
          </div>`;

    // 2. Hemen kullanılan araçlar
    const N = toolsNav() || { items: [], feat: [] }, featUrls = new Set(N.feat.map((f) => f[0]));
    const tools = `
      <section class="section tools" id="tools">
        <div class="wrap">
          <header class="sec-head"><h2>${esc(t("tools.title"))}</h2><p class="lead">${esc(t("tools.eyebrow"))}</p></header>
          <ul class="editors">
            ${EDITORS.map(([k, u, art]) => `<li class="ed-${k}"><a href="${u}"><span><strong>${esc(t(`nav.${k}`))}</strong><span>${esc(t(`tools.${k}`))}</span></span><svg viewBox="0 0 220 200" aria-hidden="true">${art}</svg></a></li>`).join("")}
          </ul>
          <ul class="feat">
            ${N.feat.map(([u, n, d, ic]) => `<li><a href="${esc(u)}"><span class="tool-ico">${svg(ic)}</span><span><strong>${esc(n)}</strong><span>${esc(d)}</span></span></a></li>`).join("")}
          </ul>
          <ul class="all-tools">
            ${N.items.filter(([u]) => !featUrls.has(u) && !/(add-page-numbers|delete-pdf-pages)/.test(u)).map(([u, n]) => `<li><a href="${esc(u)}">${esc(n)}</a></li>`).join("")}
            <li><a class="all" href="${esc(N.url)}">${esc(N.all)}${ARROW}</a></li>
          </ul>
        </div>
      </section>`;

    // 3. Uygulamalar: mağazadakiler büyük, yakında çıkacaklar sade liste
    const live = APPS.filter((a) => a.status === "live"), next = APPS.filter((a) => a.status !== "live");
    const DOWN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14"/></svg>';
    const storeLink = (url, key) => url ? `<a class="store" href="${esc(url)}" rel="noopener">${DOWN}${esc(t(key))}</a>` : "";
    const stores = (a) => a.googlePlay ? `<div class="stores">${storeLink(a.appStore, "app.appStore")}${storeLink(a.googlePlay, "app.googlePlay")}</div>` : storeLink(a.appStore, "app.appStore");
    const apps = `
      <section class="section apps" id="apps">
        <div class="wrap">
          <header class="sec-head"><h2>${esc(t("apps.title"))}</h2><p class="lead">${esc(t("apps.body"))}</p></header>
          <div class="live">
            ${live.map((a) => `
            <article class="app" id="${a.id}" style="--tile:${a.tile};--on:${a.on}">
              <div class="app-id">${appIcon(a)}<div><h3><a href="${appUrl(a)}"><bdi>${esc(a.name)}</bdi></a></h3><p>${esc(t(`apps.${a.id}.category`))}</p></div></div>
              <p class="tagline${t(`apps.${a.id}.tagline`).length > 70 ? " long" : ""}">${esc(t(`apps.${a.id}.tagline`))}</p>
              ${stores(a)}
              <p class="app-meta">${platforms(a)}${a.android === "soon" ? ` · <bdi>Android</bdi>: ${esc(t("app.soon"))}` : ""}</p>
              <div class="app-art">${screenFor(a) ? phone(a) : `<img class="big-icon" src="/${esc(a.icon)}" alt="" width="512" height="512" loading="lazy" decoding="async">`}</div>
            </article>`).join("")}
          </div>
          <div class="soon-head"><h3>${esc(t("app.soon"))}</h3><a href="${mailto(`Avora Apps: ${t("app.notifySubject")}`)}">${esc(t("app.notify"))}</a></div>
          <ul class="soon">
            ${next.map((a) => `<li id="${a.id}"><a href="${appUrl(a)}">${appIcon(a)}<span><strong><bdi>${esc(a.name)}</bdi></strong><small>${esc(t(`apps.${a.id}.category`))}</small><span>${esc(t(`apps.${a.id}.tagline`))}</span></span></a></li>`).join("")}
          </ul>
        </div>
      </section>`;

    // 4. Kitap: kapaktaki liman gecesi
    const books = `
      <section class="section books" id="books">
        <div class="wrap books-grid">
          <a class="books-pile" href="${booksUrl}" tabindex="-1" aria-hidden="true">
            <img class="page" src="/books/img/read-it-again-detective-p12.webp" alt="" width="1280" height="1600" loading="lazy" decoding="async">
            <span class="cover tome tome-detective"><span><img src="/books/img/read-it-again-detective-480.webp" srcset="/books/img/read-it-again-detective-480.webp 480w, /books/img/read-it-again-detective-960.webp 960w" sizes="(max-width: 899px) 52vw, 340px" alt="" width="960" height="1200" loading="lazy" decoding="async"><img class="spine" src="/books/img/read-it-again-detective-spine.webp" alt="" width="64" height="1000" loading="lazy" decoding="async"><i></i></span></span>
          </a>
          <div>
            <h2>${esc(t("books.title"))}</h2>
            <p class="lead">${esc(t("books.body"))}</p>
            <div class="books-foot"><a class="btn btn-sun" href="${booksUrl}">${esc(t("books.cta"))}</a><a class="btn btn-glass" href="https://www.amazon.com/dp/B0HYKTJ8LT" rel="noopener">${esc(t("books.buy"))}</a></div>
          </div>
        </div>
      </section>`;

    // 5. News Pulse
    const pulse = `
      <section class="section pulse" id="pulse">
        <div class="wrap">
          <header class="sec-head"><h2><a href="/pulse/" lang="en">News Pulse</a></h2><p class="lead">${esc(t("tools.pulse"))}</p></header>
          <ul class="pulse-list" id="pulseList" lang="en" dir="ltr"></ul>
        </div>
      </section>`;

    // 6. İşletmeler
    const studio = `
      <section class="section studio" id="studio">
        <div class="wrap">
          <div class="studio-top">
            <div>
              <h2>${esc(t("studio.title"))}</h2>
              <p class="lead">${esc(t("studio.body"))}</p>
              <a class="btn btn-ink" href="${mailto("Avora Studio · " + t("studio.subject"))}">${esc(t("studio.cta"))}</a>
              <p class="note">${esc(t("contact.reply"))}</p>
            </div>
            <img src="/assets/img/manzara/dukkan.webp" alt="" width="1400" height="1000" loading="lazy" decoding="async">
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

    // 7. Hikâyemiz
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
        </div>
      </section>`;

    // 8. Gece: iletişim ve alt bilgi
    const contact = `
      <section class="contact" id="contact">
        <div class="view" aria-hidden="true">${scene("son", "")}</div>
        <div class="wrap contact-copy">
          <h2>${esc(t("contact.title"))}</h2>
          <p class="lead">${esc(t("contact.body"))}</p>
          <a class="mail" href="mailto:${esc(SITE.email)}" dir="ltr">${esc(SITE.email)}</a>
          <p class="topics"><span>${esc(t("contact.topics"))}</span>
            <a href="${mailto(t("contact.support"))}">${esc(t("contact.support"))}</a>
            <a href="${mailto("Avora Studio · " + t("contact.business"))}">${esc(t("contact.business"))}</a>
            <a href="${mailto(t("contact.press"))}">${esc(t("contact.press"))}</a>
          </p>
        </div>
        <footer class="site-footer wrap">
          <a class="foot-logo" href="#top">${LOGO}<span>© ${SITE.year} ${esc(SITE.name)}</span></a>
          <span>${esc(t("footer.rights"))}</span>
          <nav class="foot-links">
            <a href="/pulse/">News Pulse</a>
            <a href="/pdf-editor/">${esc(t("nav.pdf"))}</a>
            <a href="/doc-editor/">${esc(t("nav.doc"))}</a>
            <a href="/sheet-editor/">${esc(t("nav.sheet"))}</a>
            <a href="${esc(N.url)}">${esc(N.all)}</a>
            <a href="${booksUrl}">${esc(t("nav.books"))}</a>
            <a href="privacy.html">${esc(t("app.privacy"))}</a>
            <a href="${esc(SITE.impressum)}">${esc(t("footer.impressum"))}</a>
            <a href="mailto:${esc(SITE.email)}">${esc(t("nav.contact"))}</a>
          </nav>
        </footer>
      </section>`;

    // Giriş (manzara; kitap, telefon ve web sitesi) index.html'de durur ve hiç silinmez; silinirse resimler bir kaybolup yeniden gelir.
    const top = $("#top");
    while (top.nextSibling) top.nextSibling.remove();
    top.insertAdjacentHTML("afterend", tools + apps + books + pulse + studio + about + contact);
    $(".hero-copy", top).innerHTML = copy;
    stage(booksUrl);
    if (lang === "tr") syllables($("#main"));
    fillPulse();
    story();
    updateHeader();
  }

  /* ---------- Girişte yaptığımız üç iş: kitap, uygulama, web sitesi. Resimler önce hazırlanır, sonra tek seferde görünür ---------- */
  let stageRun = 0;
  function stage(booksUrl) {
    const run = ++stageRun, ul = $(".trio-phones"), [book, app, site] = ul.querySelectorAll("a");
    const a = APPS.find((x) => x.id === "1839cam"), old = $(".phone-shot", app), src = screenFor(a);
    book.href = booksUrl;
    book.setAttribute("aria-label", t("nav.books"));
    app.href = appUrl(a);
    app.setAttribute("aria-label", a.name);
    site.setAttribute("aria-label", t("hero.web"));
    $("p", site).textContent = t("hero.sample");
    const ready = [...$$("img", book), $("img", site)].map((i) => i.decode().catch(() => {}));
    if (old.getAttribute("src") === src) ready.push(old.decode().catch(() => {}));
    else {
      const img = new Image(720, 1560);
      img.className = "phone-shot"; img.alt = ""; img.fetchPriority = "high"; img.src = src;
      ready.push(img.decode().catch(() => {}).then(() => { if (run === stageRun) old.replaceWith(img); }));
    }
    Promise.race([Promise.all(ready), new Promise((ok) => setTimeout(ok, 3000))]).then(() => ul.classList.add("ready"));
  }

  /* ---------- Türkçe: uzun kelimeler hecesinden bölünebilir (menu.js ile aynı) ---------- */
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
  function syllables(root) {
    for (const e of root.querySelectorAll("p, li, dd")) {
      if (e.closest(".avm, footer, nav, [lang=en], [translate=no]") || getComputedStyle(e).textAlign !== "justify") continue;
      for (let n, w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); (n = w.nextNode());) {
        const t = n.data.replace(/(?<![\p{L}\p{N}.@/_-])(?:(?<=^\s*|[.!?:]\s+)[A-ZÇĞİÖŞÜ])?[a-zçğıöşüâîû]{7,}(?![\p{L}\p{N}@/_-]|\.\p{L})/gu, split);
        if (t !== n.data) n.data = t;
      }
    }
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
      // Resim yalnız üç haberin üçünde de varsa: yoksa satırlar eşit durmaz.
      const top = posts.slice(0, 3), pics = top.every((p) => p.image);
      list.innerHTML = top.map((p) => `
        <li><a href="/pulse/${encodeURIComponent(p.slug)}/">
          ${pics ? `<img src="/pulse/img/${encodeURIComponent(p.image)}" alt="" width="960" height="640" loading="lazy" decoding="async">` : ""}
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
