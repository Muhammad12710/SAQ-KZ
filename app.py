import hashlib, ipaddress, secrets, sqlite3, sys, time, uuid
from flask import Flask, request, abort, g, send_file, jsonify
from feeds import *
from live import follow
import regional
from collections import OrderedDict

attempts = OrderedDict()
limit_lock = threading.Lock()


def throttle():
    addr = (
        request.headers.get("X-Real-IP", request.remote_addr)
        if os.getenv("SAQ_PROXY") == "1"
        else request.remote_addr
    )
    with limit_lock:
        key = (addr, request.method)
        stamp = time.monotonic()
        bucket, hits = attempts.pop(key, (stamp, 0))
        if stamp - bucket > 60:
            bucket, hits = stamp, 0
        attempts[key] = (bucket, hits + 1)
        if len(attempts) > 10000:
            attempts.popitem(last=False)
        if hits >= (30 if request.method == "POST" else 120):
            abort(429)


app = Flask(__name__, static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 16384
DB = DATA / "exchange.sqlite"


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB, timeout=10)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close(exc):
    if "db" in g:
        g.db.close()


def init():
    with sqlite3.connect(DB) as d:
        d.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users(hash TEXT PRIMARY KEY,name TEXT UNIQUE,org TEXT,role TEXT);
        CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,created TEXT,author TEXT,org TEXT,scope TEXT,kind TEXT,val TEXT,note TEXT,cve TEXT,status TEXT,confidence INTEGER);
        CREATE TABLE IF NOT EXISTS log(t TEXT,actor TEXT,org TEXT,event TEXT,report TEXT);
        """)


def issue(name, org, role):
    if (
        role not in ["reader", "analyst", "admin"]
        or not name.strip()
        or not org.strip()
    ):
        raise ValueError()
    token = secrets.token_urlsafe(32)
    with sqlite3.connect(DB) as d:
        d.execute("INSERT INTO users VALUES(?,?,?,?)", (digest(token), name, org, role))
    return token


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@app.before_request
def check():
    throttle()
    if (
        os.getenv("SAQ_PUBLIC_ONLY") == "1"
        and request.path.startswith("/api/")
        and request.path != "/api/catalog"
    ):
        abort(404)
    if request.path.startswith("/api/") and request.path != "/api/catalog":
        auth = request.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            abort(401)
        g.user = (
            db()
            .execute(
                "SELECT name,org,role FROM users WHERE hash=?", (digest(auth[7:]),)
            )
            .fetchone()
        )
        if not g.user:
            abort(401)
        if request.method == "POST" and g.user["role"] == "reader":
            abort(403)


@app.after_request
def protect(r):
    r.headers.update(
        {
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'self'; connect-src 'self' https://raw.githubusercontent.com https://polisia.kz; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
        }
    )
    return r


@app.get("/")
def index():
    if os.getenv("SAQ_PUBLIC_ONLY") == "1":
        return (
            (ROOT / "static" / "index.html")
            .read_text(encoding="utf-8")
            .replace("<body>", '<body data-public-only="1">')
        )
    return app.send_static_file("index.html")


@app.get("/api/catalog")
def catalog():
    r = send_file(DATA / "catalog.gz", mimetype="application/json", conditional=False)
    r.headers["Content-Encoding"] = "gzip"
    return r


@app.get("/feeds/<name>")
def cached_feed(name):
    if name not in ("phishing", "regional"):
        abort(404)
    path = DATA / (name + ".gz")
    if not path.is_file():
        abort(503)
    result = send_file(path, mimetype="application/json", conditional=False)
    result.headers["Content-Encoding"] = "gzip"
    return result


@app.get("/api/me")
def me():
    return dict(g.user)


def audit(event, rid=""):
    db().execute(
        "INSERT INTO log VALUES(?,?,?,?,?)",
        (now(), g.user["name"], g.user["org"], event, rid),
    )


@app.get("/api/log")
def logs():
    if g.user["role"] != "admin":
        abort(403)
    return jsonify(
        [
            dict(r)
            for r in db().execute(
                "SELECT * FROM log WHERE org=? ORDER BY rowid DESC LIMIT 500",
                (g.user["org"],),
            )
        ]
    )


@app.post("/api/refresh")
def sync():
    if g.user["role"] != "admin":
        abort(403)
    if lock.locked():
        abort(409)
    audit("sync")
    db().commit()
    threading.Thread(target=refresh, daemon=True).start()
    return {"started": True}, 202


@app.get("/api/sync")
def state():
    return {"running": lock.locked()}


def field(key, length, optional=False):
    data = request.get_json()
    if not isinstance(data, dict):
        abort(400)
    v = data.get(key, "")
    if not isinstance(v, str) or len(v) > length or (not optional and not v.strip()):
        abort(400)
    return v.strip()


@app.post("/api/reports")
def create():
    kind = field("kind", 12)
    val = field("val", 253)
    scope = field("scope", 12)
    note = field("note", 2500)
    cve = field("cve", 32, True).upper()
    conf = request.json.get("confidence")
    if type(conf) != int or not 0 <= conf <= 100 or scope not in ("org", "network"):
        abort(400)
    if cve and not re.fullmatch(r"CVE-\d{4}-\d{4,19}", cve):
        abort(400)
    if kind == "ipv4-addr":
        try:
            val = str(ipaddress.IPv4Address(val))
        except ValueError:
            abort(400)
    elif kind == "domain-name":
        val = val.lower()
        if not re.fullmatch(
            r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}", val
        ):
            abort(400)
    elif kind == "sha256":
        val = val.lower()
        if not re.fullmatch("[0-9a-f]{64}", val):
            abort(400)
    elif kind != "incident":
        abort(400)
    rid = str(uuid.uuid4())
    db().execute(
        "INSERT INTO reports VALUES(?,?,?,?,?,?,?,?,?,?,?)",
        (
            rid,
            now(),
            g.user["name"],
            g.user["org"],
            scope,
            kind,
            val,
            note,
            cve,
            "open",
            conf,
        ),
    )
    audit("create " + scope, rid)
    db().commit()
    return {"id": rid}, 201


@app.post("/api/reports/<rid>")
def update(rid):
    status = field("status", 15)
    if status not in ("open", "review", "closed", "revoked"):
        abort(400)
    if (
        not db()
        .execute(
            "UPDATE reports SET status=? WHERE id=? AND org=?",
            (status, rid, g.user["org"]),
        )
        .rowcount
    ):
        abort(404)
    audit(status, rid)
    db().commit()
    return {"status": status}


def visible():
    return [
        dict(r)
        for r in db().execute(
            "SELECT * FROM reports WHERE org=? OR scope='network' ORDER BY rowid DESC",
            (g.user["org"],),
        )
    ]


@app.get("/api/reports")
def reports():
    return jsonify(visible())


@app.get("/api/stix")
def stix():
    objects = []
    for r in visible():
        if r["kind"] == "incident" or r["status"] in ("revoked", "closed"):
            continue
        path = (
            "file:hashes.'SHA-256'" if r["kind"] == "sha256" else r["kind"] + ":value"
        )
        t = r["created"].replace("+00:00", ".000Z")
        objects.append(
            dict(
                type="indicator",
                spec_version="2.1",
                id="indicator--" + r["id"],
                created=t,
                modified=t,
                valid_from=t,
                name=r["val"],
                pattern=f"[{path} = '{r['val']}']",
                pattern_type="stix",
                confidence=r["confidence"],
                labels=["saq-" + r["scope"]],
            )
        )
    audit("export")
    db().commit()
    return dict(type="bundle", id="bundle--" + str(uuid.uuid4()), objects=objects)


@app.get("/healthz")
def health():
    return {"service": "SAQ", "catalog": (DATA / "catalog.gz").exists()}, (
        200 if (DATA / "catalog.gz").exists() else 503
    )


@app.get("/status.json")
def freshness():
    sources = read("sources")
    q = read("queue")
    return {
        "feeds": sources,
        "regional": read("news-status"),
        "phishing": read("phishing-status"),
        "cve": {
            "date": q.get("date"),
            "last_success": q.get("success"),
            "pending": len(q.get("pending", {})),
            "error": q.get("error"),
        },
    }


def loop():
    while True:
        try:
            refresh()
        except Exception as e:
            print("Refresh error", type(e).__name__, flush=True)
        time.sleep(7200)


if __name__ == "__main__":
    init()
    if sys.argv[1:]:
        if sys.argv[1] == "add" and len(sys.argv) == 5:
            print(issue(*sys.argv[2:]))
        elif sys.argv[1] == "backup" and len(sys.argv) == 3:
            path = Path(sys.argv[2])
            path.touch(mode=0o600, exist_ok=False)
            with sqlite3.connect(DB) as src, sqlite3.connect(path) as dest:
                src.backup(dest)
                assert dest.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
            print("OK")
        elif sys.argv[1] == "revoke" and len(sys.argv) == 3:
            with sqlite3.connect(DB) as d:
                print(
                    d.execute("DELETE FROM users WHERE name=?", (sys.argv[2],)).rowcount
                )
        else:
            sys.exit(
                "python app.py add NAME ORG admin|analyst|reader   /   python app.py revoke NAME"
            )
    else:
        with sqlite3.connect(DB) as d:
            first = not d.execute("SELECT 1 FROM users").fetchone()
        if first and not os.getenv("SAQ_HOST") and os.getenv("SAQ_PUBLIC_ONLY") != "1":
            token = issue("Admin", "SAQ", "admin")
            print(
                "SAVE YOUR PRIVATE ADMIN TOKEN / СОХРАНИТЕ КЛЮЧ АДМИНИСТРАТОРА:",
                token,
                flush=True,
            )
        from waitress import serve

        threading.Thread(target=regional.run, daemon=True).start()
        threading.Thread(target=follow, daemon=True).start()
        threading.Thread(target=loop, daemon=True).start()
        print("http://127.0.0.1:8765", flush=True)
        if sys.platform == "win32" and "SAQ_HOST" not in os.environ:
            import webbrowser

            threading.Timer(
                1.5, lambda: webbrowser.open("http://127.0.0.1:8765")
            ).start()
        serve(app, host=os.getenv("SAQ_HOST", "127.0.0.1"), port=8765)
