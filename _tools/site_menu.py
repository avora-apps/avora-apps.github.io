"""The same menu on every page, and cards for our own apps on the tool, news, guide and app pages.

  python _tools/site_menu.py [site_root]      rewrites every page that needs it (safe to run again and again)

Texts and app data: _tools/menu.json (made from i18n.js, apps.js and tools-nav.js by staging/menu/menu_data.js).
Look: assets/css/menu.css, behaviour: assets/js/menu.js. The home page draws its own copy of this menu (assets/js/main.js).
pulse.py calls apply() for every page it writes. Pages under /vorschau/ are left alone."""
import hashlib, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
D = json.load(open(os.path.join(HERE, "menu.json"), encoding="utf-8"))
L, APPS = D["langs"], {a["id"]: a for a in D["apps"]}
EDITORS = {"pdf-editor": ["kitescan", "ovelo"], "doc-editor": ["kitescan", "ovelo"], "sheet-editor": ["tefter", "ovelo"]}
EDITOR_LANGS = ["en", "tr", "de", "fr", "es"]
IMAGE_TOOLS = {"passport-photo-maker", "remove-background", "enhance-photo", "compress-image", "resize-image"}
RELATED = {  # shown at the end of each app's own page
    "1839cam": ["lighto", "kitescan", "radarpilot"], "radarpilot": ["okloop", "1839cam", "kitescan"], "kitescan": ["ovelo", "tefter", "lighto"],
    "okloop": ["pawlyn", "radarpilot", "ovelo"], "halalfoodradar": ["platesure", "kitescan", "okloop"], "lighto": ["1839cam", "kitescan", "ovelo"],
    "platesure": ["halalfoodradar", "pawlyn", "okloop"], "pawlyn": ["okloop", "platesure", "ovelo"],
    "ovelo": ["kitescan", "tefter", "okloop"], "tefter": ["ovelo", "kitescan", "radarpilot"], "examencivique": ["kitescan", "ovelo", "okloop"]}
DARK = {"1839cam", "halalfoodradar", "kitescan", "lighto", "platesure", "radarpilot", "tefter"}   # pages with a dark ground
AUTO = {"ovelo"}                                                                      # follow the visitor's light/dark setting
E = lambda s: html.escape(str(s), quote=True)
LOGO = ('<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M18 82 L50 20 L82 82" stroke="currentColor" stroke-width="9" '
        'stroke-linecap="round" stroke-linejoin="round"/><path class="avm-sun" d="M33 82 A17 17 0 0 1 67 82 Z"/></svg>')
GLOBE = ('<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/>'
         '<path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>')
CROSS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'


def home(lang, part=""):
    return "/" + ("" if lang == "en" else f"?lang={lang}") + part


def app_url(aid, lang):
    p = f"/{lang}/{aid}/"
    return p if lang != "en" and os.path.isfile(os.path.join(ROOT, lang, aid, "index.html")) else f"/{aid}/"


def links(lang, path):
    """The ten links of the menu, in the same order as on the home page."""
    t = L[lang]
    q = f"?lang={lang}" if lang in EDITOR_LANGS and lang != "en" else ""
    out = [(home(lang, "#apps"), t["apps"]), (app_url("books", lang), t["books"]), (home(lang, "#studio"), t["studio"]), ("/pulse/", "News Pulse"), ("/pdf-editor/" + q, t["pdf"]),
           ("/doc-editor/" + q, t["doc"]), ("/sheet-editor/" + q, t["sheet"]), (t["toolsUrl"], t["tools"]), (home(lang, "#about"), t["about"]), (home(lang, "#contact"), t["contact"])]
    cur = lambda u: ' aria-current="page"' if u.split("?")[0] == path else ""
    return [f'<a href="{E(u)}"{cur(u)}>{E(n)}</a>' for u, n in out]


