import csv, gzip, io, json, os, re, threading, urllib.request
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
BASE = "https://nvd.nist.gov/feeds/json/cve/2.0/nvdcve-2.0-"
URL = {
    "NVD recent": BASE + "recent.json.gz",
    "NVD modified": BASE + "modified.json.gz",
    "CISA KEV": "https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json",
    "FIRST EPSS": "https://epss.cyentia.com/epss_scores-current.csv.gz",
}
lock = threading.Lock()


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def read(name):
    p = DATA / (name + ".gz")
    if not p.exists():
        return {}
    with gzip.open(p) as f:
        return json.load(f)


def write(name, obj):
    p = DATA / (name + ".gz")
    with gzip.open(p.with_suffix(".tmp"), "wt", encoding="utf8", compresslevel=5) as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p.with_suffix(".tmp"), p)


def convert(c):
    metrics = c.get("metrics", {})
    m = next(
        (
            x["cvssData"]
            for key in [
                "cvssMetricV40",
                "cvssMetricV31",
                "cvssMetricV30",
                "cvssMetricV2",
            ]
            for x in sorted(
                metrics.get(key, []), key=lambda x: x.get("type") != "Primary"
            )
        ),
        {},
    )
    affected = next(
        (
            a
            for group in c.get("affected", [])
            for a in group.get("affectedData", [])
            if a.get("product")
        ),
        {},
    )
    text = next(
        (d["value"] for d in c.get("descriptions", []) if d["lang"] == "en"), ""
    )
    prod = " · ".join(
        dict.fromkeys(
            s
            for s in [affected.get("vendor"), affected.get("product")]
            if s and s.lower() not in ("n/a", "unknown", "unspecified")
        )
    )
    cwe = next(
        (
            d["value"]
            for w in c.get("weaknesses", [])
            for d in w["description"]
            if d["value"].startswith("CWE-")
        ),
        "",
    )
    return dict(
        pub=c["published"],
        mod=c["lastModified"],
        desc=text,
        product=prod,
        score=m.get("baseScore"),
        ver=m.get("version"),
        cwe=cwe,
        status=c.get("vulnStatus"),
    )


def parse(key, raw):
    if key.startswith("NVD"):
        j = json.loads(gzip.decompress(raw))
        rows = {c["id"]: convert(c) for c in (v["cve"] for v in j["vulnerabilities"])}
        if len(rows) != j["totalResults"]:
            raise ValueError("Incomplete")
        return j["timestamp"], rows
    if key == "CISA KEV":
        j = json.loads(raw)
        rows = {
            v["cveID"]: dict(
                kev=v["dateAdded"],
                title=v["vulnerabilityName"],
                action=v["requiredAction"],
                ransom=v.get("knownRansomwareCampaignUse"),
                product=v["vendorProject"] + " · " + v["product"],
                desc=v["shortDescription"],
            )
            for v in j["vulnerabilities"]
        }
        if len(rows) != j["count"]:
            raise ValueError("Incomplete")
        return j["dateReleased"], rows
    f = io.StringIO(gzip.decompress(raw).decode())
    date = f.readline().split("score_date:")[1].strip()
    rows = {x["cve"]: float(x["epss"]) for x in csv.DictReader(f)}
    if len(rows) < 100000 or any(not 0 <= v <= 1 for v in rows.values()):
        raise ValueError("EPSS")
    return date, rows


def fetch(key):
    with urllib.request.urlopen(URL[key], timeout=50) as f:
        raw = f.read(40000001)
    if len(raw) > 40000000:
        raise ValueError("Oversize")
    return raw


def refresh(get=fetch):
    if not lock.acquire(False):
        return
    try:
        meta = read("sources")
        for key in URL:
            state = meta.setdefault(key, {})
            try:
                stamp, rows = parse(key, get(key))
                if not rows or stamp < state.get("date", ""):
                    raise ValueError("Older or empty")
                if key.startswith("NVD"):
                    old = read("nvd")
                    for i, x in rows.items():
                        if x["mod"] >= old.get(i, {}).get("mod", ""):
                            old[i] = x
                    write("nvd", old)
                elif key == "CISA KEV":
                    write("kev", rows)
                else:
                    ids = read("nvd").keys() | read("kev").keys()
                    write("epss", {i: rows[i] for i in ids if i in rows})
                state.update(date=stamp, count=len(rows), success=now(), error=None)
            except Exception as e:
                state["error"] = type(e).__name__
                print(key, str(e), flush=True)
            state["attempt"] = now()
            write("sources", meta)
        build(meta)
    finally:
        lock.release()


def build(meta):
    n, k, e = map(read, ["nvd", "kev", "epss"])
    urls = dict(URL)
    for i, x in read("live").items():
        if i not in n or (x.get("status") == "Rejected" and x["mod"] > n[i]["mod"]):
            n[i] = x
    state = read("queue")
    if state:
        meta = {
            **meta,
            "CVE Program": {**state, "pending": len(state.get("pending", {}))},
        }
        urls["CVE Program"] = "https://github.com/CVEProject/cvelistV5"
    rows = []
    for i in n.keys() | k.keys():
        x = {**k.get(i, {}), **n.get(i, {})}
        if x.get("status") == "Rejected":
            continue
        if i in k:
            x["product"] = k[i]["product"]
        rows.append(dict(id=i, epss=e.get(i), **x))
    rows.sort(key=lambda x: (x.get("pub") or x.get("kev", ""), x["id"]), reverse=True)
    write("catalog", dict(rows=rows, meta=meta, urls=urls, generated=now()))


if __name__ == "__main__":
    refresh()
