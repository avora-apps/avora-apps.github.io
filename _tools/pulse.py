"""Avora Pulse: build and publish the news section of avoraapps.com.

Lives in <repo>/_tools/ (Jekyll does not publish folders starting with _).
Source of truth: <repo>/pulse/posts.json (newest first is not required; the script sorts).
Each post:
  slug        url-safe id, e.g. "robot-learns-to-fold-laundry"
  date        "YYYY-MM-DD"
  tag         short topic label, e.g. "AI", "Robotics", "Space", "Gadgets"
  title       headline
  dek         one or two sentence summary (also the meta description)
  image       file name inside pulse/img/ (webp, 16:9) or ""
  image_alt   description of the image
  image_note  caption, e.g. "AI-generated illustration (Higgsfield)"
  video       optional file name inside pulse/video/ (mp4), "" if none
  body        HTML string: p h2 h3 strong em b i ul ol li blockquote br, no attributes (build fails otherwise).
  sources     [{"title": ..., "publisher": ..., "url": ...}]  (at least one)
  video_note  optional caption for the video (default: image_note)
  time        optional "HH:MM" (UTC) publish time; orders several stories of the same day

Usage:
  python pulse.py build                 # regenerate pages, feed, sitemap
  python pulse.py publish "message"     # build + git commit + push + wait live + IndexNow
"""
import hashlib, html, json, os, re, subprocess, sys, time, urllib.request
from datetime import datetime, timezone
from email.utils import format_datetime

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))  # repo root
SITE = "https://avoraapps.com"
PULSE = os.path.join(REPO, "pulse")
INDEXNOW_KEY = "06d4e94e7fb48c30546d7bae11f30a4b"
CF = ("<!-- Cloudflare Web Analytics --><script defer src=\"https://static.cloudflareinsights.com/beacon.min.js\" "
      "data-cf-beacon='{\"token\": \"fb39bd759a8b4c4a8a6300caa0c33e25\"}'></script><!-- End Cloudflare Web Analytics -->")
LOGO = ('<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M18 82 L50 20 L82 82" stroke="currentColor" '
        'stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path class="sun" d="M33 82 A17 17 0 0 1 67 82 Z" '
        'fill="currentColor"/></svg>')
