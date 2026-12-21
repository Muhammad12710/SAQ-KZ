from feeds import *
import base64, sys

dst = Path(sys.argv[1])
files = {}
for name, mime in [
    ("index.html", "text/html; charset=utf-8"),
    ("style.css", "text/css"),
    ("refs.js", "application/javascript"),
    ("main.js", "application/javascript"),
]:
    source = (ROOT / "static" / name).read_text(encoding="utf8")
    if name == "main.js":
        source = (ROOT / "public.js").read_text(encoding="utf8") + "\n" + source
    files["/" if name == "index.html" else "/" + name] = [mime, source]
files["/catalog.bin"] = [
    "application/octet-stream",
    base64.b64encode((DATA / "catalog.gz").read_bytes()).decode(),
]
sources = dict(zip(["recent", "modified", "kev", "epss"], URL.values()))
sources["delta"] = (
    "https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/delta.json"
)
if "--static" in sys.argv:
    for path, (mime, source) in files.items():
        p = dst / ("index.html" if path == "/" else path[1:])
        p.write_bytes(
            base64.b64decode(source) if path == "/catalog.bin" else source.encode()
        )
else:
    dst.mkdir(parents=True, exist_ok=True)
    (dst / "index.js").write_text(
        (ROOT / "worker.mjs")
        .read_text(encoding="utf8")
        .replace("__SOURCES__", json.dumps(sources))
        .replace("__FILES__", json.dumps(files, ensure_ascii=False)),
        encoding="utf8",
    )
