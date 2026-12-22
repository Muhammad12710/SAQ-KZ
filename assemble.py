"""Bundle the UI and packaged reference data without an external JS toolchain."""
from pathlib import Path
from json import loads

root = Path(__file__).resolve().parent
def source(p):
    return (root / p).read_text(encoding="utf8")

refs = source("assets/intel.json")
assert loads(refs)["db"] and "<" not in refs
bundle = "const BENCH_DATA=" + source("benchmark/data.json").replace("<",r"\u003c") + ";\n" + source("benchmark/ui.js") + "\n" + source("core.js") + "\n" + source("extension.js")
(root / "static/main.js").write_text(bundle, encoding="utf8")
(root / "static/refs.js").write_text("window.SAQDATA="+refs+";",encoding="utf8")