TAGLINE = "AI and technology news worth your minute."
e = lambda s: html.escape(str(s or ""), quote=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from security_meta import SECURITY_META  # CSP + referrer policy, shared with the static pages

# Post bodies are raw HTML written from outside news sources, so only plain
# formatting tags without attributes may pass; anything else stops the build.
BODY_TAGS = {"p", "h2", "h3", "strong", "em", "b", "i", "ul", "ol", "li", "blockquote", "br"}
MEDIA_NAME = re.compile(r"[a-z0-9][a-z0-9-]*\.(webp|jpg|jpeg|png|mp4)")


def check_body(body, slug):
    for m in re.finditer(r"<\s*(/?)\s*([^\s>/]*)([^>]*)>", body):
        tag, rest = m.group(2).lower(), m.group(3).strip().rstrip("/").strip()
        assert tag in BODY_TAGS, f"post {slug}: tag <{tag}> is not allowed in body"
        assert not rest, f"post {slug}: attributes are not allowed in body (<{tag} {rest}>)"
    assert "<!--" not in body and not re.search(r"&#|javascript:", body, re.I), f"post {slug}: suspicious markup in body"


def safe_url(u, slug):
    assert re.fullmatch(r"https?://[^\s\"'<>]+", str(u or "")), f"post {slug}: source url must be http(s): {u!r}"
    return u


def ld_json(obj):
    # Keep "</script>" and HTML comments in titles from ending the JSON-LD block early.
    return json.dumps(obj, ensure_ascii=False).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def load():
    with open(os.path.join(PULSE, "posts.json"), encoding="utf-8") as f:
        posts = json.load(f)
    seen = set()
    for p in posts:
        for k in ("slug", "date", "tag", "title", "dek", "body", "sources"):
            assert p.get(k), f"post {p.get('slug')} is missing {k}"
        assert re.fullmatch(r"[a-z0-9-]+", p["slug"]), p["slug"]
        assert p["slug"] not in seen, "duplicate slug " + p["slug"]
        seen.add(p["slug"])
        datetime.strptime(p["date"], "%Y-%m-%d")
        check_body(p["body"], p["slug"])
        for s in p["sources"]:
            safe_url(s.get("url"), p["slug"])
        for k in ("image", "video"):
            if p.get(k):
                assert MEDIA_NAME.fullmatch(p[k]), f"post {p['slug']}: bad {k} file name {p[k]!r}"
        if p.get("updated"):
            datetime.strptime(p["updated"], "%Y-%m-%d")
        if p.get("time"):
            datetime.strptime(p["time"], "%H:%M")
    return sorted(posts, key=lambda p: (p["date"], p.get("time", "00:00"), p["slug"]), reverse=True)


def nice_date(d):
    return datetime.strptime(d, "%Y-%m-%d").strftime("%B %-d, %Y") if os.name != "nt" else \
        datetime.strptime(d, "%Y-%m-%d").strftime("%B %#d, %Y")


def minutes(p):
    words = len(re.sub(r"<[^>]+>", " ", p["body"]).split())
    return max(1, round(words / 220))


def css_version():
    # a new address after every change, so browsers never mix new pages with an old cached stylesheet
    with open(os.path.join(PULSE, "pulse.css"), "rb") as f:
        return hashlib.sha256(f.read().replace(b"\r\n", b"\n")).hexdigest()[:8]


def head(title, desc, url, image=None, extra=""):
    img = f'{SITE}/pulse/img/{image}' if image else f"{SITE}/assets/img/og.png"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
{SECURITY_META}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(url)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="Avora News Pulse" href="/pulse/feed.xml">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Avora Apps">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(url)}">
<meta property="og:image" content="{e(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/pulse/pulse.css?v={css_version()}">
{extra}</head>
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="/" aria-label="Avora Apps">{LOGO}AVORA</a>
  <a class="section" href="/pulse/">News Pulse</a>
</div></header>
"""


def foot():
    return f"""<footer class="foot"><div class="wrap">
  <a href="/">Avora Apps</a><a href="/pulse/">News Pulse</a><a href="/pulse/feed.xml">RSS</a><a href="/privacy.html">Privacy</a><a href="/impressum.html">Impressum</a><a href="mailto:support@avoraapps.com">Contact</a><span>© {datetime.now().year} Avora Apps</span>
</div></footer>
{CF}
</body>
</html>
"""


def media(p, cls):
    if p.get("video"):
        poster = f' poster="/pulse/img/{e(p["image"])}"' if p.get("image") else ""
        return (f'<figure class="{cls}"><video src="/pulse/video/{e(p["video"])}"{poster} autoplay loop muted playsinline preload="metadata" aria-label="{e(p.get("image_alt"))}"></video>'
                f'<figcaption>{e(p.get("video_note") or p.get("image_note"))}</figcaption></figure>')
    if p.get("image"):
        return (f'<figure class="{cls}"><img src="/pulse/img/{e(p["image"])}" alt="{e(p.get("image_alt"))}" width="1280" height="720">'
                f'<figcaption>{e(p.get("image_note"))}</figcaption></figure>')
    return ""


# House promo card shown under every story (our own apps only, no third-party ads).
# A post may set "app": "<id>" to pick the most relevant app; otherwise it rotates by slug.
APPS = [
    ("okloop", "OKloop", "Daily check-in", "One tap a day. Someone always knows you're OK."),
    ("halalfoodradar", "Halal Food Radar", "Halal food scanner", "Is it halal? Know in seconds."),
    ("lighto", "Lighto", "Phone & photo cleaner", "A lighter iPhone, in minutes."),
    ("platesure", "PlateSure", "AI calorie tracker", "Know exactly what's on your plate."),
    ("skinblush", "SkinBlush", "AI skin analysis", "Your skin, understood."),
    ("pawlyn", "Pawlyn", "Pet health & care", "Your pet's health, all in one place."),
    ("ovelo", "Ovelo", "Documents & bills", "Your household paperwork, in one private place."),
    ("tefter", "Tefter", "Credit book", "Your shop's credit book, in your pocket."),
]

LIVE = {"halalfoodradar"}  # already in a store; everything else says "Coming soon"


def promo(p):
    ids = [a[0] for a in APPS]
    i = ids.index(p["app"]) if p.get("app") in ids else sum(map(ord, p["slug"])) % len(APPS)
    aid, name, cat, tag = APPS[i]
    return f"""<aside class="promo"><a href="/{aid}/">
    <img src="/{aid}/icon.png" alt="" width="64" height="64" loading="lazy">
    <span class="ptxt"><small>From the makers of News Pulse</small><strong>{e(name)}</strong><span>{e(cat)} · {e(tag)}</span></span>
    <span class="pcta">{"See the app" if aid in LIVE else "Coming soon"} →</span></a></aside>"""


def article(p, newer, older):
    url = f"{SITE}/pulse/{p['slug']}/"
    ld = {"@context": "https://schema.org", "@type": "NewsArticle", "headline": p["title"], "description": p["dek"],
          "datePublished": p["date"], "dateModified": p.get("updated", p["date"]), "mainEntityOfPage": url,
          "author": {"@type": "Organization", "name": "Avora Apps", "url": SITE},
          "publisher": {"@type": "Organization", "name": "Avora Apps", "logo": {"@type": "ImageObject", "url": f"{SITE}/assets/img/apple-touch-icon.png"}}}
    if p.get("image"):
        ld["image"] = [f"{SITE}/pulse/img/{p['image']}"]
    extra = f'<script type="application/ld+json">{ld_json(ld)}</script>\n'
    src = "".join(f'<li><a href="{e(safe_url(s["url"], p["slug"]))}" rel="noopener noreferrer">{e(s["title"])}</a>{(" · " + e(s["publisher"])) if s.get("publisher") else ""}</li>' for s in p["sources"])
    nav = ""
    if newer or older:
        nav = '<nav class="pager">' + \
              (f'<a href="/pulse/{e(older["slug"])}/"><small>Older</small>{e(older["title"])}</a>' if older else "<span></span>") + \
              (f'<a class="next" href="/pulse/{e(newer["slug"])}/"><small>Newer</small>{e(newer["title"])}</a>' if newer else "") + "</nav>"
    return head(f'{p["title"]} · Avora News Pulse', p["dek"], url, p.get("image"), extra) + f"""<main class="wrap article">
  <p class="kicker"><a href="/pulse/">News Pulse</a><span class="tag">{e(p["tag"])}</span><time datetime="{e(p["date"])}">{nice_date(p["date"])}</time><span>{minutes(p)} min read</span></p>
  <h1>{e(p["title"])}</h1>
  <p class="dek">{e(p["dek"])}</p>
  {media(p, "hero")}
  <div class="body">{p["body"]}</div>
  <section class="sources"><h2>Sources</h2><ul>{src}</ul>
  <p class="note">Written by Avora Apps from the sources above. Images marked as AI-generated are illustrations, not photos of the events.</p></section>
  {promo(p)}
  {nav}
</main>
""" + foot()


def card(p, big=False):
    img = f'<img src="/pulse/img/{e(p["image"])}" alt="" loading="lazy" width="1280" height="720">' if p.get("image") else '<div class="ph"></div>'
    return (f'<a class="card{" big" if big else ""}" href="/pulse/{e(p["slug"])}/">{img}<div class="txt">'
            f'<p class="kicker"><span class="tag">{e(p["tag"])}</span><time datetime="{e(p["date"])}">{nice_date(p["date"])}</time></p>'
            f'<h2>{e(p["title"])}</h2><p>{e(p["dek"])}</p></div></a>')


def index(posts):
    url = f"{SITE}/pulse/"
    body = card(posts[0], True) + '<div class="grid">' + "".join(card(p) for p in posts[1:]) + "</div>" if posts else "<p>First story coming soon.</p>"
    return head("News Pulse · AI and tech news by Avora", "Daily AI and technology news from Avora Apps: the surprising, the useful and the much-talked-about, explained simply.", url) + f"""<main class="wrap">
  <section class="intro"><h1>News Pulse</h1><p>{TAGLINE} New stories every day, each with its sources.</p></section>
  {body}
</main>
""" + foot()


def feed(posts):
    items = "".join(f"""
  <item><title>{e(p["title"])}</title><link>{SITE}/pulse/{p["slug"]}/</link><guid>{SITE}/pulse/{p["slug"]}/</guid>
    <pubDate>{format_datetime(datetime.strptime(p["date"] + " " + p.get("time", "09:00"), "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc))}</pubDate><category>{e(p["tag"])}</category><description>{e(p["dek"])}</description></item>""" for p in posts[:30])
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Avora News Pulse</title><link>{SITE}/pulse/</link><description>{e(TAGLINE)}</description><language>en</language>{items}
</channel></rss>
"""


def sitemap(posts):
    path = os.path.join(REPO, "sitemap.xml")
    sm = open(path, encoding="utf-8").read()
    sm = re.sub(r"\s*<url>\s*<loc>https://avoraapps\.com/pulse/[^<]*</loc>.*?</url>", "", sm, flags=re.S)
    add = f"\n  <url>\n    <loc>{SITE}/pulse/</loc>\n    <lastmod>{posts[0]['date'] if posts else datetime.now().strftime('%Y-%m-%d')}</lastmod>\n  </url>"
    add += "".join(f"\n  <url>\n    <loc>{SITE}/pulse/{p['slug']}/</loc>\n    <lastmod>{p.get('updated', p['date'])}</lastmod>\n  </url>" for p in posts)
    sm = sm.rstrip().removesuffix("</urlset>").rstrip() + add + "\n</urlset>\n"
    open(path, "w", encoding="utf-8", newline="\n").write(sm)


def write(rel, text):
    path = os.path.join(PULSE, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def build():
    posts = load()
    for i, p in enumerate(posts):
        if p.get("image"):
            assert os.path.exists(os.path.join(PULSE, "img", p["image"])), "missing image " + p["image"]
        if p.get("video"):
            assert os.path.exists(os.path.join(PULSE, "video", p["video"])), "missing video " + p["video"]
        write(f"{p['slug']}/index.html", article(p, posts[i - 1] if i > 0 else None, posts[i + 1] if i + 1 < len(posts) else None))
    write("index.html", index(posts))
    write("feed.xml", feed(posts))
    sitemap(posts)
    print(f"built {len(posts)} posts")
    return posts


def git(*a):
    return subprocess.run(["git", "-C", REPO, *a], check=True, capture_output=True, text=True).stdout


def publish(msg):
    git("pull", "-q", "--rebase", "--autostash", "origin", "main")
    posts = build()
    git("add", "-A")
    if not git("status", "--porcelain").strip():
        print("nothing to publish"); return
    git("commit", "-q", "-m", msg)
    git("push", "-q", "origin", "HEAD:main")
    print("pushed", git("log", "--oneline", "-1").strip())
    newest = f"{SITE}/pulse/{posts[0]['slug']}/"
    for _ in range(30):
        try:
            if urllib.request.urlopen(newest + f"?v={time.time()}", timeout=20).status == 200:
                print("live:", newest); break
        except Exception:
            pass
        time.sleep(10)
    else:
        print("WARNING: not live yet after 5 minutes:", newest)
    urls = [f"{SITE}/pulse/", newest, f"{SITE}/sitemap.xml"]
    body = json.dumps({"host": "avoraapps.com", "key": INDEXNOW_KEY, "keyLocation": f"{SITE}/{INDEXNOW_KEY}.txt", "urlList": urls}).encode()
    try:
        r = urllib.request.urlopen(urllib.request.Request("https://api.indexnow.org/indexnow", data=body,
                                   headers={"Content-Type": "application/json; charset=utf-8"}), timeout=30)
        print("indexnow", r.status)
    except Exception as ex:
        print("indexnow failed:", ex)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "build":
        build()
    elif cmd == "publish":
        publish(sys.argv[2] if len(sys.argv) > 2 else "Pulse: new story")
    else:
        sys.exit(__doc__)
