"""Compare consecutive observations after first recorded US$50,000 GNI per person.

Run 'python -m pipeline.documentary_retention' to build, or append '--check'.
No API access, interpolation or use of forecast rows.
"""
import argparse
import json
import math
from statistics import median

from pipeline.documentary import EDITION, TARGET, build, indicator, read

OUTPUT = EDITION / "retention.json"
INPUTS = ["NY.GNP.MKTP.CD", "NY.GNP.MKTP.CN", "NY.GDP.MKTP.CN", "NY.GDP.MKTP.KN", "SP.POP.TOTL"]
MEASURES = ["entryGapPct", "realPcPct", "deflatorPct", "fxPct", "nfiDeltaPp", "incomePct", "localPcPct"]


def factors(tables, iso, year):
    """All terms use unrounded WDI inputs, including the conversion implicit in dollar GNI."""
    usd, gni, gdp, real, pop = (table[iso, year] for table in tables)
    if not all(v > 0 and math.isfinite(v) for v in (usd, gni, gdp, real, pop)):
        raise ValueError(f"Non-positive or incomplete factor inputs for {iso} {year}")
    return {
        "income": usd / pop, "localPc": gni / pop, "realPc": real / pop, "deflator": gdp / real,
        "fx": gni / usd, "nfi": gni / gdp - 1,
    }


def changes(before, after):
    values = {k + "Pct": 100 * (after[k] / before[k] - 1)
              for k in ("realPc", "deflator", "fx", "income", "localPc")}
    values["nfiDeltaPp"] = 100 * (after["nfi"] - before["nfi"])
    # A level change in the NFI/GDP share enters through the ratio of (1 + share).
    implied = ((1 + values["realPcPct"] / 100) * (1 + values["deflatorPct"] / 100)
               * (1 + after["nfi"]) / (1 + before["nfi"]) / (1 + values["fxPct"] / 100))
    if not math.isclose(implied, 1 + values["incomePct"] / 100, rel_tol=1e-12):
        raise ArithmeticError("Per-capita GNI identity failed")
    return values


def summarize(row, horizon, tables):
    start = row["first50"]
    if start is None:
        return None
    years = range(start, start + horizon + 1)
    if not set(years).issubset(point["year"] for point in row["series"]):
        return None
    levels = {y: factors(tables, row["iso3"], y) for y in years}
    first, last = levels[start], levels[start + horizon]
    exit_year = next((y for y in years[1:] if levels[y]["income"] < TARGET), None)
    worst = min(years[1:], key=lambda y: levels[y]["income"] / levels[y-1]["income"])
    a, b = levels[worst-1], levels[worst]
    event = changes(a, b)
    return {
        "iso3": row["iso3"], "name": row["name"], "kept": exit_year is None,
        "start": start, "end": start + horizon, "entry": round(first["income"], 2),
        "final": round(last["income"], 2), "aboveAtEnd": last["income"] >= TARGET,
        "entryGapPct": 100 * (first["income"] / TARGET - 1), **changes(first, last),
        "firstExit": exit_year, "left50": row["left50"],
        "worst": {"year": worst, "before": round(a["income"], 2), "after": round(b["income"], 2),
                  "changePct": event.pop("incomePct"), "cushionPct": 100 * (1 - TARGET / a["income"]), **event},
    }


def groups(rows):
    summary = {}
    for label, kept in (("kept", True), ("exited", False)):
        members = [r for r in rows if r["kept"] == kept]
        summary[label] = {
            "count": len(members),
            **{k: median(r[k] for r in members) if members else None for k in MEASURES},
        }
    return summary


def cohort(countries, horizon, tables):
    included = {}
    for iso, row in countries.items():
        result = summarize(row, horizon, tables)
        if result is not None:
            included[iso] = result
    members = list(included.values())
    summary = groups(members)
    return {
        "meta": {"years": horizon, "total": len(members), "kept": summary["kept"]["count"],
                 "exited": summary["exited"]["count"], "aboveAtEnd": sum(m["aboveAtEnd"] for m in members)},
        "groups": summary, "countries": included,
        "withoutLeftCensored": groups([m for m in members if not m["left50"]]),
    }


def build_retention():
    original = build()["countries"]
    if original != read(EDITION / "paths.json")["countries"]:
        raise ValueError("The source vintage differs from paths.json. Review both editions together.")
    tables = [indicator(code)[0] for code in INPUTS]
    data = cohort(original, 10, tables)
    data["extra"] = {str(n): cohort(original, n, tables) for n in (5, 15)}
    return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build_retention()
    if args.check:
        if data != read(OUTPUT):
            raise SystemExit("Recheck the published retention comparison against the WDI archive.")
    else:
        OUTPUT.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf8")
    for period in (data["extra"]["5"], data, data["extra"]["15"]):
        print(period["meta"])
        print(period["groups"])
