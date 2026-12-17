"""Add the site's security <meta> tags (CSP, referrer policy) to every HTML page.

GitHub Pages cannot send custom HTTP headers, so the Content-Security-Policy is
delivered as a <meta http-equiv> tag right after <meta charset>. pulse.py imports
SECURITY_META from here so rebuilt News Pulse pages keep it.

  python _tools/security_meta.py          add / refresh the tags in all pages
  python _tools/security_meta.py --check  exit 1 if any page lacks them
"""
import os, re, subprocess, sys

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

CSP = "; ".join([
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com",  # wasm: AI tools in /tools/ai/
    "connect-src 'self' https://cloudflareinsights.com",
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",   # pages use style="--accent:..." attributes
    "font-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
])
SECURITY_META = (f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
                 '<meta name="referrer" content="strict-origin-when-cross-origin">\n')

_OLD = re.compile(r'<meta http-equiv="Content-Security-Policy"[^>]*>\r?\n?|<meta name="referrer"[^>]*>\r?\n?', re.I)
_CHARSET = re.compile(r'<meta charset="?utf-8"?\s*/?>(\r?\n)?', re.I)


# Folders holding a ready-made app that must stay byte-for-byte as delivered.
# (pdf-editor/ runs entirely in the browser and makes no outside requests.)
SKIP = ("pdf-editor/",)


def pages():
    out = subprocess.run(["git", "-C", REPO, "ls-files", "*.html"], capture_output=True, text=True, check=True).stdout
    return [os.path.join(REPO, p) for p in out.split() if not p.startswith(SKIP)]


def apply(text):
    text = _OLD.sub("", text)
    m = _CHARSET.search(text)
    if not m:
        raise ValueError("no <meta charset>")
    eol = m.group(1) or ("\r\n" if "\r\n" in text else "\n")
    tag = m.group(0).rstrip("\r\n") + eol
    return text[:m.start()] + tag + SECURITY_META.replace("\n", eol) + text[m.end():]


def main():
    check = "--check" in sys.argv
    bad = []
    for path in pages():
        text = open(path, encoding="utf-8", newline="").read()
        new = apply(text)
        if new != text:
            if check:
                bad.append(os.path.relpath(path, REPO))
            else:
                open(path, "w", encoding="utf-8", newline="").write(new)
                print("updated", os.path.relpath(path, REPO))
    if bad:
        print("missing or stale security meta:", *bad, sep="\n  ")
        sys.exit(1)


if __name__ == "__main__":
    main()