def bar(lang, path, alts=None, tone="", idattr=""):
    t, a = L[lang], links(lang, path)
    apps = "".join(f'<li><a href="{app_url(i, lang)}"><img src="/{i}/icon.png" alt="" width="44" height="44" loading="lazy"><span><strong><bdi>{E(x["name"])}</bdi></strong><small>{E(x["text"][lang][0])}</small></span></a></li>'
                   for i, x in APPS.items())
    more = "".join(f"<li>{x}</li>" for x in a[1:] + [f'<a href="/privacy.html">{E(t["privacy"])}</a>', f'<a href="/impressum.html">{E(t["impressum"])}</a>'])
    langs = ""
    if alts:
        langs = (f'<details class="avm-d avm-lang"><summary aria-label="{E(t["language"])}">{GLOBE}<span>{lang.upper()}</span></summary><ul class="avm-langs">'
                 + "".join(f'<li><a href="{E(u)}" hreflang="{l}" lang="{l}"{" aria-current=" + chr(34) + "true" + chr(34) if l == lang else ""}>{E(L[l]["label"])}</a></li>' for l, u in alts) + "</ul></details>")
    return (f'<!-- menu --><div class="avm{" avm-" + tone if tone else ""}"{idattr}><a class="avm-logo" href="{home(lang)}" aria-label="Avora Apps">{LOGO}<span>AVORA</span></a>\n'
            f'<nav class="avm-links" aria-label="Avora Apps">{"".join(a)}</nav>\n<div class="avm-right">{langs}'
            f'<details class="avm-d avm-menu"><summary>{E(t["menu"])}</summary><div class="avm-panel"><button type="button" class="avm-x" aria-label="{E(t["close"])}">{CROSS}</button>'
            f'<p class="avm-label">{E(t["apps"])}</p><ul class="avm-apps">{apps}</ul><p class="avm-label">Avora</p><ul class="avm-more">{more}</ul></div></details></div></div><!-- /menu -->')


def shot(a, lang):
    s = next((x for x in (lang, "en") if x in a["shots"]), None)
    return f'/assets/img/screens/{a["id"]}-{s}.webp' if s else ""


def phone(a, lang, lazy=True):
    return (f'<span class="avp-phone"><img src="{shot(a, lang)}" alt="" width="720" height="1560"{" loading=" + chr(34) + "lazy" + chr(34) if lazy else ""} decoding="async">'
            + ("<i></i>" if a["island"] else "") + "</span>")


def target(a, lang):
    return (f'href="{E(a["store"])}" rel="noopener"', L[lang]["store"]) if a["live"] and a["store"] else (f'href="{app_url(a["id"], lang)}"', L[lang]["learn"])


def cards(ids, lang, title=None):
    out = ""
    for i in sorted(ids, key=lambda x: not APPS[x]["live"]):   # apps already in the store come first
        a = APPS[i]; to, label = target(a, lang)
        art = phone(a, lang) if shot(a, lang) else f'<img class="avp-icon" src="/{i}/icon.png" alt="" width="256" height="256" loading="lazy">'
        soon = "" if a["live"] else f'<span class="avp-soon">{E(L[lang]["soon"])}</span>'
        out += (f'<a class="avp-card" {to} style="--tile:{a["tile"]};--on:{a["on"]}"><span class="avp-text"><small>{E(a["text"][lang][0])}</small><strong><bdi>{E(a["name"])}</bdi></strong>'
                f'<span class="avp-tag">{E(a["text"][lang][1])}</span><span class="avp-row"><span class="avp-go">{E(label)}</span>{soon}</span></span><span class="avp-art" aria-hidden="true">{art}</span></a>')
    return f'<!-- apps --><section class="avp avp-{len(ids)}"><h2>{E(title or L[lang]["ours"])}</h2><div class="avp-grid">{out}</div></section><!-- /apps -->'


