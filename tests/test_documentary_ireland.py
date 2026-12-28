"""Independent checks of Ireland's threshold history, units and release figures."""
from math import isclose
from statistics import mean

from pipeline.documentary import EDITION, RAW, read
from pipeline.documentary_ireland import OUTPUT, build_ireland, streak


def test_inclusive_streak_stops_at_an_unobserved_year():
    incomes = {1999: 51000, 2001: 50000, 2002: 53000, 2003: 49999.999}
    assert streak(incomes, 2002) == {"streakStart": 2001, "streakYears": 2}
    assert streak(incomes, 2003) == {"streakStart": None, "streakYears": 0}
    assert streak(incomes, 2004) == {"streakStart": None, "streakYears": 0}


def test_archive_thresholds_and_recovery():
    edition = read(OUTPUT)
    assert build_ireland() == edition
    meta = edition["meta"]
    assert (meta["first50"], meta["entry"], meta["type"]) == (2007, 53080.12, "D")
    assert (meta["exits"], meta["returns"], meta["recoveryYears"]) == ([2009], [2016], [7])
    assert (meta["streakStart"], meta["streakYears"], meta["latestYear"]) == (2016, 10, 2025)
    assert (meta["drawdownFrom"], meta["drawdownTo"], meta["drawdownPct"]) == (2008, 2012, -24.7665)
    assert meta["latest"] == 88743.17
    assert [p["year"] for p in edition["series"] if p["year"] >= 2007 and p["gni"] < 50000] == list(range(2009, 2016))
    assert [p["year"] for p in edition["series"]] == list(range(1970, 2026))
    assert not read(EDITION / "retention.json")["countries"]["IRL"]["kept"]


def test_independent_inputs_and_structural_comparison():
    def extract(code):
        rows = read(RAW / f"wb_{code}.json")["records"]
        return {int(row["date"]): row["value"] for row in rows if row["countryiso3code"] == "IRL"}

    pop, gdp, gni, fx = map(extract, ["SP.POP.TOTL", "NY.GDP.MKTP.CD", "NY.GNP.MKTP.CD", "PA.NUS.FCRF"])
    rows = read(OUTPUT)["series"]
    for row in rows:
        y = row["year"]
        assert row["gdp"] == round(gdp[y] / pop[y], 2)
        assert row["gni"] == round(gni[y] / pop[y], 2)
        assert isclose(row["nfi"], 100 * (gni[y] / gdp[y] - 1), abs_tol=1e-8)
        # The official exchange rate is in Irish pounds before 1999, unlike
        # national account values which have been restated in euros.
        if y >= 1999:
            assert isclose(row["fx"], fx[y], rel_tol=1e-9)
        else:
            assert isclose(row["fx"] * 0.787564, fx[y], rel_tol=1e-4)
        assert row["localGni"] == round(gni[y] * row["fx"] / pop[y], 2)
        assert (row["manufacturing"] is None) == (y < 1995)
        assert (row["services"] is None) == (y < 1995)
    structure = read(EDITION / "structure.json")["countries"]["IRL"]["values"]
    for key in ("manufacturing", "services", "exports", "growth", "nfi"):
        assert isclose(mean(r[key] for r in rows if 2013 <= r["year"] <= 2022), structure[key])


def test_changes_are_multiplicative_and_cso_adjustments_reconcile():
    data = read(OUTPUT)
    rows = {r["year"]: r for r in data["series"]}
    for c in data["comparisons"]:
        a, b = rows[c["from"]], rows[c["to"]]
        implied = ((1 + c["realPcPct"] / 100) * (1 + c["deflatorPct"] / 100)
                   * (100 + b["nfi"]) / (100 + a["nfi"]) * a["fx"] / b["fx"])
        assert isclose(implied, 1 + c["incomePct"] / 100)
        assert isclose(implied, b["gni"] / a["gni"], abs_tol=5e-7)
    f = data["facts"]
    assert f["gdp"] - 173001 + 1187 - 615 == f["gni"]
    assert f["gni"] - f["redomiciled"] - f["ipDepreciation"] - f["aircraftDepreciation"] == f["gniStar"]
    assert round(100 * f["gniStar"] / f["gdp"], 1) == f["gniStarShare"]
    assert round(100 * (f["pharma"] / f["pharmaPrior"] - 1), 1) == f["pharmaGrowth"]
    assert round(100 * 308441 / 517299) == round(100 * 312600 / 517299) == f["computerShare"]
    assert f["incomeYear"] == 2024 and f["year"] == 2025
    assert round(100 * (f["realHouseholdMedian"] / 50406 - 1), 1) == f["realHouseholdGrowth"]
