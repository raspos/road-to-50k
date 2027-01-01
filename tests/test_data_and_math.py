"""
Comprehensive automated verification suite for ROAD TO $50K data and calculations.
Checks:
1. Official raw data vs processed display numbers consistency.
2. $50,000 and milestone crossing years calculation accuracy.
3. Income bracket stay duration accuracy.
4. Logarithmic GNI per capita growth decomposition formula exactness (sum of factors == actual ΔGNI/capita).
5. Simulator conditional trajectory calculation accuracy.
6. No synthetic interpolation or fabricated missing values.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROC_FILE = ROOT / "data" / "processed" / "road_to_50k_data.json"
WEB_FILE = ROOT / "web" / "public" / "data" / "road_to_50k_data.json"


def load_data():
    return json.loads(PROC_FILE.read_text(encoding="utf-8"))


def test_raw_vs_processed_consistency():
    data = load_data()
    web_data = json.loads(WEB_FILE.read_text(encoding="utf-8"))
    assert data == web_data, "Processed JSON and Web JSON must match identically"

    raw_gni = json.loads((RAW_DIR / "wb_NY.GNP.MKTP.CD.json").read_text(encoding="utf-8"))
    raw_pop = json.loads((RAW_DIR / "wb_SP.POP.TOTL.json").read_text(encoding="utf-8"))

    def observed(blob):
        return {int(r["date"]): r["value"] for r in blob["records"]
                if r["countryiso3code"] == "KOR" and r["value"] is not None and r["value"] > 0}
    gni, pop = observed(raw_gni), observed(raw_pop)
    latest = max(gni.keys() & pop.keys())
    expected = round(gni[latest] / pop[latest], 2)
    hero = data["hero"]
    assert hero["latest_year"] == latest
    assert hero["gni_per_capita_usd"] == expected
    assert hero["remaining_usd"] == max(0, round(hero["target_usd"] - expected, 2))
    assert hero["achievement_rate_pct"] == round((expected / hero["target_usd"]) * 100.0, 2)


def test_milestone_years_and_durations():
    data = load_data()
    countries = data["race"]["countries"]

    for iso in data["default_peers"]:
        assert iso in countries, f"Default peer {iso} missing from race countries"
        c = countries[iso]
        series_map = {pt["year"]: pt["gni_pc"] for pt in c["series_1980_2025"]}
        reached = c["first_reached"]
        durations = c["durations"]

        # Verify threshold order
        prev_yr = 0
        for k, thresh in [("k10", 10000), ("k20", 20000), ("k30", 30000), ("k40", 40000), ("k50", 50000)]:
            yr = reached[k]
            if yr is not None and yr >= 1980:
                assert series_map[yr] >= thresh, f"{iso} at {yr} should be >= {thresh}"
                # Also verify no year in 1980..yr-1 reached thresh (unless reached before 1980)
                for earlier_y in range(1980, yr):
                    if earlier_y in series_map:
                        assert series_map[earlier_y] < thresh, f"{iso} reached {thresh} earlier at {earlier_y}"

        # Verify duration arithmetic
        for d_key, (k_from, k_to) in [
            ("10k_to_20k", ("k10", "k20")),
            ("20k_to_30k", ("k20", "k30")),
            ("30k_to_40k", ("k30", "k40")),
            ("40k_to_50k", ("k40", "k50")),
            ("30k_to_50k", ("k30", "k50")),
        ]:
            y_from = reached[k_from]
            y_to = reached[k_to]
            if y_from is not None and y_to is not None and y_to >= y_from:
                assert durations[d_key] == y_to - y_from
            else:
                assert durations[d_key] is None

        # Verify 30k aligned race starts at t=0 in first_reached["k30"]
        if reached["k30"] is not None:
            t0_points = [pt for pt in c["aligned_30k"] if pt["t"] == 0]
            assert len(t0_points) == 1
            assert t0_points[0]["year"] == reached["k30"]
            assert t0_points[0]["gni_pc"] >= 30000


def test_post_50k_drop_and_stay_durations():
    data = load_data()
    countries = data["race"]["countries"]

    jpn = countries["JPN"]
    series = jpn["series_1980_2025"]
    first = next((p["year"] for p in series if p["gni_pc"] >= 50000), None)
    assert jpn["first_reached"]["k50"] == first
    drop = next((p["year"] for p in series if first and p["year"] > first and p["gni_pc"] < 50000), None)
    if drop:
        assert jpn["post_50k_drop"]["first_drop_year"] == drop
        assert jpn["post_50k_drop"]["currently_above_50k"] == (series[-1]["gni_pc"] >= 50000)
    else:
        assert jpn["post_50k_drop"] is None
    kor = countries["KOR"]
    if kor["first_reached"]["k50"] is None:
        assert kor["stay_30k_to_50k"]["years_elapsed_since_30k"] == kor["latest_year"] - kor["first_reached"]["k30"]


def test_decomposition_levels_against_all_raw_inputs():
    """Check every observed level independently against WDI before comparing changes."""
    formula = load_data()["formula"]["countries"]
    records = {}
    for code in ("NY.GNP.MKTP.CD", "NY.GNP.MKTP.CN", "NY.GDP.MKTP.CN", "NY.GDP.MKTP.KN", "SP.POP.TOTL"):
        raw = json.loads((RAW_DIR / f"wb_{code}.json").read_text(encoding="utf-8"))
        records[code] = {(r["countryiso3code"], r["date"]): r["value"] for r in raw["records"]}
    for iso, country in formula.items():
        for year, row in country["series"].items():
            key = (iso, year)
            usd, gni, gdp, real, pop = (source[key] for source in records.values())
            expected = {
                "gni_pc_usd": usd / pop, "gdp_real_lcu": real,
                "deflator_idx": (gdp / real) * 100, "nfi_to_gdp_ratio": gni / gdp,
                "pop": pop, "fx_lcu_per_usd": gni / usd,
            }
            for field, value in expected.items():
                assert math.isclose(row[field], value, rel_tol=1e-14), (iso, year, field)


def decompose_gni_change(row0: dict, row1: dict) -> dict:
    """Exact logarithmic mean decomposition used in both backend verification and frontend."""
    y0 = row0["gni_pc_usd"]
    y1 = row1["gni_pc_usd"]
    total_diff = y1 - y0
    if abs(y1 - y0) < 1e-9:
        log_mean = y0
    else:
        log_mean = (y1 - y0) / (math.log(y1) - math.log(y0))

    d_ln_real_gdp = math.log(row1["gdp_real_lcu"] / row0["gdp_real_lcu"])
    d_ln_deflator = math.log(row1["deflator_idx"] / row0["deflator_idx"])
    d_ln_nfi = math.log(row1["nfi_to_gdp_ratio"] / row0["nfi_to_gdp_ratio"])
    d_ln_pop = -math.log(row1["pop"] / row0["pop"])
    d_ln_fx = -math.log(row1["fx_lcu_per_usd"] / row0["fx_lcu_per_usd"])

    c_real_gdp = log_mean * d_ln_real_gdp
    c_deflator = log_mean * d_ln_deflator
    c_nfi = log_mean * d_ln_nfi
    c_pop = log_mean * d_ln_pop
    c_fx = log_mean * d_ln_fx

    sum_contribs = c_real_gdp + c_deflator + c_nfi + c_pop + c_fx
    return {
        "total_diff": total_diff,
        "sum_contribs": sum_contribs,
        "error": abs(total_diff - sum_contribs),
        "factors": {
            "real_gdp": c_real_gdp,
            "deflator": c_deflator,
            "nfi": c_nfi,
            "pop": c_pop,
            "fx": c_fx,
        },
    }


def test_growth_decomposition_exactness():
    data = load_data()
    f_countries = data["formula"]["countries"]

    for iso in data["default_peers"]:
        assert iso in f_countries, f"{iso} must be available in growth formula decomposition"
        c = f_countries[iso]
        years = c["available_years"]
        series = c["series"]

        # Test full range and multiple sub-ranges (e.g., 1994->2005, 2005->2014, 2014->2025)
        test_pairs = [(years[0], years[-1])]
        if 2014 in years and 2025 in years:
            test_pairs.append((2014, 2025))
        if 2000 in years and 2025 in years:
            test_pairs.append((2000, 2025))

        for y0, y1 in test_pairs:
            res = decompose_gni_change(series[str(y0)], series[str(y1)])
            assert res["error"] < 0.05, (
                f"Decomposition mismatch for {iso} ({y0}->{y1}): "
                f"actual={res['total_diff']:.2f}, sum={res['sum_contribs']:.2f}"
            )


def simulate_trajectory(base_gni_pc: float, base_nfi_pct: float, base_year: int, max_year: int, params: dict):
    """
    Mirrors the exact frontend simulator equation:
    In year t (from base_year + 1 to max_year):
    GDP_pc_USD(t) = GDP_pc_USD(t-1) * (1 + g_real) * (1 + g_defl) / ((1 + g_pop) * (1 + g_fx))
    GNI_pc_USD(t) = GDP_pc_USD(t) * (1 + nfi_share)
    where GDP_pc_USD(base_year) = GNI_pc_USD(base_year) / (1 + base_nfi_share).
    """
    g_real = params["real_growth_pct"] / 100.0
    g_defl = params["deflator_pct"] / 100.0
    g_pop = params["pop_growth_pct"] / 100.0
    g_fx = params["fx_change_pct"] / 100.0
    nfi = params["nfi_share_pct"] / 100.0
    base_nfi = base_nfi_pct / 100.0

    base_gdp_pc = base_gni_pc / (1.0 + base_nfi)
    annual_gdp_pc_mult = ((1.0 + g_real) * (1.0 + g_defl)) / ((1.0 + g_pop) * (1.0 + g_fx))

    path = [{"year": base_year, "gni_pc_usd": round(base_gni_pc, 2)}]
    reached_year = None
    curr_gdp_pc = base_gdp_pc
    for yr in range(base_year + 1, max_year + 1):
        curr_gdp_pc = curr_gdp_pc * annual_gdp_pc_mult
        gni_pc = curr_gdp_pc * (1.0 + nfi)
        path.append({"year": yr, "gni_pc_usd": round(gni_pc, 2)})
        if reached_year is None and gni_pc >= 50000.0:
            reached_year = yr

    return {"reached_year": reached_year, "path": path}


def test_simulator_calculations():
    data = load_data()
    sim = data["simulator"]
    base_val = sim["base_values"]["gni_pc_usd"]
    base_nfi = sim["base_values"]["nfi_gdp_share_pct"]
    base_yr = sim["base_year"]
    max_yr = sim["max_horizon_year"]

    presets = {p["id"]: p["params"] for p in sim["presets"]}
    assert set(presets.keys()) == {"low", "baseline", "high"}

    res_low = simulate_trajectory(base_val, base_nfi, base_yr, max_yr, presets["low"])
    res_base = simulate_trajectory(base_val, base_nfi, base_yr, max_yr, presets["baseline"])
    res_high = simulate_trajectory(base_val, base_nfi, base_yr, max_yr, presets["high"])

    # High growth must reach $50k earlier than baseline, which must reach earlier than low growth
    assert res_high["reached_year"] is not None
    assert res_base["reached_year"] is not None
    assert res_high["reached_year"] < res_base["reached_year"]
    if res_low["reached_year"] is not None:
        assert res_base["reached_year"] < res_low["reached_year"]

    # Extreme stagnant/depreciation scenario must return reached_year = None (not forced)
    res_never = simulate_trajectory(
        base_val,
        base_nfi,
        base_yr,
        max_yr,
        {
            "real_growth_pct": 0.5,
            "deflator_pct": 1.0,
            "pop_growth_pct": 0.0,
            "fx_change_pct": 3.0,
            "nfi_share_pct": 1.0,
        },
    )
    assert res_never["reached_year"] is None


def test_semicon_export_engine_data():
    data = load_data()
    eng = data["dna"].get("semicon_export_engine")
    assert eng is not None, "semicon_export_engine must be populated in DNA section"
    months = json.loads((RAW_DIR / "kstat_bok_semicon_export.json").read_text(encoding="utf-8"))["monthly"]
    latest = max(months, key=lambda row: row["ym"])
    assert eng["latest_month"] == latest["ym"]
    assert eng["latest_month_summary"]["total_semicon_usd_b"] == round(latest["total_semicon"]["export_usd"] / 1e9, 2)
    assert eng["annual_exports"] == json.loads((RAW_DIR / "motir_annual_exports.json").read_text(encoding="utf-8"))
    for row in eng["annual_exports"]["rows"]:
        assert row["pct"] == round(100 * row["chip"] / row["total"], 1)
    for row in eng["annual_series"]:
        same_year = [m for m in months if int(m["ym"][:4]) == row["year"]]
        assert row["months"] == len(same_year)
        assert row["total_semicon_usd_b"] == round(sum(m["total_semicon"]["export_usd"] for m in same_year) / 1e9, 2)

    alloc = eng["bok_576_trillion_allocation"]
    assert alloc["total_krw_trillion"] == 576
    total_items = sum(item["krw_trillion"] for item in alloc["items"])
    assert total_items == 576, f"BOK 576 trillion items must sum to 576, got {total_items}"


def test_dna_exhibition_7_countries():
    data = load_data()
    exh = data["dna"].get("exhibition")
    assert exh is not None, "dna.exhibition must be populated"
    expected_isos = ["IRL", "SGP", "CHE", "DNK", "NLD", "JPN", "KOR"]
    for iso in expected_isos:
        assert iso in exh["countries"], f"{iso} must be present in dna.exhibition.countries"
        c = exh["countries"][iso]
        assert len(c["core_industries"]) == 3, f"{iso} must have exactly 3 core industries"
        assert all(i["name"] and i["companies"] for i in c["core_industries"])


def test_no_unsourced_country_numbers_in_download():
    public = json.loads(WEB_FILE.read_text(encoding="utf-8"))
    for data in (load_data(), public):
        assert "bok_ecos_comparison" not in data["hero"]
        for profile in data["dna"]["exhibition"]["countries"].values():
            assert set(profile) == {"iso3", "name_ko", "epithet_ko", "headline_ko", "photo", "core_industries"}
            for industry in profile["core_industries"]:
                assert set(industry) == {"name", "companies"}


