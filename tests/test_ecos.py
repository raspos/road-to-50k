"""Offline ECOS regression and API contract tests, without production credentials."""
import hashlib
import json
import os
import tempfile
import unittest
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from unittest.mock import patch

from pipeline import ecos


class EcosReferenceTests(unittest.TestCase):
    def setUp(self):
        self.snapshot = json.loads(ecos.REFERENCE.read_text(encoding="utf-8"))
        self.series = self.snapshot["series"]
        self.indicators = self.snapshot["indicators"]

    def test_all_original_observations(self):
        ecos.validate_reference(self.snapshot)
        values = {k: v["values"] for k, v in self.indicators.items()}
        self.assertEqual(sum(map(len, values.values())), 113)
        # The 2027-01-02 ECOS capture used to check the 2026-06-09 release.
        # An independently reviewed BOK revision must be documented before replacing it.
        serialized = json.dumps(values, sort_keys=True, separators=(",", ":"))
        self.assertEqual(hashlib.sha256(serialized.encode()).hexdigest(),
                         "01aae9a6ba07a237bbadc5834691ea74f0067c1a45c53fe6d537f3b78bf51038")

    def test_domestic_gni_and_annual_exchange_rates(self):
        annual = list(self.series.values())
        self.assertEqual([a[ecos.USD] for a in annual], [37926.9, 35284.3, 36157.8, 36856.6, 36963.4])
        self.assertEqual([a[ecos.FX] for a in annual], [1144.42, 1291.95, 1305.41, 1363.98, 1422.22])
        self.assertEqual(self.indicators[ecos.FX]["items"], ["0000001", "0000100"])

    def test_historical_milestones(self):
        history = self.indicators[ecos.USD]["values"]
        self.assertEqual(len(history), 73)
        self.assertEqual([float(history[y]) for y in ("1953", "2005", "2007", "2009", "2010")],
                         [66.5, 20026.2, 25019.0, 19915.9, 24109.9])
        self.assertEqual(Decimal(history["1953"]).quantize(Decimal(1), rounding=ROUND_HALF_UP), 67)
        self.assertEqual(20000 - Decimal(history["2009"]), Decimal("84.1"))
        entries = [y for y in range(1954, 2026)
                   if float(history[str(y - 1)]) < 20000 <= float(history[str(y)])]
        self.assertEqual(entries, [2005, 2010])

    def test_five_year_ratio_and_households(self):
        year = self.series["2025"]
        self.assertEqual(year["gdp_krw_billion"], 2676674.8)
        self.assertEqual(year["gni_krw_billion"], 2717062.8)
        self.assertEqual(year["net_primary_income_krw_billion"], 40388.0)
        self.assertEqual(year["gni_per_capita_manwon"], 5257.0)
        self.assertEqual(year["pgdi_per_capita_manwon"], 2917.7)
        ratios = [d["gni_krw_billion"] / d["gdp_krw_billion"] for d in self.series.values()]
        self.assertAlmostEqual(sum(ratios) / 5, 1.0131473992564781, places=14)

    def test_release_dates_are_not_collection_dates(self):
        release = self.snapshot["national_accounts_release"]
        self.assertEqual(release["published_at"], "2026-06-09")
        self.assertEqual(release["status"]["2024"], "확정")
        self.assertEqual(release["status"]["2025"], "잠정")
        self.assertTrue(release["url"].startswith("https://www.bok.or.kr/"))
        self.assertTrue(release["published_at"] < self.snapshot["collected_at"][:10])
        self.assertIsNone(self.snapshot["exchange_rate_release"]["published_at"])

    def test_prior_release_mix_rejected(self):
        self.series["2025"][ecos.USD] = 36855
        with self.assertRaises(ValueError):
            ecos.validate_reference(self.snapshot)
        self.indicators[ecos.USD]["values"]["2025"] = "36855"
        with self.assertRaisesRegex(ValueError, "KRW and USD"):
            ecos.validate_reference(self.snapshot)

    def test_inconsistent_accounting_rejected(self):
        self.indicators["net_primary_income_krw_billion"]["values"]["2025"] = "40388.2"
        with self.assertRaisesRegex(ValueError, "net primary income"):
            ecos.validate_reference(self.snapshot)


