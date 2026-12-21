"""Incremental CVE Program ingestion. Keep the queue on disk across restarts."""

import concurrent.futures, time
from feeds import *

BASE_CVE = "https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/"


def load_json(url):
    with urllib.request.urlopen(url, timeout=20) as r:
        raw = r.read(35000001)
        if len(raw) > 35000000:
            raise ValueError("Oversize")
        return json.loads(raw)


def record(i):
    year, seq = i.split("-")[1:]
    obj = load_json(f"{BASE_CVE}{year}/{seq[:-3]}xxx/{i}.json")
    info = obj["cveMetadata"]
    if info["cveId"] != i:
        raise ValueError("ID mismatch")
    if info["state"] == "REJECTED":
        return dict(status="Rejected", mod=info["dateUpdated"])
    c = obj["containers"]["cna"]
    a = next(iter(c.get("affected", [])), {})
    m = next(
        (
            v
            for entry in c.get("metrics", [])
            for k, v in entry.items()
            if k.startswith("cvss") and "baseScore" in v
        ),
        {},
    )
    return dict(
        pub=info["datePublished"],
        mod=info.get("dateUpdated", info["datePublished"]),
        desc=next(
            (
                d["value"]
                for d in c.get("descriptions", [])
                if d["lang"].startswith("en")
            ),
            "",
        ),
        product=" · ".join(
            x for x in (a.get("vendor"), a.get("product")) if x and x != "n/a"
        ),
        score=m.get("baseScore"),
        ver=m.get("version"),
        cwe=next(
            (
                d["cweId"]
                for w in c.get("problemTypes", [])
                for d in w["descriptions"]
                if "cweId" in d
            ),
            "",
        ),
        status="CVE Program",
    )


def tick():
    state = read("queue")
    pending = state.get("pending", {})
    live = read("live")
    mark = state.get("mark", "")
    path = (
        "deltaLog"
        if not mark or time.time() - state.get("reconcile", 0) > 1800
        else "delta"
    )
    try:
        data = load_json(BASE_CVE + path + ".json")
        events = data if isinstance(data, list) else [data]
        floor = mark or read("sources").get("NVD recent", {}).get("date", "")[:19]
        for event in reversed(events):
            if event["fetchTime"] <= floor:
                continue
            for c in event["new"]:
                if re.fullmatch("CVE-[0-9]{4}-[0-9]{4,19}", c["cveId"]):
                    if c["cveId"] not in live:
                        pending[c["cveId"]] = event["fetchTime"]
        if path == "deltaLog":
            state.update(mark=max(mark, events[0]["fetchTime"]), reconcile=time.time())
        state.update(date=events[0]["fetchTime"], success=now(), error=None)
    except Exception as exc:
        state.update(error=type(exc).__name__)
    known = read("nvd")
    pending = {i: d for i, d in pending.items() if i not in known}
    batch = sorted(pending, key=pending.get, reverse=True)[:40]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        tasks = {pool.submit(record, i): i for i in batch}
        for task in concurrent.futures.as_completed(tasks):
            i = tasks[task]
            try:
                live[i] = task.result()
                pending.pop(i)
            except Exception:
                pending[i] = ""
    state.update(pending=pending, count=len(live), attempt=now())
    with lock:
        write("live", live)
        write("queue", state)
        build(read("sources"))
    print(
        "CVE Program",
        len(live),
        "pending",
        len(pending),
        state.get("error"),
        flush=True,
    )


def follow():
    while True:
        start = time.monotonic()
        try:
            tick()
        except Exception as exc:
            print(type(exc).__name__, flush=True)
        time.sleep(max(15, 120 - (time.monotonic() - start)))


if __name__ == "__main__":
    tick()
