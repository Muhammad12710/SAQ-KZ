"""Defensive feeds, local cache and opt-in email alerts for self-hosted SAQ."""

import ssl, smtplib, time, os, json, re, html, hashlib, urllib.parse, urllib.request
from email.message import EmailMessage
from feeds import DATA, read, write, now

PH = "https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt"
POL = "https://polisia.kz/ru/wp-json/wp/v2/posts?"


def body(url):
    with urllib.request.urlopen(url, timeout=40) as response:
        b = response.read(32000001)
    if len(b) > 32000000:
        raise ValueError("too large")
    return b.decode("utf8")


def collect_ph():
    rows = sorted(
        {
            v.lower()
            for v in body(PH).splitlines()
            if re.fullmatch("[a-zA-Z0-9.-]{3,253}", v)
        }
    )
    if len(rows) < 10000:
        raise ValueError("short feed")
    write("phishing", {"at": now(), "domains": rows})
    return len(rows)


def collect_news():
    items = {r[2]: r for r in read("regional").get("news", [])}
    for key in ("интернет-мошенничеств", "фишинг"):
        params = urllib.parse.urlencode(
            {"search": key, "per_page": 100, "_fields": "id,date,link,title"}
        )
        posts = json.loads(body(POL + params))
        if not isinstance(posts, list) or not posts:
            raise ValueError("empty feed")
        for post in posts:
            link = post["link"]
            if not link.startswith("https://polisia.kz/ru/"):
                continue
            title = html.unescape(re.sub(r"<[^>]*>", "", post["title"]["rendered"]))[
                :450
            ]
            items[link] = [post["date"], title, link]
    rows = sorted(items.values(), reverse=True)[:2000]
    write("regional", dict(at=now(), news=rows))
    return len(rows)


def send(cfg, target, alerts):
    message = EmailMessage()
    message["From"] = cfg["sender"]
    message["To"] = target["address"]
    label = {
        "kk": "Осалдықтар туралы жаңалықтар",
        "ru": "Изменения уязвимостей",
        "en": "Vulnerability updates",
    }[target.get("language", "kk")]
    message["Subject"] = f"SAQ · {label} · {len(alerts)}"
    lines = [label, now(), ""]
    for x in alerts:
        lines.extend(
            [
                x["id"] + " · " + str(x.get("product", ""))[:120],
                f"CVSS {x.get('score')} · KEV {x.get('kev','—')}",
                "https://www.cve.org/CVERecord?id=" + x["id"],
                "",
            ]
        )
    message.set_content("\n".join(lines))
    with smtplib.SMTP_SSL(
        cfg["host"],
        int(cfg.get("port", 465)),
        context=ssl.create_default_context(),
        timeout=30,
    ) as server:
        server.login(cfg["username"], cfg["password"])
        server.send_message(message)


def changes(rows, target, previous):
    terms = [s.strip().casefold() for s in target["products"] if s.strip()]
    current = {}
    alerts = []
    for x in rows:
        if not any(term in (x.get("product") or "").casefold() for term in terms):
            continue
        v = [x.get("mod"), x.get("kev"), x.get("score")]
        current[x["id"]] = v
        if (
            previous is not None
            and previous.get(x["id"]) != v
            and (x.get("kev") or (x.get("score") or 0) >= target.get("min_cvss", 9))
        ):
            alerts.append(x)
    return current, alerts


def mail():
    path = os.getenv("SAQ_MAIL_CONFIG")
    if not path:
        return 0
    with open(path, encoding="utf8") as f:
        cfg = json.load(f)
    if cfg.get("enabled") is not True:
        return 0
    previous = read("mailstate")
    count = 0
    rows = read("catalog")["rows"]
    for t in cfg["recipients"]:
        if t.get("confirmed") is not True:
            continue
        key = hashlib.sha256(json.dumps(t, sort_keys=True).encode()).hexdigest()
        new, alerts = changes(rows, t, previous.get(key))
        if alerts:
            send(cfg, t, alerts[:40])
            count += 1
            for a in alerts[40:]:
                new[a["id"]] = previous[key].get(a["id"])
        previous[key] = new
        write("mailstate", previous)
    return count


def run():
    due = {}
    while True:
        for name, period, fn in [
            ("news", 900, collect_news),
            ("phishing", 600, collect_ph),
            ("mail", 300, mail),
        ]:
            if time.monotonic() < due.get(name, 0):
                continue
            try:
                count = fn()
                if name != "mail":
                    write(name + "-status", dict(last_success=now(), count=count))
            except Exception as e:
                print(name, type(e).__name__, flush=True)
                if name != "mail":
                    s = read(name + "-status")
                    s.update(error=type(e).__name__, attempt=now())
                    write(name + "-status", s)
            due[name] = time.monotonic() + period
        time.sleep(15)
