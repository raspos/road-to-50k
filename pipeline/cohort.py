"""Rebuild the peer audit from frozen WDI observations, including the Japan waterfall."""
import json
import math
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data/raw"
EDITION = ROOT / "web/public/edition"
YEARS = range(1970, 2026)
LIMIT = 50_000


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def indicator(code):
    return {(r["countryiso3code"], int(r["date"])): r["value"]
            for r in load(RAW / f"wb_{code}.json")["records"] if r["value"] is not None}


def audit_japan(gni, pop):
    # Independently derive the five inputs from the raw series, then check the live UI code.
    real = indicator("NY.GDP.MKTP.KN")
    nominal = indicator("NY.GDP.MKTP.CN")
    national = indicator("NY.GNP.MKTP.CN")
    start, end = ("JPN", 2011), ("JPN", 2025)

    def factors(k):
        return (real[k], nominal[k] / real[k], national[k] / nominal[k],
                1 / pop[k], gni[k] / national[k])

    v0, v1 = (gni[k] / pop[k] for k in (start, end))
    mean = (v1 - v0) / math.log(v1 / v0)
    changes = [mean * math.log(b / a) for a, b in zip(factors(start), factors(end))]
    js = """
      import {readFileSync} from 'node:fs'
      import {decomposeGniChange} from './web/src/math.ts'
      const japan=JSON.parse(readFileSync('web/public/data/road_to_50k_data.json','utf8')).formula.countries.JPN
      console.log(JSON.stringify(decomposeGniChange(japan.series[2011],japan.series[2025])))
    """
    result = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-"], input=js.encode(), cwd=ROOT))
    assert len(result["factors"]) == len(changes)
    for calculated, displayed in zip(changes, result["factors"]):
        assert abs(calculated - displayed["usd_change"]) < 1e-7
    assert abs(sum(changes) - (v1 - v0)) < 1e-7
    assert abs(result["start_gni_pc"] - v0) < 1e-7 and abs(result["end_gni_pc"] - v1) < 1e-7
    return {
        "startYear": start[1], "endYear": end[1], "start": v0, "end": v1,
        "fxStart": national[start] / gni[start], "fxEnd": national[end] / gni[end],
        "contributions": {row["key"]: row["usd_change"] for row in result["factors"]},
        "difference": result["actual_diff_usd"], "residual": result["residual_usd"],
    }


def build():
    data = load(ROOT / "data/processed/road_to_50k_data.json")
    db = load(EDITION / "paths.json")
    peers = [iso for iso in data["default_peers"] if iso != "KOR"]
    members = {r["id"] for r in load(RAW / "wb_countries.json")["data"] if r["region"]["id"] != "NA"}
    assert members == set(db["countries"])
    gni, pop = indicator("NY.GNP.MKTP.CD"), indicator("SP.POP.TOTL")
    rows, series_count = {}, 0
    for iso in sorted(members):
        values = {y: gni[iso, y] / pop[iso, y] for y in YEARS
                  if (iso, y) in gni and pop.get((iso, y), 0) > 0}
        series_count += bool(values)
        country = db["countries"][iso]
        first = next((y for y in values if values[y] >= LIMIT), None)
        assert first == country["first50"], iso
        if iso in peers:
            assert len(values) == len(YEARS)
            assert {y: round(v, 2) for y, v in values.items()} == {
                r["year"]: r["value"] for r in country["series"]}, iso
        if first is None:
            continue
        after = [y for y in values if y > first]
        exit_year = next((y for y in after if values[y] < LIMIT), None)
        recovery = next((y for y in after if exit_year and y > exit_year and values[y] >= LIMIT), None)
        assert exit_year == next(iter(country["exits"]), None), iso
        assert recovery == next(iter(country["returns"]), None), iso
        low = min(after, key=values.get) if after else None
        last = max(values)
        since = last + 1
        while values.get(since - 1, 0) >= LIMIT:
            since -= 1
        rows[iso] = {
            "name": country["name"], "first50": first, "entry": round(values[first], 2),
            "firstExit": exit_year, "lowYear": low, "low": round(values[low], 2) if low else None,
            "reentry": recovery, "latestYear": last, "latest": round(values[last], 2),
            "consecutiveYears": last + 1 - since,
        }
    entered = sorted((iso for iso in peers if iso in rows), key=lambda iso: rows[iso]["first50"])
    exited = [iso for iso in entered if rows[iso]["firstExit"]]
    all_exits = sum(row["firstExit"] is not None for row in rows.values())
    assert (len(peers), len(entered), len(exited)) == (13, 11, 7)
    assert (series_count, len(rows), all_exits) == (209, 32, 19)
    return {
        "startYear": YEARS[0], "endYear": YEARS[-1], "thresholdUSD": LIMIT,
        "source": {k: db["meta"][k] for k in ("gni", "population")},
        "peers": peers, "entered": entered, "exited": exited,
        "below": [iso for iso in peers if iso not in rows],
        "countries": {iso: rows[iso] for iso in entered},
        "world": {"observed": series_count, "entered": len(rows), "exited": all_exits},
        "japan": audit_japan(gni, pop),
    }


if __name__ == "__main__":
    result = build()
    (EDITION / "cohort.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("Entered:", result["entered"], "Exited:", result["exited"])
    print("Japan, residual USD:", result["japan"]["residual"])
