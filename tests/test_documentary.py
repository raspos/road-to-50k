"""Independent checks for the documentary's dated WDI extract and model arithmetic."""
import csv
from itertools import combinations
from statistics import median

from pipeline.documentary import EDITION, ROOT, build, products, read, summarize


def test_threshold_equality_missingness_and_time_direction():
    assert summarize({})["type"] == "missing"
    assert summarize({2000: 49_999.999})["type"] == "below"
    sample = summarize({1998: 28_000, 1999: 40_000, 2000: 50_000, 2001: 50_000,
                        2002: 40_000, 2003: 45_000, 2004: 60_000, 2005: 80_000})
    assert sample["type"] == "D"
    assert sample["years30to50"] == 1 and sample["plus5"] == 80_000
    assert sample["peakYear"] == 2005 and sample["drawdownPct"] == -20
    assert sample["returns"] == [2004] and sample["exits"] == [2002]
    assert sample["recoveryYears"] == [2]
    sample = summarize({2000: 50_000, 2002: 28_000, 2006: 51_000})
    assert sample["type"] == "gap" and sample["years30to50"] is None
    assert sample["exits"] == sample["returns"] == []
    assert sample["plus5"] is None and sample["drawdownPct"] is None
    assert summarize({2000: 50_000})["type"] == "short"
    assert summarize({year: 55_000 for year in range(2000, 2006)})["type"] == "B"
    assert summarize({year: 60_000 for year in range(2000, 2006)})["type"] == "A"


def test_web_snapshot_and_existing_race_match_every_country_year():
    edition = build()
    # The archival file displays cents. The analysis file must retain the source ratio.
    def values(code):
        records = read(ROOT / "data/raw" / f"wb_{code}.json")["records"]
        return {(r["countryiso3code"], int(r["date"])): r["value"]
                for r in records if r["value"] is not None}

    totals, population = values("NY.GNP.MKTP.CD"), values("SP.POP.TOTL")
    # Poll timestamps and API URLs can change even when every value is identical.
    # The release-only --check also compares source metadata.
    saved = read(EDITION / "paths.json")
    for key in ("gni", "population"):
        edition["meta"][key] = saved["meta"][key]
    for path, content in products(edition).items():
        assert path.read_bytes().replace(b"\r\n", b"\n") == content.replace(b"\r\n", b"\n"), path.name
    published = read(ROOT / "web/public/data/road_to_50k_data.json")
    assert read(ROOT / "data/processed/road_to_50k_data.json") == published
    countries = edition["countries"]
    previous = published["race"]["countries"]
    assert {iso for iso, c in countries.items() if c["series"]} == previous.keys()
    for iso, row in previous.items():
        c = countries[iso]
        exact = {y: totals[iso, y] / population[iso, y]
                 for y in range(edition["meta"]["startYear"], edition["meta"]["endYear"] + 1)
                 if (iso, y) in totals and population.get((iso, y), 0) > 0}
        assert c["series"] == [dict(year=y, value=round(v, 2)) for y, v in exact.items()], iso
        assert row["series_1980_2025"] == [dict(year=y, gni_pc=v) for y, v in exact.items() if y >= 1980], iso
        assert [dict(year=p["year"], gni_pc=round(p["gni_pc"], 2)) for p in row["series_1980_2025"]] == [
            dict(year=p["year"], gni_pc=p["value"]) for p in c["series"] if p["year"] >= 1980
        ]
        assert row["first_reached"] == {f"k{k}": c[f"first{k}"] for k in (10, 20, 30, 40, 50)}
        assert row["peak_gni_pc"] == max(exact.values())
        assert row["latest_gni_pc"] == exact[max(exact)]
        assert c["peak"] == round(row["peak_gni_pc"], 2)
        assert c["latest"] == round(row["latest_gni_pc"], 2)
        if not c["first50"]:
            continue
        if c["years30to50"] is not None:
            assert c["years30to50"] == row["durations"]["30k_to_50k"]
        sub = {year: v for year, v in exact.items() if year >= c["first50"]}
        below = [y for y, v in sub.items() if v < 50_000]
        assert below == (row["post_50k_drop"] or {}).get("drop_years", [])
        assert c["exits"] == [y for y in below if y - 1 in sub and y - 1 not in below]
        assert c["returns"] == [y for y in sub if y not in below and y - 1 in below]
        if len(sub) > 1 and c["type"] != "gap":
            worst = min([0.0] + [100 * (sub[t] / sub[s] - 1) for s, t in combinations(sub, 2)])
            assert abs(worst - c["drawdownPct"]) < 0.0001, iso
        for t in (5, 10, 15):
            future = sub.get(c["first50"] + t)
            assert c[f"plus{t}"] == (None if future is None else round(future, 2))
    with (EDITION / "paths.csv").open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))
        assert len(rows) == len(countries) and {r["세계은행 코드"] for r in rows} == countries.keys()


def test_edition_numbers_require_editorial_review_if_the_snapshot_changes():
    data = read(EDITION / "paths.json")
    countries, meta = data["countries"], data["meta"]
    assert meta["counts"] == {"A": 7, "B": 2, "C": 2, "D": 15, "short": 6, "missing": 8, "below": 177}
    assert [meta[k] for k in ("total", "observed", "entered", "exited", "reentered", "recovered")] == [
        217, 209, 32, 19, 18, 17,
    ]
    assert sum(len(c["series"]) for c in countries.values()) == 10_118
    cohort = [c for c in countries.values() if c["first50"]]
    durations = [c["years30to50"] for c in cohort if c["years30to50"] is not None]
    assert (len(durations), min(durations), median(durations), max(durations)) == (27, 3, 8, 32)
    for k, n, low, ever in [(5, 26, 7, 15), (10, 24, 6, 16), (15, 18, 1, 13)]:
        seen = [c for c in cohort if c[f"plus{k}"] is not None]
        assert len(seen) == n and sum(c[f"plus{k}"] < 50_000 for c in seen) == low
        assert sum(any(y <= c["first50"] + k for y in c["exits"]) for c in seen) == ever
    assert sum(len(c["exits"]) for c in cohort) == 26
    assert sum(len(c["returns"]) for c in cohort) == 24
    assert countries["KWT"]["recoveryYears"] == [2, None]
    assert countries["FIN"]["recoveryYears"] == [2, 2, 6]
    assert countries["CAN"]["returns"] == [2021]
    kor = countries["KOR"]
    assert [kor[f"first{k}"] for k in (10, 20, 30, 40, 50)] == [1994, 2005, 2014, None, None]
    for iso, value in {"KOR": 36957.67, "JPN": 38305.12, "USA": 89887.28,
                       "CAN": 55013.74, "FIN": 56730.92}.items():
        assert (countries[iso]["latestYear"], countries[iso]["latest"]) == (2025, value)
