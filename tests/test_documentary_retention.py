"""Independent checks of the common follow-up and common calendar comparisons."""
from math import isclose, sqrt
from statistics import median

from pipeline.documentary import EDITION, ROOT, read
from pipeline.documentary_retention import OUTPUT, build_retention, summarize
from pipeline.documentary_retention_structure import build_structure, OUTPUT as STRUCTURE


def test_gaps_cannot_establish_continuous_retention():
    row = {"first50": 2000, "series": [{"year": 2000}, {"year": 2002}]}
    assert summarize(row, 2, []) is None
    row["first50"] = None
    assert summarize(row, 2, []) is None


def test_three_equal_followup_cohorts_and_group_statistics():
    data = read(OUTPUT)
    assert data == build_retention()
    observations = read(EDITION / "paths.json")["countries"]
    for horizon, size, retained, at_end in [(5, 26, 11, 19), (10, 24, 8, 18), (15, 18, 5, 17)]:
        tab = data if horizon == 10 else data["extra"][str(horizon)]
        assert tab["meta"] == dict(years=horizon, total=size, kept=retained,
                                   exited=size-retained, aboveAtEnd=at_end)
        sample = tab["countries"]
        assert {k for k, c in observations.items() if c[f"plus{horizon}"] is not None} == sample.keys()
        for k, c in sample.items():
            observed = observations[k]
            assert c["start"] == observed["first50"]
            assert c["end"] == c["start"] + horizon
            assert c["final"] == observed[f"plus{horizon}"]
            exits = [y for y in observed["exits"] if y <= c["end"]]
            assert c["kept"] == (not exits)
            assert c["firstExit"] == (exits[0] if exits else None)
        for label, retained_group in (("kept", True), ("exited", False)):
            for block in ("groups", "withoutLeftCensored"):
                selected = [c for c in sample.values() if c["kept"] == retained_group
                            and (block == "groups" or not c["left50"])]
                summary = tab[block][label]
                assert len(selected) == summary["count"]
                for field in summary.keys() - {"count"}:
                    assert median(c[field] for c in selected) == summary[field]
    assert {k for k, c in data["countries"].items() if c["kept"]} == {
        "USA", "DNK", "SGP", "NOR", "LUX", "QAT", "BMU", "LIE",
    }
    assert data["countries"]["QAT"]["kept"] and data["extra"]["15"]["countries"]["QAT"]["firstExit"] == 2020
    assert data["countries"]["FIN"]["firstExit"] == 2009
    assert data["countries"]["FIN"]["worst"]["year"] == data["countries"]["DNK"]["worst"]["year"] == 2015
    assert data["extra"]["5"]["countries"]["USA"]["worst"]["changePct"] > 0


def test_cumulative_and_lowest_annual_change_against_published_lmdi_rows():
    data = read(OUTPUT)
    formula = read(ROOT / "web/public/data/road_to_50k_data.json")["formula"]["countries"]

    def check(a, b, change, income_key):
        def ratio(field):
            return b[field] / a[field]

        expected = {
            "fxPct": ratio("fx_lcu_per_usd"), "realPcPct": ratio("gdp_real_lcu") / ratio("pop"),
            "deflatorPct": ratio("deflator_idx"), "localPcPct": ratio("gni_lcu") / ratio("pop"),
            income_key: ratio("gni_pc_usd"),
        }
        for key, fraction in expected.items():
            assert isclose(change[key], (fraction-1)*100, abs_tol=1e-9)
        assert isclose(change["nfiDeltaPp"], (b["nfi_to_gdp_ratio"] - a["nfi_to_gdp_ratio"])*100, abs_tol=1e-9)

    for tab in [data, *data["extra"].values()]:
        for iso, c in tab["countries"].items():
            s = formula[iso]["series"]
            seq = [s[str(y)] for y in range(c["start"], c["end"] + 1)]
            check(seq[0], seq[-1], c, "incomePct")
            assert isclose(c["entryGapPct"], seq[0]["gni_pc_usd"] / 500 - 100, abs_tol=1e-9)
            a, b = min(zip(seq, seq[1:]), key=lambda p: p[1]["gni_pc_usd"] / p[0]["gni_pc_usd"])
            event = c["worst"]
            assert event["year"] == b["year"]
            check(a, b, event, "changePct")
            assert isclose(a["gni_pc_usd"] * (1-event["cushionPct"]/100), 50_000)
            assert (event["changePct"] + event["cushionPct"] >= 0) == (b["gni_pc_usd"] >= 50_000)


def test_common_period_values_and_metric_specific_denominators():
    pool = read(OUTPUT)
    panel = read(STRUCTURE)
    assert panel == build_structure(pool)
    countries = panel["countries"]
    assert countries.keys() == (pool["countries"].keys() | {"KOR"})
    assert panel["meta"]["start"] == 2013 and panel["meta"]["end"] == 2022
    assert len(panel["metrics"]) == 13
    for m in panel["metrics"]:
        k = m["key"]
        assert m["korea"] == countries["KOR"]["values"][k] and m["korea"] is not None
        samples = {"kept": [], "exited": []}
        for iso, item in countries.items():
            v = item["values"][k]
            a = item["annual"][k]
            assert len(a) == 10
            if None in a:
                assert v is None
                continue
            mean = sum(a) / 10
            expected = sqrt(sum((x - mean)**2 for x in a) / 10) if k == "fxVolatility" else mean
            assert isclose(v, expected, abs_tol=1e-9)
            if iso != "KOR":
                samples["kept" if pool["countries"][iso]["kept"] else "exited"].append(v)
        for label, values in samples.items():
            assert m[label+"N"] == len(values)
            assert m[label] == median(values)
    assert countries["USA"]["values"]["fxVolatility"] == 0
