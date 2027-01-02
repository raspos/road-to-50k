"""Regressions for editorial text, calculated observations and both published JSON copies."""

import json
import math
import unittest
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from unittest.mock import patch

from pipeline.narratives import build_narratives
from pipeline.process_data import DEFAULT_PEERS, KO_NAMES

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data/raw"
PROCESSED = ROOT / "data/processed/road_to_50k_data.json"
PUBLIC = ROOT / "web/public/data/road_to_50k_data.json"
BASE = {
    "NY.GNP.MKTP.CD": "current US$", "NY.GDP.MKTP.CD": "current US$",
    "NY.GNP.MKTP.CN": "current LCU", "NY.GDP.MKTP.CN": "current LCU",
    "SP.POP.TOTL": "persons", "PA.NUS.FCRF": "LCU per US$",
}
RATIOS = ("NV.IND.MANF.ZS", "NV.SRV.TOTL.ZS", "NE.EXP.GNFS.ZS", "NE.GDI.TOTL.ZS")


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def independent_data():
    data = {}
    for code, unit in {**BASE, **dict.fromkeys(RATIOS, "% of GDP")}.items():
        raw = read(RAW / f"wb_{code}.json")
        if raw["indicator_code"] != code or raw["unit"] != unit:
            raise ValueError(f"{code} incorrect indicator or unit")
        series = data[code] = {}
        for row in raw["records"]:
            iso, year = row["countryiso3code"], int(row["date"])
            if iso not in DEFAULT_PEERS or row["value"] is None:
                continue
            country = series.setdefault(iso, {})
            if year in country or not math.isfinite(row["value"]):
                raise ValueError(f"{code} {iso} {year} duplicate or nonfinite observation")
            country[year] = row["value"]
    return data


