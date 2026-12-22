"""Add ?v=<content hash> to the CSS/JS links of the home page and the three editors so browsers load
new files right after a change instead of an up-to-10-minute-old cached copy.
Run after changing anything in assets/css, assets/js or an editor's own files:  python _tools/asset_versions.py [site_root]"""
import hashlib, os, re, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), ".."))
for folder, files in (("", r"assets/(?:css|js)/[\w.-]+"), ("pdf-editor", r"[\w./-]+"), ("doc-editor", r"[\w./-]+"), ("sheet-editor", r"[\w./-]+")):
    page = os.path.join(root, folder, "index.html")
    html = open(page, encoding="utf-8", newline="").read()

    def ver(m):
        path = m.group(2)
        file = os.path.join(root, path[1:]) if path.startswith("/") else os.path.join(root, folder, path)
        if not os.path.exists(file):
            return m.group(0)
        digest = hashlib.sha256(open(file, "rb").read()).hexdigest()[:8]
        return f'{m.group(1)}="{path}?v={digest}"'

    new = re.sub(r'(href|src)="(' + files + r'\.(?:css|js))(?:\?v=\w+)?"', ver, html)
    if new != html:
        open(page, "w", encoding="utf-8", newline="").write(new)
    print("\n".join((folder + "/" if folder else "") + x for x in re.findall(r'[\w./-]+\.(?:css|js)\?v=\w+', new)))
