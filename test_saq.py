import unittest, tempfile
import app, feeds
from pathlib import Path


class TestSAQ(unittest.TestCase):
    def setUp(self):
        app.attempts.clear()
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.original = app.DB
        self.addCleanup(setattr, app, "DB", self.original)
        app.DB = Path(self.tmp.name) / "db"
        app.init()
        self.client = app.app.test_client()
        self.headers = [
            {"Authorization": "Bearer " + app.issue(*u)}
            for u in [
                ("A", "One", "admin"),
                ("B", "Two", "analyst"),
                ("C", "One", "reader"),
            ]
        ]
        self.data = dict(
            kind="domain-name",
            val="test.example",
            confidence=90,
            scope="org",
            note="Test",
        )

    def create(self, **data):
        return self.client.post(
            "/api/reports", headers=self.headers[0], json={**self.data, **data}
        )

    def test_roles(self):
        c = self.client
        self.assertEqual(c.get("/api/reports").status_code, 401)
        self.assertEqual(
            c.post("/api/reports", headers=self.headers[2], json=self.data).status_code,
            403,
        )
        self.assertEqual(
            c.post("/api/refresh", headers=self.headers[1]).status_code, 403
        )
        self.assertEqual(c.get("/api/log", headers=self.headers[1]).status_code, 403)

    def test_visibility(self):
        self.create()
        r = self.create(scope="network", kind="incident")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(
            [
                len(self.client.get("/api/reports", headers=h).json)
                for h in self.headers
            ],
            [2, 1, 2],
        )
        for h, code in zip(self.headers, [200, 404, 403]):
            self.assertEqual(
                self.client.post(
                    "/api/reports/" + r.json["id"], headers=h, json={"status": "review"}
                ).status_code,
                code,
            )

    def test_export(self):
        r = self.create(scope="network", kind="ipv4-addr", val="192.0.2.1")
        self.create()
        get = lambda: self.client.get("/api/stix", headers=self.headers[1]).json[
            "objects"
        ]
        self.assertEqual(len(get()), 1)
        self.assertEqual(get()[0]["pattern"], "[ipv4-addr:value = '192.0.2.1']")
        self.client.post(
            "/api/reports/" + r.json["id"],
            headers=self.headers[0],
            json={"status": "revoked"},
        )
        self.assertFalse(get())

    def test_validation(self):
        for bad in [
            dict(kind="sha256"),
            dict(val="bad!"),
            dict(scope="public"),
            dict(confidence=-1),
            dict(cve="invalid"),
        ]:
            self.assertEqual(self.create(**bad).status_code, 400)

    def test_snapshot(self):
        rows = feeds.read("catalog")["rows"]
        self.assertGreater(len(rows), 1000)
        self.assertEqual(len(rows), len({x["id"] for x in rows}))

    def test_failure(self):
        old = feeds.DATA
        self.addCleanup(setattr, feeds, "DATA", old)
        feeds.DATA = Path(self.tmp.name)
        feeds.write("nvd", {"CVE-2025-1234": {"pub": "2025-01-01"}})
        feeds.refresh(lambda _: b"broken")
        self.assertEqual(feeds.read("catalog")["rows"][0]["id"], "CVE-2025-1234")
        self.assertTrue(all(x["error"] for x in feeds.read("sources").values()))

    def test_public(self):
        import re

        with self.client.get("/") as r:
            paths = re.findall(r'(?:src|href)="([^"]+)"', r.get_data(as_text=True))
            self.assertTrue(paths)
            for p in paths:
                with self.client.get("/" + p) as asset:
                    self.assertEqual(asset.status_code, 200)
        with self.client.get("/api/catalog") as r:
            self.assertEqual(r.headers["Content-Encoding"], "gzip")
        self.assertEqual(self.client.get("/data/exchange.sqlite").status_code, 404)

    def test_rate_limit(self):
        app.attempts.clear()
        for _ in range(30):
            self.assertEqual(self.client.post("/api/reports").status_code, 401)
        self.assertEqual(self.client.post("/api/reports").status_code, 429)
        app.attempts.clear()

    def test_health(self):
        self.assertTrue(self.client.get("/healthz").json["catalog"])
        self.assertIn("last_success", self.client.get("/status.json").json["cve"])

    def test_enrichment(self):
        old = feeds.DATA
        self.addCleanup(setattr, feeds, "DATA", old)
        feeds.DATA = Path(self.tmp.name)
        i = "CVE-2026-99999"
        feeds.write(
            "live", {i: dict(status="CVE Program", pub="2026-12-18", mod="2026-12-19")}
        )
        feeds.build({})
        self.assertEqual(feeds.read("catalog")["rows"][0]["status"], "CVE Program")
        feeds.write(
            "nvd",
            {i: dict(status="Analyzed", pub="2026-12-18", mod="2026-12-20", score=9.1)},
        )
        feeds.build({})
        self.assertEqual(len(feeds.read("catalog")["rows"]), 1)
        self.assertEqual(feeds.read("catalog")["rows"][0]["score"], 9.1)

    def test_failed_source_persists(self):
        import live
        from unittest.mock import patch

        old = feeds.DATA
        self.addCleanup(setattr, feeds, "DATA", old)
        feeds.DATA = Path(self.tmp.name)
        feeds.write("live", {"CVE-2025-9876": {"pub": "2025-02-01"}})
        with patch.object(live, "load_json", side_effect=TimeoutError):
            live.tick()
        self.assertEqual(feeds.read("queue")["error"], "TimeoutError")
        self.assertEqual(len(feeds.read("catalog")["rows"]), 1)

    def test_digest(self):
        import regional

        rows = [dict(id="CVE-2026-1234", mod="v1", score=9.5, product="Example System")]
        target = {"products": ["example"]}
        old, new = regional.changes(rows, target, None)
        self.assertEqual(new, [])
        self.assertEqual(regional.changes(rows, target, old)[1], [])
        rows[0]["mod"] = "v2"
        self.assertEqual(regional.changes(rows, target, old)[1], rows)
        rows[0]["score"] = 4
        self.assertEqual(regional.changes(rows, target, old)[1], [])
        rows[0]["kev"] = "2026-12-01"
        self.assertEqual(regional.changes(rows, target, old)[1], rows)

    def test_mail_off(self):
        import regional, os
        from unittest.mock import patch

        with patch.dict(
            os.environ,
            {"SAQ_MAIL_CONFIG": str(Path(__file__).parent / "mail.example.json")},
        ), patch.object(regional, "send") as fn:
            self.assertEqual(regional.mail(), 0)
            fn.assert_not_called()

    def test_no_private_feed(self):
        for name in ["mailstate", "exchange.sqlite", "queue", "nvd"]:
            self.assertEqual(self.client.get("/feeds/" + name).status_code, 404)

    def test_feed_validation(self):
        import regional
        from unittest.mock import patch

        with patch.object(regional, "body", return_value="test.example"), patch.object(
            regional, "write"
        ) as w:
            with self.assertRaises(ValueError):
                regional.collect_ph()
            w.assert_not_called()

    def test_public_only(self):
        import os
        from unittest.mock import patch

        with patch.dict(os.environ, {"SAQ_PUBLIC_ONLY": "1"}):
            self.assertIn(
                'data-public-only="1"', self.client.get("/").get_data(as_text=True)
            )
            for endpoint in ("me", "reports", "stix", "refresh", "log", "sync"):
                self.assertEqual(
                    self.client.get(
                        "/api/" + endpoint, headers=self.headers[0]
                    ).status_code,
                    404,
                )
            with self.client.get("/api/catalog") as response:
                self.assertEqual(response.status_code, 200)
