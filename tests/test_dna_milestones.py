"""Rebuild each displayed structural observation independently from the archived WDI records."""
import json
from functools import lru_cache
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


@lru_cache(maxsize=None)
def _raw(code):
    records = json.loads((ROOT / "data" / "raw" / f"wb_{code}.json").read_text(encoding="utf-8"))["records"]
    series = {}
    for r in records:
        if r["value"] is not None:
            series.setdefault(r["countryiso3code"], {})[int(r["date"])] = r["value"]
    return series


def test_structures_match_wdi_in_exact_milestone_and_latest_years():
    data = json.loads((ROOT / "data/processed/road_to_50k_data.json").read_text(encoding="utf-8"))
    for iso in data["dna"]["exhibition"]["countries"]:
        country = data["dna"]["countries"][iso]
        race = data["race"]["countries"][iso]
        for meta in data["dna"]["indicators_meta"]:
            key = meta["key"]
            if key == "net_primary_income":
                gni, gdp = _raw("NY.GNP.MKTP.CN").get(iso, {}), _raw("NY.GDP.MKTP.CN").get(iso, {})
                expected = {y: (gni[y] / gdp[y] - 1) * 100 for y in gni.keys() & gdp.keys() if gdp[y] > 0}
            elif key == "working_age_pop_growth":
                pop = _raw("SP.POP.1564.TO").get(iso, {})
                expected = {y: (pop[y] / pop[y-1] - 1) * 100 for y in pop if pop.get(y-1, 0) > 0}
            else:
                expected = _raw(meta["wb_code"]).get(iso, {})
            actual = country["indicators"][key]
            latest = max(expected, default=None)
            assert actual["latest_year"] == latest, (iso, key)
            for field, year in [("at_30k_val", race["first_reached"]["k30"]),
                                ("at_50k_val", race["first_reached"]["k50"]), ("latest_val", latest)]:
                raw_value = expected.get(year)
                assert actual[field] == raw_value, (iso, key, field, year, "source precision")
                if raw_value is not None:
                    assert round(actual[field], 4) == round(raw_value, 4), (iso, key, field, year, "display")
            # A value rounded before computing a trajectory would break both time windows.
            for field in ("recent_10y_trajectory", "pre50k_trajectory"):
                for point in actual[field]:
                    assert point["value"] == expected[point["year"]], (iso, key, field, point["year"])
