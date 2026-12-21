from feeds import *

s = ROOT / "static"
html = (s / "index.html").read_text(encoding="utf8")
html = html.replace(
    '<script src="refs.js"></script>',
    "<script>" + (s / "refs.js").read_text(encoding="utf8") + "</script>",
)
payload = json.dumps(
    read("catalog"), ensure_ascii=False, separators=(",", ":")
).replace("<", "\\u003c")
html = html.replace(
    '<link rel="stylesheet" href="style.css">',
    "<style>" + (s / "style.css").read_text(encoding="utf8") + "</style>",
).replace(
    '<script src="main.js"></script>',
    "<script>window.snapshot="
    + payload
    + ";</script><script>"
    + (s / "main.js").read_text(encoding="utf8")
    + "</script>",
)
Path("SAQ-Offline.html").write_text(html, encoding="utf8")