def strip(aid, lang):
    """One slim line at the bottom of the editors. Closing it stores nothing."""
    a = APPS[aid]; to, label = target(a, lang)
    soon = "" if a["live"] else f'<span class="avp-soon">{E(L[lang]["soon"])}</span>'
    return (f'<img src="/{aid}/icon.png" alt="" width="28" height="28"><p><strong><bdi>{E(a["name"])}</bdi></strong> <span>{E(a["text"][lang][1])}</span></p>{soon}'
            f'<a {to}>{E(label)}</a><button type="button" class="avb-x" aria-label="×">{CROSS}</button>')


def version(rel):
    return hashlib.sha256(open(os.path.join(ROOT, *rel.split("/")), "rb").read().replace(b"\r\n", b"\n")).hexdigest()[:8]


def app_page(s, aid, lang):
    """App landing pages: text on one side, the real app screen on the other, more of our apps below."""
    a = APPS[aid]
    s = re.sub(r"<!-- apps -->.*?<!-- /apps -->\n?", "", s, flags=re.S)
    if "avs-grid" not in s and aid != "1839cam":
        art = phone(a, lang, False) if shot(a, lang) else f'<img class="avs-icon" src="/{aid}/icon.png" alt="" width="256" height="256">'
        s = re.sub(r'\s*<a class="avora-home".*?</a>', "", s, count=1, flags=re.S)
        s = re.sub(r"<body[^>]*>", '<body class="av-app">', s, count=1)
        s = s.replace("<main>", '<main>\n<div class="avs-grid"><div class="avs-copy">', 1)
        s = re.sub(r'\s*<div class="shots">.*?</div>', "", s, count=1, flags=re.S)   # the same picture now stands beside the text
        i = s.rindex("<footer>")
        s = s[:i].rstrip() + f'\n</div><div class="avs-art" style="--tile:{a["tile"]}" aria-hidden="true">{art}</div></div>\n' + s[i:]
    i = s.rindex("<footer")
    if aid == "1839cam":
        return s[:i] + cards(RELATED[aid], lang) + "\n" + s[i:]
    return s[:i] + cards(RELATED[aid], lang) + "\n" + s[i:]


