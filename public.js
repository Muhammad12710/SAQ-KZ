// Public edition. Only fixed feed routes, no private credentials.
window.SAQ_PUBLIC = true;
let cache,
  updating = false,
  lastBulk = 0;
const idOK = (id) => /^CVE-[0-9]{4}-[0-9]{4,19}$/.test(id);
const github = "https://raw.githubusercontent.com/",
  cveBase = github + "CVEProject/cvelistV5/main/cves/";
async function requestData(url, asText = false) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(40000),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  let buf = await r.arrayBuffer();
  if (new Uint8Array(buf)[0] === 31)
    buf = await new Response(
      new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
  const text = new TextDecoder().decode(buf);
  return asText ? text : JSON.parse(text);
}
async function loadFeed(path) {
  const key = path.split("/").pop();
  if (path === "catalog.bin") return requestData("/catalog.bin");
  if (key === "delta") return requestData(cveBase + "delta.json");
  if (idOK(key)) {
    const [, year, no] = key.split("-");
    return requestData(
      cveBase + year + "/" + no.slice(0, -3) + "xxx/" + key + ".json",
    );
  }
  if (key === "kev")
    return requestData(
      github + "cisagov/kev-data/develop/known_exploited_vulnerabilities.json",
    );
  if (key === "epss") {
    for (let i = 0; i < 3; i++) {
      const dt = new Date(Date.now() - 86400000 * i).toISOString().slice(0, 10);
      try {
        return await requestData(
          github +
            "empiricalsec/epss_scores/main/" +
            dt.slice(0, 4) +
            "/epss_scores-" +
            dt +
            ".csv.gz",
          true,
        );
      } catch {}
    }
    throw Error("EPSS");
  }
  const prefix = key === "recent" ? "pub" : "lastMod",
    now = Date.now(),
    end = new Date(now).toISOString(),
    begin = new Date(now - (key === "recent" ? 2 : 1) * 86400000).toISOString();
  const uri =
    "https://services.nvd.nist.gov/rest/json/cves/2.0?" +
    prefix +
    "StartDate=" +
    begin +
    "&" +
    prefix +
    "EndDate=" +
    end;
  const data = await requestData(uri);
  while (
    data.vulnerabilities.length < data.totalResults &&
    data.vulnerabilities.length < 6000
  ) {
    await new Promise((r) => setTimeout(r, 6800));
    let next = await requestData(
      uri + "&startIndex=" + data.vulnerabilities.length,
    );
    if (!next.vulnerabilities.length) break;
    data.vulnerabilities.push(...next.vulnerabilities);
  }
  return data;
}
function snapshotStore(value) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("SAQ-public-v2", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("cache");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      let db = req.result,
        tx = db.transaction("cache", value ? "readwrite" : "readonly"),
        obj = tx.objectStore("cache");
      let result = value ? obj.put(value, "data") : obj.get("data");
      tx.oncomplete = () => {
        db.close();
        resolve(result.result);
      };
      tx.onabort = () => reject(tx.error);
    };
  });
}
async function publicCatalog() {
  if (!cache) {
    let prior = await snapshotStore().catch(() => null);
    cache = prior?.rows?.length ? prior : await loadFeed("catalog.bin");
    if (prior) lastBulk = prior.bulk || 0;
  }
  if (!updating)
    setTimeout(
      () =>
        refreshPublic().catch(() => {
          updating = false;
        }),
      50,
    );
  return cache;
}
async function refreshPublic() {
  if (updating) return;
  updating = true;
  const map = new Map(cache.rows.map((x) => [x.id, { ...x }]));
  const meta = structuredClone(cache.meta);
  async function source(name, route, apply) {
    try {
      let obj = await loadFeed("feed/" + route);
      const [date, count] = await apply(obj);
      meta[name] = { date, count, success: new Date().toISOString() };
    } catch {
      meta[name] = { ...meta[name], error: "Unavailable" };
    }
  }
  const delta = source("CVE Program", "delta", async (d) => {
    if (!Array.isArray(d.new)) throw Error();
    const entries = d.new.filter((x) => idOK(x.cveId) && !map.has(x.cveId));
    for (const e of entries) {
      let stamp = d.fetchTime;
      map.set(e.cveId, {
        id: e.cveId,
        pub: stamp,
        mod: stamp,
        status: "CVE Program",
        product: "CVE Program",
        desc: "CVE.org · " + e.cveId,
      });
    }
    await Promise.allSettled(
      entries.slice(0, 12).map(async (e) => {
        let i = e.cveId,
          v = await loadFeed("feed/" + i),
          a = v.containers.cna;
        if (
          v.cveMetadata.cveId !== i ||
          v.cveMetadata.state !== "PUBLISHED" ||
          map.get(i)?.status !== "CVE Program"
        )
          return;
        let m = (a.metrics || [])
            .flatMap((x) => Object.values(x))
            .find((x) => x?.baseScore != null),
          p = a.affected?.[0];
        map.set(i, {
          ...map.get(i),
          pub: v.cveMetadata.datePublished,
          product: [p?.vendor, p?.product].filter(Boolean).join(" · "),
          desc:
            a.descriptions?.find((x) => x.lang.startsWith("en"))?.value || "",
          score: m?.baseScore,
          ver: m?.version,
        });
      }),
    );
    return [d.fetchTime, d.new.length];
  });
  async function nvd(data) {
    if (data.totalResults !== data.vulnerabilities.length) throw Error();
    for (let { cve: c } of data.vulnerabilities) {
      if (!idOK(c.id)) continue;
      let old = map.get(c.id) || {};
      if (old.status !== "CVE Program" && old.mod > c.lastModified) continue;
      if (c.vulnStatus === "Rejected") {
        map.delete(c.id);
        continue;
      }
      const m = [
        "cvssMetricV40",
        "cvssMetricV31",
        "cvssMetricV30",
        "cvssMetricV2",
      ].flatMap((k) => c.metrics?.[k] || [])[0]?.cvssData;
      const p = c.affected?.[0]?.affectedData?.[0];
      map.set(c.id, {
        ...old,
        id: c.id,
        status: c.vulnStatus,
        pub: c.published,
        mod: c.lastModified,
        score: m?.baseScore,
        ver: m?.version,
        product:
          [p?.vendor, p?.product].filter(Boolean).join(" · ") ||
          old.product ||
          "",
        desc: c.descriptions?.find((x) => x.lang === "en")?.value || "",
        cwe: c.weaknesses?.[0]?.description?.[0]?.value || "",
      });
    }
    return [data.timestamp, data.totalResults];
  }
  if (Date.now() - lastBulk >= 7200000) {
    lastBulk = Date.now();
    await source("NVD recent", "recent", nvd);
    await new Promise((r) => setTimeout(r, 6800));
    await source("NVD modified", "modified", nvd);
    await source("CISA KEV", "kev", (d) => {
      if (!d.count || d.count !== d.vulnerabilities.length) throw Error();
      for (let [id, x] of map) {
        if (!x.pub) map.delete(id);
        else for (let f of ["kev", "action", "title", "ransom"]) delete x[f];
      }
      for (let v of d.vulnerabilities) {
        const id = v.cveID;
        if (!idOK(id)) continue;
        map.set(id, {
          desc: v.shortDescription,
          ...map.get(id),
          id,
          product: v.vendorProject + " · " + v.product,
          kev: v.dateAdded,
          title: v.vulnerabilityName,
          action: v.requiredAction,
          ransom: v.knownRansomwareCampaignUse,
        });
      }
      return [d.dateReleased, d.count];
    });
    await source("FIRST EPSS", "epss", (s) => {
      let lines = s.split("\n");
      if (lines.length < 100000 || !lines[0].includes("score_date:"))
        throw Error();
      for (let v of map.values()) v.epss = null;
      for (let line of lines) {
        const i = line.indexOf(","),
          x = map.get(line.slice(0, i));
        if (x) {
          let n = parseFloat(line.slice(i + 1));
          if (n >= 0 && n <= 1) x.epss = n;
        }
      }
      return [lines[0].split("score_date:")[1], lines.length - 3];
    });
  }
  await delta;
  cache = {
    ...cache,
    meta,
    generated: Object.values(meta)
      .map((m) => m.success || "")
      .sort()
      .at(-1),
    rows: [...map.values()].sort((a, b) =>
      (b.pub || b.kev || "").localeCompare(a.pub || a.kev || ""),
    ),
  };
  cache.bulk = lastBulk;
  if (Object.values(meta).some((x) => x.error))
    cache.bulk = lastBulk = Math.min(lastBulk, Date.now() - 6600000);
  snapshotStore(cache).catch(() => {});
  updating = false;
  if (!modal.open && !document.activeElement.matches("input,textarea,select")) {
    cat = cache;
    rows = cache.rows;
    vectors = null;
    if (![10,11,13].includes(page)) render();
  }
}