class EcosRefreshTests(unittest.TestCase):
    def setUp(self):
        base = tempfile.TemporaryDirectory()
        self.addCleanup(base.cleanup)
        self.report = Path(base.name) / "audit"
        self.ref = Path(base.name) / "approved.json"
        self.original = ecos.REFERENCE.read_bytes()
        self.ref.write_bytes(self.original)
        self.data = json.loads(self.original)["indicators"]
        self.fake_key = "mock-key-not-a-real-token"
        env = patch.dict(os.environ, {"ECOS_API_KEY": self.fake_key})
        env.start()
        self.addCleanup(env.stop)
        self.calls = []

    def tearDown(self):
        self.assertEqual(self.ref.read_bytes(), self.original)
        for f in self.report.glob("*.json"):
            self.assertNotIn(self.fake_key, f.read_text(encoding="utf-8"))

    def status(self):
        return json.loads((self.report / "status.json").read_text(encoding="utf-8"))

    def api(self, url):
        prefix = f"https://ecos.bok.or.kr/api/StatisticSearch/{self.fake_key}/json/kr/1/100/"
        self.assertTrue(url.startswith(prefix))
        table, frequency, start, end, *items = url[len(prefix):].split("/")
        self.calls.append((table, frequency, start, end, items))
        src = next(s for s in self.data.values() if s["table"] == table and s["items"] == items)
        rows = [dict(STAT_CODE=table, ITEM_CODE1=items[0], ITEM_CODE2=items[1] if len(items)>1 else None,
                     TIME=y, DATA_VALUE=v, UNIT_NAME=src["unit"]) for y,v in src["values"].items()]
        return {"StatisticSearch": {"row": rows, "list_total_count": len(rows)}}

    def test_identical_refresh_keeps_original_snapshot(self):
        ecos.check_ecos(self.ref, self.report, self.api)
        self.assertEqual(len(self.calls), 9)
        self.assertEqual(self.calls[0][2], "1953")
        self.assertTrue(all(row[1] == "A" for row in self.calls))
        self.assertEqual(self.status()["status"], "verified")
        self.assertEqual(self.status()["changes"], [])

    def test_revised_series_is_a_review_candidate_only(self):
        self.data["pgdi_per_capita_manwon"]["values"]["2025"] = "2917.8"
        with self.assertRaisesRegex(RuntimeError, "Editorial review"):
            ecos.check_ecos(self.ref, self.report, self.api)
        self.assertEqual(self.status()["status"], "review_required")
        change, = self.status()["changes"]
        self.assertEqual((change["previous"], change["current"]), ("2917.7", "2917.8"))
        self.assertTrue((self.report / "candidate.json").exists())

    def test_missing_key_stops_collection(self):
        del os.environ["ECOS_API_KEY"]
        with self.assertRaisesRegex(RuntimeError, "ECOS_API_KEY"):
            ecos.check_ecos(self.ref, self.report, self.api)
        self.assertEqual(self.status()["status"], "failed")
        self.assertEqual(self.calls, [])

    def test_remote_errors_do_not_disclose_paths(self):
        def offline(url):
            raise OSError(url)
        with self.assertRaises(RuntimeError) as caught:
            ecos.check_ecos(self.ref, self.report, offline)
        self.assertNotIn(self.fake_key, str(caught.exception))
        self.assertEqual(self.status()["status"], "failed")
        self.assertEqual(self.status()["phase"], ecos.USD)

    def test_malformed_api_responses_block_updates(self):
        for issue in ("missing", "duplicate", "frequency", "unit", "item", "invalid", "partial", "api_error"):
            def changed(url):
                result = self.api(url)["StatisticSearch"]
                rows = result["row"]
                if issue == "missing":
                    rows.pop(5)
                    result["list_total_count"] -= 1
                if issue == "duplicate":
                    rows[1] = rows[0]
                if issue == "frequency":
                    rows[0]["TIME"] = "1953Q1"
                if issue == "unit":
                    rows[0]["UNIT_NAME"] = "원"
                if issue == "item":
                    rows[0]["ITEM_CODE1"] = "10106"
                if issue == "invalid":
                    rows[0]["DATA_VALUE"] = "NaN"
                if issue == "partial":
                    result["list_total_count"] += 1
                if issue == "api_error":
                    return {"RESULT": {"MESSAGE": url}}
                return {"StatisticSearch": result}
            with self.subTest(issue=issue):
                with self.assertRaises(RuntimeError):
                    ecos.check_ecos(self.ref, self.report, changed)
                self.assertEqual(self.status()["status"], "failed")