def apply(s, rel):
    """rel: path of the page inside the site, with forward slashes, e.g. tr/tools/index.html"""
    if rel == "index.html" or rel.startswith(("vorschau/", "_tools/")):
        return s
    nl = "\r\n" if "\r\n" in s else "\n"
    s = s.replace("\r\n", "\n")
    m = re.search(r'<html[^>]*\blang="([a-z]+)', s); lang = m.group(1) if m and m.group(1) in L else "en"
    path = "/" + (rel[:-10] if rel.endswith("index.html") else rel)
    parts = rel.split("/"); bare = parts[1:] if parts[0] in L and parts[0] != "en" else parts
    top = bare[0]; landing = len(bare) == 2 and bare[1] == "index.html"
    alts = [(l, u) for l, u in re.findall(r'<link rel="alternate" hreflang="([a-z]+)" href="https://avoraapps\.com([^"]*)"', s) if l in L]
    tone = "dark" if top in DARK else "auto" if top in AUTO else ""
    editor = top in EDITORS
    new = bar(lang, path, alts, tone, ' id="site"' if editor else "")
    for pat in (r"<!-- menu -->.*?<!-- /menu -->", r'<header class="top">.*?</header>', r'<nav id="site".*?</nav>', None):
        if pat is None:
            s = re.sub(r"(<body[^>]*>)", lambda k: k.group(1) + "\n" + new, s, count=1)
        elif re.search(pat, s, re.S):
            s = re.sub(pat, lambda k: new, s, count=1, flags=re.S); break
    # cards for our apps
    if top in APPS and landing:
        s = app_page(s, top, lang)
    elif top in ("tools", "halal-e-numbers"):
        s = re.sub(r"<!-- apps -->.*?<!-- /apps -->\n?", "", s, flags=re.S)
        if top == "tools":
            s = re.sub(r'<aside class="promo">.*?</aside>\n?', "", s, flags=re.S)
            slug = bare[1] if len(bare) == 3 else ""
            ids = ["kitescan", "1839cam", "lighto"] if not slug else ["1839cam", "lighto"] if slug in IMAGE_TOOLS else ["tefter", "kitescan"] if slug == "qr-code-generator" else ["kitescan", "ovelo"]
            at = s.index('<section class="block faq">') if slug else s.index("</main>")
        else:
            ids, at = ["platesure", "okloop"], s.index("</main>")
        s = s[:at] + cards(ids, lang) + "\n" + s[at:]
    elif rel == "pulse/index.html":
        s = re.sub(r"<!-- apps -->.*?<!-- /apps -->\n?", "", s, flags=re.S)
        s = s.replace("</main>", cards(["1839cam", "halalfoodradar", "kitescan"], lang, "From the makers of News Pulse") + "\n</main>", 1)
    elif editor:
        s = re.sub(r'<aside class="avb".*?</aside>\n?', "", s, flags=re.S)
        s = s.replace("</body>", f'<aside class="avb" id="avb">{strip(EDITORS[top][0], "en")}</aside>\n</body>', 1)
        if top == "pdf-editor":
            s = re.sub(r"<!-- apps -->.*?<!-- /apps -->\n?", "", s, flags=re.S)
            s = re.sub(r'(\n    </div>\n)(    <div id="pages">)', lambda k: "\n" + cards(EDITORS[top], "en") + k.group(1) + k.group(2), s, count=1)
        s = re.sub(r'<script src="menu\.js[^"]*"></script>\n?', "", s)
        s = s.replace("</body>", f'<script src="menu.js?v={version(top + "/menu.js")}"></script>\n</body>', 1)
    # stylesheet and script
    s = re.sub(r'<link rel="stylesheet" href="/assets/css/menu\.css[^>]*>\n?', "", s)
    s = s.replace("</head>", f'<link rel="stylesheet" href="/assets/css/menu.css?v={version("assets/css/menu.css")}">\n</head>', 1)
    s = re.sub(r'<script defer src="/assets/js/menu\.js[^>]*></script>\n?', "", s)
    s = s.replace("</body>", f'<script defer src="/assets/js/menu.js?v={version("assets/js/menu.js")}"></script>\n</body>', 1)
    return s.replace("\n", nl)


def editor_texts():
    """The editors change language without loading a new page, so they carry the menu in their five languages."""
    for ed, ids in EDITORS.items():
        inner = lambda h: re.sub(r"^<!-- \w+ --><(\w+)[^>]*>|</\w+><!-- /\w+ -->$", "", h)
        t = {l: {"bar": inner(bar(l, f"/{ed}/")), "strip": strip(ids[0], l), "cards": inner(cards(ids, l)) if ed == "pdf-editor" else ""} for l in EDITOR_LANGS}
        body = ("/* generated by _tools/site_menu.py */\n(() => {\nconst T = " + json.dumps(t, ensure_ascii=False).replace("</", "<\\/") + ";\n"
                "const put = () => { const t = T[document.documentElement.lang] || T.en;\n"
                "  for (const [s, h] of [['#site', t.bar], ['#avb', t.strip], ['.avp', t.cards]]) { const e = document.querySelector(s); if (e && h) e.innerHTML = h; } };\n"
                "put(); new MutationObserver(put).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });\n})();\n")
        write(os.path.join(ROOT, ed, "menu.js"), body)


def write(p, s):
    if not os.path.exists(p) or open(p, encoding="utf-8", newline="").read() != s:
        open(p, "w", encoding="utf-8", newline="").write(s); return 1
    return 0


def main():
    editor_texts(); n = c = 0
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in (".git", "vorschau", "_tools", "node_modules")]
        for f in files:
            if f.endswith(".html"):
                p = os.path.join(d, f); n += 1
                c += write(p, apply(open(p, encoding="utf-8", newline="").read(), os.path.relpath(p, ROOT).replace(os.sep, "/")))
    print(c, "of", n, "pages changed")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        ROOT = os.path.abspath(sys.argv[1])
    main()
