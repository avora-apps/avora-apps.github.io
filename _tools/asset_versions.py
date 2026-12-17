"""Add ?v=<content hash> to the home page's CSS/JS links so browsers load
new files right after a change instead of an up-to-10-minute-old cached copy.
Run after changing anything in assets/css or assets/js:  python _tools/asset_versions.py [site_root]"""
import hashlib, os, re, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), ".."))
page = os.path.join(root, "index.html")
html = open(page, encoding="utf-8").read()

def ver(m):
    path = m.group(2)
    digest = hashlib.sha256(open(os.path.join(root, path), "rb").read()).hexdigest()[:8]
    return f'{m.group(1)}="{path}?v={digest}"'

new = re.sub(r'(href|src)="(assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=\w+)?"', ver, html)
if new != html:
    open(page, "w", encoding="utf-8", newline="\n").write(new)
print("\n".join(re.findall(r'assets/(?:css|js)/[\w.-]+\?v=\w+', new)))