class TestNarratives(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = read(RAW / "dna_country_narratives.json")
        cls.data = independent_data()
        cls.summaries, cls.cards = cls.build()

    @classmethod
    def build(cls):
        return build_narratives(cls.config, cls.data, DEFAULT_PEERS, KO_NAMES)

    def test_editorial_fields_have_no_statistics(self):
        self.assertEqual(set(self.config["historical_years"]), {"structure_start", "japan_comparison"})
        for iso, card in self.config["countries"].items():
            self.assertFalse(set(card) & {"gni_vs_gdp_note", "structure_shift", "sector_chart"})
            copy = [card[k] for k in ("epithet_ko", "headline_ko", "korea_lesson")]
            for industry in card["core_industries"]:
                self.assertEqual(set(industry), {"name", "companies"})
                copy.extend(industry.values())
            self.assertNotRegex(" ".join(copy), r"[\d%$]|최고|최대|세계\s*위", iso)

    def test_fourteen_peers_use_the_raw_year_and_amounts(self):
        self.assertEqual(len(self.summaries), 14)
        self.assertEqual(set(self.summaries), set(DEFAULT_PEERS))
        for iso, summary in self.summaries.items():
            with self.subTest(iso=iso):
                y = max(self.data["NY.GNP.MKTP.CD"][iso])
                pop = self.data["SP.POP.TOTL"][iso][y]
                self.assertEqual(summary["year"], y)
                self.assertIn(f"{y}년", summary["text"])
                for label, field, code in [("GNI", "gni_pc_usd", "NY.GNP.MKTP.CD"),
                                           ("GDP", "gdp_pc_usd", "NY.GDP.MKTP.CD")]:
                    per_capita = self.data[code][iso][y] / pop
                    self.assertEqual(summary[field], per_capita)
                    dollars = Decimal(str(per_capita)).quantize(Decimal(1), rounding=ROUND_HALF_UP)
                    self.assertIn(f"{label}는 {dollars:,}달러", summary["text"])
                n = self.data["NY.GNP.MKTP.CN"][iso][y]
                d = self.data["NY.GDP.MKTP.CN"][iso][y]
                self.assertAlmostEqual(summary["nfi_to_gdp_pct"], (n - d) * 100 / d, places=10)
                self.assertIn(f"{(n - d) * 100 / d:+.1f}%", summary["text"])
                self.assertNotRegex(summary["text"], r"NaN|Infinity|None|[{}]")

    def test_milestones_recomputed_for_all_peers(self):
        for iso, s in self.summaries.items():
            totals = self.data["NY.GNP.MKTP.CD"][iso]
            populations = self.data["SP.POP.TOTL"][iso]
            years = range(1970, max(totals) + 1)
            first = next((y for y in years if totals[y] >= 50000 * populations[y]), None)
            below = next((y for y in years if first and y > first and totals[y] < 50000 * populations[y]), None)
            again = next((y for y in years if below and y > below and totals[y] >= 50000 * populations[y]), None)
            for k, expected in [("first_50k_year", first), ("first_exit_year", below), ("first_return_year", again)]:
                self.assertEqual(s[k], expected, (iso, k))
                if expected:
                    self.assertIn(str(expected), s["text"])

    def test_exhibition_structures_and_coverage(self):
        for iso, card in self.cards["countries"].items():
            self.assertEqual(card["gni_vs_gdp_note"], self.summaries[iso]["text"])
            comp = card["structure_shift"]
            self.assertEqual(comp["past_year"], 1995)
            years = set.intersection(*(set(self.data[key][iso]) for key in RATIOS))
            self.assertEqual(comp["curr_year"], max(y for y in years if y <= self.summaries[iso]["year"]))
            self.assertIn(str(comp["curr_year"]), card["sector_chart"]["title"])
            for collection, keys in [(comp["items"], ["past", "curr"]), (card["sector_chart"]["bars"], ["value"])]:
                self.assertEqual({r["source_code"] for r in collection}, set(RATIOS))
                for item in collection:
                    for key in keys:
                        year = comp["past_year"] if key == "past" else comp["curr_year"]
                        self.assertEqual(item[key], self.data[item["source_code"]][iso][year])

    def test_official_reference_vintage(self):
        # Fixed observations for the audited vintage. A revised WDI release needs editorial review.
        for iso, expected in {"IRL": 88743, "SGP": 82118, "CHE": 110629, "DNK": 80348,
                              "NLD": 71954, "JPN": 38305, "KOR": 36958}.items():
            p = self.data["SP.POP.TOTL"][iso][2025]
            self.assertEqual(round(self.data["NY.GNP.MKTP.CD"][iso][2025] / p), expected)
        for iso, expected in {"IRL": 124328, "DNK": 78372, "KOR": 36408}.items():
            p = self.data["SP.POP.TOTL"][iso][2025]
            self.assertEqual(round(self.data["NY.GDP.MKTP.CD"][iso][2025] / p), expected)

    def test_unchanged_fixed_dates_on_refresh(self):
        extended = {}
        for code, countries in self.data.items():
            extended[code] = {iso: {**r, 2026: r[max(r)]} for iso, r in countries.items()}
        extended["PA.NUS.FCRF"]["KOR"][2026] = 1350.125
        s, cards = build_narratives(self.config, extended, DEFAULT_PEERS, KO_NAMES)
        self.assertIn("2026년", s["KOR"]["text"])
        self.assertIn("1,350.13원", s["KOR"]["text"])
        self.assertEqual(s["JPN"]["comparison_year"], 2012)
        self.assertEqual(cards["countries"]["KOR"]["structure_shift"]["past_year"], 1995)

    def test_reversal_and_tie(self):
        jp = self.data["NY.GNP.MKTP.CD"]["JPN"]
        y = max(jp)
        p = self.data["SP.POP.TOTL"]["JPN"]
        with patch.dict(jp, {y: 60000 * p[y]}):
            text = self.build()[0]["JPN"]["text"]
            self.assertIn("증가했다", text)
            self.assertNotIn("감소했다", text)
        with patch.dict(jp, {y: 30000 * p[y]}):
            self.assertIn("적었다", self.build()[0]["JPN"]["text"])
        with patch.dict(jp, {y: 53000 * p[y], 2012: 53000 * p[2012]}):
            self.assertIn("같았다", self.build()[0]["JPN"]["text"])

    def test_threshold_and_no_double_rounding(self):
        totals = self.data["NY.GNP.MKTP.CD"]["KOR"]
        y = max(totals)
        p = self.data["SP.POP.TOTL"]["KOR"][y]
        with patch.dict(totals, {y: 49999.60 * p}):
            s = self.build()[0]["KOR"]
            self.assertIn("49,999.60달러", s["text"])
            self.assertIsNone(s["first_50k_year"])
        with patch.dict(totals, {y: 50000 * p}):
            self.assertEqual(self.build()[0]["KOR"]["first_50k_year"], y)
        with patch.dict(totals, {y: 40888.499 * p}):
            self.assertIn("40,888달러", self.build()[0]["KOR"]["text"])

    def test_invalid_values_and_missing_years_block_generation(self):
        for code, bad in [("SP.POP.TOTL", 0), ("NY.GDP.MKTP.CN", -1), ("NY.GNP.MKTP.CD", math.inf),
                          ("NY.GDP.MKTP.CD", math.nan), ("PA.NUS.FCRF", None)]:
            with patch.dict(self.data[code]["KOR"], {2025: bad}):
                with self.assertRaises(ValueError):
                    self.build()
        with patch.dict(self.data["SP.POP.TOTL"]["IRL"]):
            del self.data["SP.POP.TOTL"]["IRL"][2015]
            with self.assertRaises(ValueError):
                self.build()

    def test_processed_and_public_descriptions_are_current(self):
        for path in (PROCESSED, PUBLIC):
            output = read(path)["dna"]
            self.assertEqual(output["exhibition"], self.cards, str(path))
            for iso in DEFAULT_PEERS:
                self.assertEqual(output["countries"][iso]["narrative"], self.summaries[iso], (path, iso))
