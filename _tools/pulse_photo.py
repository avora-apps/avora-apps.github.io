"""Fallback hero image for News Pulse: a high-quality, freely licensed photo from the web.

Used when Higgsfield credits are used up. Searches Wikimedia Commons for photos whose licence allows commercial use (CC0, Public Domain, CC BY, CC BY-SA),
at least 1600 px wide and landscape. Never uses press photos, stock-agency images or images of unclear licence.

    python _tools/pulse_photo.py <slug> "search words" [--pick N] [--list]

--list      only print candidates (index, size, licence, title, page) so you can choose a better one
--pick N    use candidate N (default 0 = best match)
Saves pulse/img/<slug>.webp (1280x720, centre-cropped) and prints the JSON fields to put on the post:
image, image_alt (edit it if needed), image_note (credit line: title, author, licence, source; required by CC BY).
Always LOOK at the saved image before publishing; if it does not fit the story, try other words or another --pick.
"""
import argparse
import io
import json
import re
import os
import sys
import urllib.parse
import urllib.request

from PIL import Image

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "AvoraNewsPulse/1.0 (https://avoraapps.com/pulse/)"}
NAMES = {"cc0": "CC0", "pdm": "Public Domain", "by": "CC BY", "by-sa": "CC BY-SA"}


def get(url, timeout=30):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def lic_key(short):
    s = (short or "").lower().replace("-", " ")
    if "cc0" in s:
        return "cc0"
    if "public domain" in s or s.startswith("pd"):
        return "pdm"
    if s.startswith("cc by sa"):
        return "by-sa"
    if s.startswith("cc by") and "nc" not in s.split() and "nd" not in s.split():
        return "by"
    return None  # anything else (NC, ND, fair use, unclear) is never used


def clean(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def search(q):
    params = {"action": "query", "format": "json", "generator": "search", "gsrsearch": f"{q} filetype:bitmap",
              "gsrnamespace": "6", "gsrlimit": "40", "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime",
              "iiurlwidth": "1920"}
    pages = json.loads(get(API + "?" + urllib.parse.urlencode(params))).get("query", {}).get("pages", {})
    res = []
    for pg in sorted(pages.values(), key=lambda p: p.get("index", 0)):
        ii = (pg.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata", {})
        key = lic_key(md.get("LicenseShortName", {}).get("value"))
        w, h = ii.get("width") or 0, ii.get("height") or 0
        if not key or ii.get("mime") not in ("image/jpeg", "image/png", "image/webp") or w < 1600 or h < 900 or w < h * 1.2:
            continue
        ver = re.search(r"(\d\.\d)", md.get("LicenseShortName", {}).get("value", ""))
        res.append({"url": ii.get("thumburl") or ii.get("url"), "width": w, "height": h, "license": key,
                    "license_version": ver.group(1) if ver else "",
                    "title": clean(md.get("ObjectName", {}).get("value")) or pg["title"].removeprefix("File:").rsplit(".", 1)[0],
                    "creator": clean(md.get("Artist", {}).get("value"))[:80],
                    "foreign_landing_url": ii.get("descriptionurl"), "source": "Wikimedia Commons"})
    return res


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("query")
    ap.add_argument("--pick", type=int, default=0)
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    res = search(a.query)
    if not res:
        sys.exit("no freely licensed large photo found; try simpler search words")
    if a.list:
        for i, r in enumerate(res[:20]):
            print(i, f'{r["width"]}x{r["height"]}', NAMES[r["license"]], "|", r.get("title"), "|", r.get("foreign_landing_url"))
        return
    r = res[a.pick]
    raw = get(r["url"], timeout=60)
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = im.size
    if w / h > 16 / 9:
        nw = int(h * 16 / 9)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w * 9 / 16)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    im = im.resize((1280, 720), Image.LANCZOS)
    out = os.path.join(REPO, "pulse", "img", f"{a.slug}.webp")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, "WEBP", quality=82, method=6)
    author = r.get("creator") or "unknown author"
    lic = NAMES[r["license"]] + (f' {r["license_version"]}' if r.get("license_version") and r["license"] not in ("pdm",) else "")
    note = f'Photo: “{r.get("title") or "untitled"}” by {author}, {lic}, via {r.get("source", "Wikimedia Commons")}. Illustrative, not from the event.'
    print(json.dumps({"image": f"{a.slug}.webp", "image_alt": r.get("title") or "", "image_note": note,
                      "image_source": r.get("foreign_landing_url")}, ensure_ascii=False, indent=2))
    print(f"saved {out} ({os.path.getsize(out) // 1024} KB) — look at it before publishing", file=sys.stderr)


if __name__ == "__main__":
    main()
