"""Prepare compact defensive references from MITRE ATT&CK STIX and Natural Earth."""

import json, re, sys, html
from pathlib import Path
from datetime import datetime, timezone

base = Path(sys.argv[1])
from shapely.geometry import shape


def get(name):
    return json.loads((base / name).read_text(encoding="utf8"))


geo = next(
    shape(f["geometry"])
    for f in get("map")["features"]
    if f["properties"]["ADM0_A3"] == "KAZ"
)
ring = max(geo.geoms, key=lambda p: p.area).simplify(0.025).exterior


def proj(x, y):
    return [round(30 + (x - 46) * 17, 1), round(15 + (56 - y) * 25, 1)]


outline = "M" + " ".join("%s,%s" % tuple(proj(*xy)) for xy in ring.coords) + "Z"
st = {
    o["id"]: o
    for o in get("st")["objects"]
    if not (o.get("revoked") or o.get("x_mitre_deprecated"))
}
db = {}
for k, x in st.items():
    if x["type"] not in [
        "malware",
        "intrusion-set",
        "attack-pattern",
        "campaign",
        "course-of-action",
    ]:
        continue
    ref = x["external_references"][0]
    key = ref.get("external_id", "")
    if not re.fullmatch(r"[SGTCM][0-9]{4}(?:\.[0-9]{3})?", key):
        continue
    d = dict(name=x["name"], url=ref["url"], date=x["modified"][:10], links=[])
    if key[0] != "T":
        d.update(
            aliases=x.get("aliases", [])[1:],
            platforms=x.get("x_mitre_platforms", []),
            kz="kazakhstan" in x.get("description", "").lower(),
        )
    db[key] = d
    x["_key"] = key
for o in st.values():
    if o["type"] != "relationship" or o.get("relationship_type") not in (
        "uses",
        "attributed-to",
        "mitigates",
    ):
        continue
    a, b = [st.get(o[side + "_ref"], {}).get("_key") for side in ["source", "target"]]
    if not a or not b:
        continue
    if b not in db[a]["links"]:
        db[a]["links"].append(b)
    if a not in db[b]["links"]:
        db[b]["links"].append(a)
news = {}
for x in get("cases") + get("news"):
    news[x["id"]] = [
        x["date"],
        html.unescape(re.sub("<[^>]*>", "", x["title"]["rendered"])),
        x["link"],
    ]
news[1348468] = [
    "2026-12-14T09:45:00",
    "Полицейские предотвратили мошенничество на 10 млн тг в Актюбинской области",
    "https://www.gov.kz/org/qriim/press/news/details/1348468?lang=ru",
]
license = "Natural Earth • Public domain • 1:10m\n\n" + "\n\n".join(
    (Path("assets") / n).read_text() for n in ["mitlicense", "phlicense"]
)
ph = set()
for line in (base / "ph").read_text().splitlines():
    host = line.strip().lower()
    if re.fullmatch(r"[a-z0-9.-]{3,253}", host) and (
        host.endswith(".kz")
        or re.search("kaspi|halyk|egov|qazpost|kazpost|tele2|kcell|beeline|1414", host)
    ):
        ph.add(host)
data = dict(
    at=datetime.now(timezone.utc).isoformat(),
    outline=outline,
    db=db,
    news=list(news.values()),
    license=license,
    kzlist=sorted(ph),
)
Path("assets/intel.json").write_text(
    json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
    encoding="utf8",
)
print(len(db), len(news), len(ph))
