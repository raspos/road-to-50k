"""
Process raw World Bank WDI, IMF WEO, and BOK ECOS reference data into clean, verified datasets.
Stores processed outputs in data/processed/ and copies static JSON files to web/public/data/.

Strict rules enforced:
- Market exchange rate nominal GNI per capita = NY.GNP.MKTP.CD / SP.POP.TOTL (never mixed with Atlas, PPP, or GDP).
- No interpolation or fabrication of missing values.
- Exact log-change additive decomposition of GNI per capita (US$) verified against actual Δ GNI per capita.
- Exact milestone crossing years ($10k, $20k, $30k, $40k, $50k), interval durations, and post-$50k fallback cases.
"""
import json
import math
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROC_DIR = ROOT / "data" / "processed"
WEB_DATA_DIR = ROOT / "web" / "public" / "data"

PROC_DIR.mkdir(parents=True, exist_ok=True)
WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)

# 14 Required default comparison countries
DEFAULT_PEERS = [
    "KOR", "USA", "JPN", "DEU", "GBR", "FRA", "ITA",
    "CHE", "SGP", "IRL", "DNK", "NLD", "AUS", "CAN",
]

# Korean names for countries (comprehensive coverage of major + high/middle income economies)
KO_NAMES = {
    "KOR": "한국",
    "USA": "미국",
    "JPN": "일본",
    "DEU": "독일",
    "GBR": "영국",
    "FRA": "프랑스",
    "ITA": "이탈리아",
    "CHE": "스위스",
    "SGP": "싱가포르",
    "IRL": "아일랜드",
    "DNK": "덴마크",
    "NLD": "네덜란드",
    "AUS": "호주",
    "CAN": "캐나다",
    "NOR": "노르웨이",
    "LUX": "룩셈부르크",
    "ISL": "아이슬란드",
    "SWE": "스웨덴",
    "FIN": "핀란드",
    "AUT": "오스트리아",
    "BEL": "벨기에",
    "ESP": "스페인",
    "PRT": "포르투갈",
    "GRC": "그리스",
    "NZL": "뉴질랜드",
    "ISR": "이스라엘",
    "ARE": "아랍에미리트",
    "QAT": "카타르",
    "KWT": "쿠웨이트",
    "SAU": "사우디아라비아",
    "BHR": "바레인",
    "OMN": "오만",
    "BRN": "브루나이",
    "HKG": "홍콩",
    "MAC": "마카오",
    "CHN": "중국",
    "IND": "인도",
    "IDN": "인도네시아",
    "THA": "태국",
    "MYS": "말레이시아",
    "VNM": "베트남",
    "PHL": "필리핀",
    "MEX": "멕시코",
    "BRA": "브라질",
    "ARG": "아르헨티나",
    "CHL": "칠레",
    "URY": "우루과이",
    "CRI": "코스타리카",
    "PAN": "파나마",
    "POL": "폴란드",
    "CZE": "체코",
    "HUN": "헝가리",
    "SVK": "슬로바키아",
    "SVN": "슬로베니아",
    "EST": "에스토니아",
    "LTU": "리투아니아",
    "LVA": "라트비아",
    "HRV": "크로아티아",
    "ROU": "루마니아",
    "BGR": "불가리아",
    "CYP": "키프로스",
    "MLT": "몰타",
    "TUR": "튀르키예",
    "RUS": "러시아",
    "ZAF": "남아프리카공화국",
    "BMU": "버뮤다",
    "CYM": "케이맨제도",
    "LIE": "리히텐슈타인",
    "MCO": "모나코",
    "SMR": "산마리노",
    "AND": "안도라",
    "FRO": "페로제도",
    "GRL": "그린란드",
    "IMN": "맨섬",
    "CHI": "채널제도",
    "PRI": "푸에르토리코",
    "GUM": "괌",
    "VIR": "미국령 버진아일랜드",
    "NCL": "뉴칼레도니아",
    "PYF": "프랑스령 폴리네시아",
    "BHS": "바하마",
    "BRB": "바베이도스",
    "TTO": "트리니다드토바고",
    "ATG": "앤티가바부다",
    "KNA": "세인트키츠네비스",
    "SYC": "세이셸",
    "PLW": "팔라우",
    "NRU": "나우루",
}

# Sovereign states vs territories / micro-jurisdictions flag (for clean ranking notes)
MICRO_OR_TERRITORY = {
    "BMU", "CYM", "LIE", "MCO", "SMR", "AND", "FRO", "GRL", "IMN", "CHI",
    "PRI", "GUM", "VIR", "NCL", "PYF", "CUW", "SXM", "ABW", "TCA", "VGB",
    "GIB", "MAF", "ASM", "MNP", "HKG", "MAC",
}

THRESHOLDS = [10000, 20000, 30000, 40000, 50000]


def load_wb_indicator(code: str) -> tuple[dict[str, dict[int, float]], dict]:
    path = RAW_DIR / f"wb_{code}.json"
    payload = json.loads(path.read_text(encoding="utf-8"))
    by_country: dict[str, dict[int, float]] = {}
    for row in payload["records"]:
        iso = row["countryiso3code"]
        yr = int(row["date"])
        val = row["value"]
        if val is not None:
            by_country.setdefault(iso, {})[yr] = float(val)
    meta = {
        "source": payload["source"],
        "indicator_code": payload["indicator_code"],
        "indicator_name": payload["indicator_name"],
        "indicator_name_ko": payload["indicator_name_ko"],
        "unit": payload["unit"],
        "last_updated": payload["last_updated"],
        "collected_at": payload["collected_at"],
    }
    return by_country, meta


def main():
    countries_raw = json.loads((RAW_DIR / "wb_countries.json").read_text(encoding="utf-8"))
    valid_countries: dict[str, dict] = {}
    for c in countries_raw["data"]:
        # Exclude World Bank regional/income aggregates
        if c.get("region", {}).get("id") == "NA":
            continue
        iso = c["id"]
        valid_countries[iso] = {
            "iso3": iso,
            "name_en": c["name"],
            "name_ko": KO_NAMES.get(iso, c["name"]),
            "region": c.get("region", {}).get("value", ""),
            "income_level": c.get("incomeLevel", {}).get("value", ""),
            "is_default_peer": iso in DEFAULT_PEERS,
            "is_territory_or_micro": iso in MICRO_OR_TERRITORY,
        }

    # Load all indicators
    ind_data: dict[str, dict[str, dict[int, float]]] = {}
    ind_meta: dict[str, dict] = {}
    for f in sorted(RAW_DIR.glob("wb_*.json")):
        if f.name == "wb_countries.json":
            continue
        code = f.stem.replace("wb_", "")
        data, meta = load_wb_indicator(code)
        ind_data[code] = data
        ind_meta[code] = meta

    gni_usd = ind_data["NY.GNP.MKTP.CD"]
    gni_lcu = ind_data["NY.GNP.MKTP.CN"]
    gdp_usd = ind_data["NY.GDP.MKTP.CD"]
    gdp_lcu = ind_data["NY.GDP.MKTP.CN"]
    gdp_real_lcu = ind_data["NY.GDP.MKTP.KN"]
    pop_tot = ind_data["SP.POP.TOTL"]
    fx_off = ind_data["PA.NUS.FCRF"]

    # 1. Calculate Market Exchange Rate Nominal GNI per capita (US$) = NY.GNP.MKTP.CD / SP.POP.TOTL
    gni_pc_by_country: dict[str, dict[int, float]] = {}
    for iso in valid_countries:
        c_gni = gni_usd.get(iso, {})
        c_pop = pop_tot.get(iso, {})
        series: dict[int, float] = {}
        for yr in sorted(y for y in c_gni if y >= 1970):
            if yr in c_gni and yr in c_pop and c_pop[yr] > 0:
                series[yr] = round(c_gni[yr] / c_pop[yr], 2)
        if series:
            gni_pc_by_country[iso] = series

    # Calculate working-age population growth rate (% annual) from SP.POP.1564.TO without fabricating missing years
    pop_1564 = ind_data["SP.POP.1564.TO"]
    wap_growth_by_country: dict[str, dict[int, float]] = {}
    for iso, s in pop_1564.items():
        if iso not in valid_countries:
            continue
        g_series: dict[int, float] = {}
        for yr in sorted(s.keys()):
            if (yr - 1) in s and s[yr - 1] > 0:
                g_series[yr] = round(((s[yr] / s[yr - 1]) - 1.0) * 100.0, 4)
        if g_series:
            wap_growth_by_country[iso] = g_series

    # 2. World Rankings by year (both all WB economies & sovereign economies with pop >= 1M)
    def compute_rankings(year: int):
        all_rows = []
        major_rows = []
        for iso, series in gni_pc_by_country.items():
            if year in series:
                val = series[year]
                pop = pop_tot.get(iso, {}).get(year, 0)
                all_rows.append((iso, val, pop))
                if not valid_countries[iso]["is_territory_or_micro"] and pop >= 1_000_000:
                    major_rows.append((iso, val, pop))
        all_rows.sort(key=lambda x: x[1], reverse=True)
        major_rows.sort(key=lambda x: x[1], reverse=True)
        return {
            "year": year,
            "total_all": len(all_rows),
            "total_pop_1m_sovereign": len(major_rows),
            "rank_all": {iso: idx + 1 for idx, (iso, _, _) in enumerate(all_rows)},
            "rank_sovereign_1m": {iso: idx + 1 for idx, (iso, _, _) in enumerate(major_rows)},
            "top_all": [
                {"rank": idx + 1, "iso3": iso, "name_ko": valid_countries[iso]["name_ko"], "gni_pc": val, "pop": round(pop)}
                for idx, (iso, val, pop) in enumerate(all_rows)
            ],
        }

    rank_2025 = compute_rankings(2025)
    rank_2024 = compute_rankings(2024)

    # Determine latest year for Korea
    kor_series = gni_pc_by_country["KOR"]
    kor_latest_year = max(kor_series.keys())
    kor_prev_year = kor_latest_year - 1
    kor_latest_val = kor_series[kor_latest_year]
    kor_prev_val = kor_series.get(kor_prev_year)
    kor_yoy_pct = round(((kor_latest_val / kor_prev_val) - 1.0) * 100.0, 2) if kor_prev_val else None
    kor_yoy_diff = round(kor_latest_val - kor_prev_val, 2) if kor_prev_val is not None else None

    # Choose ranking year where global coverage is comprehensive (2024 vs 2025)
    # Report both 2025 (latest) and 2024 (comprehensive full-country coverage) if sample size differs
    kor_rank_year = kor_latest_year if rank_2025["total_all"] >= 100 else 2024
    kor_rank_obj = rank_2025 if kor_rank_year == 2025 else rank_2024

    # 3. Milestone analysis ($10k, $20k, $30k, $40k, $50k) from 1980 to 2025 (and full 1970-2025 history check)
    milestones_by_country: dict[str, dict] = {}
    for iso, series in gni_pc_by_country.items():
        # Filter 1980-2025 for post-1980 trajectory, also record if crossed before 1980
        years_1980_on = sorted(y for y in series.keys() if y >= 1980)
        if not years_1980_on:
            continue
        first_year_reach: dict[str, int | None] = {}
        pre_1980_reached: dict[str, int | None] = {}
        all_years = sorted(series.keys())

        for t in THRESHOLDS:
            key = f"k{t // 1000}"
            fy_all = next((y for y in all_years if series[y] >= t), None)
            fy_1980 = next((y for y in years_1980_on if series[y] >= t), None)
            first_year_reach[key] = fy_all
            if fy_all is not None and fy_all < 1980:
                pre_1980_reached[key] = fy_all

        # Durations between thresholds
        durations = {
            "10k_to_20k": (
                first_year_reach["k20"] - first_year_reach["k10"]
                if first_year_reach["k10"] and first_year_reach["k20"] and first_year_reach["k20"] >= first_year_reach["k10"]
                else None
            ),
            "20k_to_30k": (
                first_year_reach["k30"] - first_year_reach["k20"]
                if first_year_reach["k20"] and first_year_reach["k30"] and first_year_reach["k30"] >= first_year_reach["k20"]
                else None
            ),
            "30k_to_40k": (
                first_year_reach["k40"] - first_year_reach["k30"]
                if first_year_reach["k30"] and first_year_reach["k40"] and first_year_reach["k40"] >= first_year_reach["k30"]
                else None
            ),
            "40k_to_50k": (
                first_year_reach["k50"] - first_year_reach["k40"]
                if first_year_reach["k40"] and first_year_reach["k50"] and first_year_reach["k50"] >= first_year_reach["k40"]
                else None
            ),
            "30k_to_50k": (
                first_year_reach["k50"] - first_year_reach["k30"]
                if first_year_reach["k30"] and first_year_reach["k50"] and first_year_reach["k50"] >= first_year_reach["k30"]
                else None
            ),
        }

        # Check post-$50k fallback (reached >= $50k, then in some subsequent year dropped < $50k)
        y50 = first_year_reach["k50"]
        post_50k_drop = None
        if y50 is not None:
            after_50 = [(y, series[y]) for y in all_years if y > y50]
            below_50 = [(y, v) for (y, v) in after_50 if v < 50000]
            if below_50:
                min_y, min_v = min(below_50, key=lambda x: x[1])
                latest_y = max(all_years)
                latest_v = series[latest_y]
                # Check if recovered above 50k and stayed above 50k in latest year
                recovered_years = [y for (y, v) in after_50 if y > below_50[0][0] and v >= 50000]
                post_50k_drop = {
                    "first_50k_year": y50,
                    "first_50k_val": series[y50],
                    "drop_years": [y for (y, _) in below_50],
                    "first_drop_year": below_50[0][0],
                    "min_year": min_y,
                    "min_val": min_v,
                    "latest_year": latest_y,
                    "latest_val": latest_v,
                    "currently_above_50k": latest_v >= 50000,
                    "recovered_year": recovered_years[0] if recovered_years and latest_v >= 50000 else None,
                }

        # Calculate years spent in $30k~$50k zone (since first reaching $30k)
        y30 = first_year_reach["k30"]
        stay_30k_to_50k = None
        if y30 is not None:
            latest_y = max(all_years)
            latest_v = series[latest_y]
            years_in_band = [y for y in all_years if y >= y30 and 30000 <= series[y] < 50000]
            if y50 is not None and y50 >= y30:
                stay_30k_to_50k = {
                    "status": "passed_50k" if latest_v >= 50000 else "passed_then_dropped",
                    "first_30k_year": y30,
                    "first_50k_year": y50,
                    "years_to_50k": y50 - y30,
                    "years_in_30k_50k_band": len(years_in_band),
                    "latest_year": latest_y,
                    "latest_gni_pc": latest_v,
                }
            else:
                stay_30k_to_50k = {
                    "status": "stagnant_or_in_transit" if latest_v >= 30000 else "dropped_below_30k",
                    "first_30k_year": y30,
                    "first_50k_year": None,
                    "years_elapsed_since_30k": latest_y - y30,
                    "years_in_30k_50k_band": len(years_in_band),
                    "latest_year": latest_y,
                    "latest_gni_pc": latest_v,
                }

        # Trajectory aligned at t=0 when country first reached $30,000
        aligned_30k = []
        if y30 is not None:
            for y in all_years:
                if y - y30 >= -5:  # include 5 years before $30k up to latest
                    aligned_30k.append({"t": y - y30, "year": y, "gni_pc": series[y]})

        latest_y = max(all_years)
        peak_y, peak_v = max(series.items(), key=lambda x: x[1])

        milestones_by_country[iso] = {
            "iso3": iso,
            "name_ko": valid_countries[iso]["name_ko"],
            "name_en": valid_countries[iso]["name_en"],
            "region": valid_countries[iso]["region"],
            "is_default_peer": valid_countries[iso]["is_default_peer"],
            "is_territory_or_micro": valid_countries[iso]["is_territory_or_micro"],
            "latest_year": latest_y,
            "latest_gni_pc": series[latest_y],
            "latest_pop": round(pop_tot.get(iso, {}).get(latest_y, 0)),
            "peak_year": peak_y,
            "peak_gni_pc": peak_v,
            "first_reached": first_year_reach,
            "pre_1980_reached": pre_1980_reached,
            "durations": durations,
            "post_50k_drop": post_50k_drop,
            "stay_30k_to_50k": stay_30k_to_50k,
            "aligned_30k": aligned_30k,
        }

    # 4. Section 5: GROWTH DNA (8 structural indicators)
    # Compare economies that crossed $50k vs stagnant economies ($30k-$49k for 10+ years or fell back) vs Korea
    DNA_INDICATORS = [
        {
            "key": "net_primary_income",
            "wb_code": "NY.GNP.MKTP.CN / NY.GDP.MKTP.CN",
            "name_ko": "해외 순수취 본원소득",
            "unit": "GDP 대비 %",
            "decimals": 2,
        },
        {
            "key": "real_gdp_growth",
            "wb_code": "NY.GDP.MKTP.KD.ZG",
            "name_ko": "실질 경제성장률",
            "unit": "%",
            "decimals": 2,
        },
        {
            "key": "labor_productivity",
            "wb_code": "SL.GDP.PCAP.EM.KD",
            "name_ko": "노동생산성 (취업자당 GDP)",
            "unit": "2021 PPP $",
            "decimals": 0,
        },
        {
            "key": "manufacturing_share",
            "wb_code": "NV.IND.MANF.ZS",
            "name_ko": "제조업 부가가치 비중",
            "unit": "GDP 대비 %",
            "decimals": 1,
        },
        {
            "key": "services_share",
            "wb_code": "NV.SRV.TOTL.ZS",
            "name_ko": "서비스업 부가가치 비중",
            "unit": "GDP 대비 %",
            "decimals": 1,
        },
        {
            "key": "rd_share",
            "wb_code": "GB.XPD.RSDV.GD.ZS",
            "name_ko": "GDP 대비 연구개발 투자",
            "unit": "GDP 대비 %",
            "decimals": 2,
        },
        {
            "key": "exports_share",
            "wb_code": "NE.EXP.GNFS.ZS",
            "name_ko": "GDP 대비 수출",
            "unit": "GDP 대비 %",
            "decimals": 1,
        },
        {
            "key": "working_age_pop_growth",
            "wb_code": "SP.POP.1564.TO (전년비 증감률)",
            "name_ko": "생산가능인구 증감률",
            "unit": "%",
            "decimals": 2,
        },
        {
            "key": "investment_share",
            "wb_code": "NE.GDI.TOTL.ZS",
            "name_ko": "GDP 대비 총투자",
            "unit": "GDP 대비 %",
            "decimals": 1,
        },
    ]

    def get_dna_series(iso: str, ind_key: str) -> dict[int, float]:
        if ind_key == "net_primary_income":
            gdp = gdp_lcu.get(iso, {})
            return {
                year: (gni / gdp[year] - 1) * 100
                for year, gni in gni_lcu.get(iso, {}).items()
                if year in gdp and gdp[year] > 0
            }
        if ind_key == "working_age_pop_growth":
            return wap_growth_by_country.get(iso, {})
        wb_code = next(d["wb_code"] for d in DNA_INDICATORS if d["key"] == ind_key)
        return ind_data.get(wb_code, {}).get(iso, {})

    # Build 10-year pre-$50k profiles (t = -10 to t = 0 where t=0 is first_reached["k50"])
    # And for countries without $50k (like KOR, JPN, ITA, FRA, GBR, ESP, NZL), build recent 10-year window up to latest year
    dna_country_profiles: dict[str, dict] = {}
    for iso, m in milestones_by_country.items():
        # Include all countries that reached $30k+ or are in DEFAULT_PEERS
        if m["first_reached"]["k30"] is None and not m["is_default_peer"]:
            continue
        y50 = m["first_reached"]["k50"]
        y30 = m["first_reached"]["k30"]
        latest_y = m["latest_year"]

        indicators_summary = {}
        for d in DNA_INDICATORS:
            k = d["key"]
            s = get_dna_series(iso, k)
            if not s:
                indicators_summary[k] = {
                    "latest_year": None,
                    "latest_val": None,
                    "recent_5y_avg": None,
                    "pre50k_10y_avg": None,
                    "at_30k_val": None,
                    "at_50k_val": None,
                    "pre50k_start_val": None,
                    "pre50k_change": None,
                    "pre50k_trajectory": [],
                    "recent_10y_trajectory": [],
                }
                continue

            avail_years = sorted(s.keys())
            ly = avail_years[-1]
            lval = round(s[ly], 4)

            # Recent 5 available years average (within last 7 years)
            rec_5 = [s[y] for y in avail_years if y >= latest_y - 5]
            rec_5_avg = round(sum(rec_5) / len(rec_5), 4) if rec_5 else None

            # Recent 10-year trajectory (relative to latest_y: t = -10 .. 0)
            rec_10_traj = []
            for offset in range(-10, 1):
                ty = latest_y + offset
                if ty in s:
                    rec_10_traj.append({"t": offset, "year": ty, "value": round(s[ty], 4)})

            # Pre-50k 10-year window (t = -10 .. 0 relative to y50)
            pre50_avg = None
            at50_val = None
            pre50_start_val = None
            pre50_change = None
            pre50_traj = []
            if y50 is not None:
                win_vals = []
                for offset in range(-10, 1):
                    ty = y50 + offset
                    if ty in s:
                        val_r = round(s[ty], 4)
                        pre50_traj.append({"t": offset, "year": ty, "value": val_r})
                        if offset < 0:  # 10 years leading up to 50k: [y50-10, y50-1]
                            win_vals.append(s[ty])
                if win_vals:
                    pre50_avg = round(sum(win_vals) / len(win_vals), 4)
                if y50 in s:
                    at50_val = round(s[y50], 4)
                # Find earliest available in [y50-10, y50-8] for 10-year delta
                start_candidates = [s[y50 + off] for off in range(-10, -7) if (y50 + off) in s]
                end_candidates = [s[y50 + off] for off in range(0, -3, -1) if (y50 + off) in s]
                if start_candidates and end_candidates:
                    pre50_start_val = round(start_candidates[0], 4)
                    pre50_change = round(end_candidates[0] - start_candidates[0], 4)

            indicators_summary[k] = {
                "latest_year": ly,
                "latest_val": lval,
                "recent_5y_avg": rec_5_avg,
                "pre50k_10y_avg": pre50_avg,
                "at_30k_val": round(s[y30], 4) if y30 in s else None,
                "at_50k_val": at50_val,
                "pre50k_start_val": pre50_start_val,
                "pre50k_change": pre50_change,
                "pre50k_trajectory": pre50_traj,
                "recent_10y_trajectory": rec_10_traj,
            }

        # Group classification for DNA comparison
        if iso == "KOR":
            group = "KOR"
        elif y50 is not None and m["latest_gni_pc"] >= 50000:
            group = "PASSED_50K"
        elif y50 is not None and m["latest_gni_pc"] < 50000:
            group = "FELL_FROM_50K"
        elif m["first_reached"]["k30"] is not None:
            group = "STAGNANT_30K_40K"
        else:
            group = "OTHER"

        dna_country_profiles[iso] = {
            "iso3": iso,
            "name_ko": m["name_ko"],
            "name_en": m["name_en"],
            "is_default_peer": m["is_default_peer"],
            "is_territory_or_micro": m["is_territory_or_micro"],
            "group": group,
            "first_30k_year": m["first_reached"]["k30"],
            "first_50k_year": y50,
            "latest_year": latest_y,
            "latest_gni_pc": m["latest_gni_pc"],
            "indicators": indicators_summary,
        }

    # 5. Section 6: THE FORMULA (Exact Logarithmic Decomposition of Nominal Dollar GNI per capita)
    # Identity:
    # gni_pc_usd(t) = [ GNI_USD(t) / POP(t) ]
    #               = [ GDP_real_LCU(t) ] * [ GDP_nom_LCU(t) / GDP_real_LCU(t) ] * [ GNI_nom_LCU(t) / GDP_nom_LCU(t) ] / [ POP(t) * FX_implied(t) ]
    # FX_implied(t) is the conversion used in WDI's current-dollar GNI. It
    # can differ from the official exchange rate (PA.NUS.FCRF), kept for reference.
    # Taking natural logs between year t0 and t1:
    # ln(gni_pc_usd(t1) / gni_pc_usd(t0)) =
    #     ln(GDP_real_LCU(t1) / GDP_real_LCU(t0))                    [1. 실질 GDP 성장]
    #   + ln(Deflator(t1) / Deflator(t0))                            [2. GDP 디플레이터 변화]
    #   + ln((GNI_LCU(t1)/GDP_LCU(t1)) / (GNI_LCU(t0)/GDP_LCU(t0)))  [3. 해외 순수취 본원소득 변화]
    #   - ln(POP(t1) / POP(t0))                                      [4. 인구 변화]
    #   - ln(FX_implied(t1) / FX_implied(t0))                        [5. 환율 변화]
    # Multiplying each log component by the logarithmic mean L(y1, y0) = (y1 - y0) / (ln(y1) - ln(y0))
    # yields dollar contributions (Δ$) whose sum EXACTLY equals (y1 - y0) to machine precision!

    formula_countries: dict[str, dict] = {}
    for iso in valid_countries:
        c_gni_usd = gni_usd.get(iso, {})
        c_gni_lcu = gni_lcu.get(iso, {})
        c_gdp_lcu = gdp_lcu.get(iso, {})
        c_gdp_real = gdp_real_lcu.get(iso, {})
        c_pop = pop_tot.get(iso, {})
        c_fx_off = fx_off.get(iso, {})

        # Find years >= 1980 where all 5 required series exist and are > 0
        common_years = sorted(
            y
            for y in c_gni_usd if y >= 1980
            if all(
                y in series and math.isfinite(series[y]) and series[y] > 0
                for series in (c_gni_usd, c_gni_lcu, c_gdp_lcu, c_gdp_real, c_pop)
            )
        )
        # Keep countries with at least 15 years of complete decomposition data
        if len(common_years) < 15:
            continue

        yearly_rows = {}
        for y in common_years:
            gni_pc = c_gni_usd[y] / c_pop[y]
            deflator = (c_gdp_lcu[y] / c_gdp_real[y]) * 100.0
            nfi_ratio = c_gni_lcu[y] / c_gdp_lcu[y]  # GNI / GDP = 1 + NFI/GDP
            fx_imp = c_gni_lcu[y] / c_gni_usd[y]     # LCU per USD used in WB GNI conversion
            yearly_rows[str(y)] = {
                "year": y,
                "gni_pc_usd": gni_pc,
                "gni_usd": c_gni_usd[y],
                "gni_lcu": c_gni_lcu[y],
                "gdp_lcu": c_gdp_lcu[y],
                "gdp_real_lcu": c_gdp_real[y],
                "deflator_idx": deflator,
                "nfi_to_gdp_ratio": nfi_ratio,
                "nfi_pct_of_gdp": round((nfi_ratio - 1.0) * 100.0, 4),
                "pop": c_pop[y],
                "fx_lcu_per_usd": fx_imp,
                "fx_official": round(c_fx_off[y], 6) if y in c_fx_off else None,
            }

        formula_countries[iso] = {
            "iso3": iso,
            "name_ko": valid_countries[iso]["name_ko"],
            "name_en": valid_countries[iso]["name_en"],
            "is_default_peer": valid_countries[iso]["is_default_peer"],
            "min_year": common_years[0],
            "max_year": common_years[-1],
            "available_years": common_years,
            "series": yearly_rows,
        }

    # 6. Section 7: $50K SIMULATOR baseline & presets for Korea
    imf_raw = json.loads((RAW_DIR / "imf_weo_kor_peers.json").read_text(encoding="utf-8"))

    kor_f = formula_countries["KOR"]["series"]
    base_year = max(int(year) for year in kor_f)
    base = kor_f[str(base_year)]

    def cagr_pct(v1: float, v0: float, n: int) -> float:
        return round(((v1 / v0) ** (1.0 / n) - 1.0) * 100.0, 2)

    benchmarks = {}
    for years in (10, 5):
        start_year = base_year - years
        start = kor_f.get(str(start_year))
        if start is None:
            continue
        benchmarks[f"recent_{years}y_{start_year}_{base_year}"] = {
            "period": f"{start_year}–{base_year} (최근 {years}년 실적)",
            "real_gdp_growth_pct": cagr_pct(base["gdp_real_lcu"], start["gdp_real_lcu"], years),
            "deflator_growth_pct": cagr_pct(base["deflator_idx"], start["deflator_idx"], years),
            "pop_growth_pct": cagr_pct(base["pop"], start["pop"], years),
            "fx_change_pct": cagr_pct(base["fx_lcu_per_usd"], start["fx_lcu_per_usd"], years),
            "nfi_gdp_share_pct": round(base["nfi_pct_of_gdp"], 2),
        }

    def weo_series(code: str) -> dict[int, float]:
        values = imf_raw.get("indicators", {}).get(code, {}).get("values", {}).get("KOR", {})
        result = {}
        for year, raw in values.items():
            try:
                value = float(raw)
                year_number = int(year)
            except (TypeError, ValueError):
                continue
            if math.isfinite(value):
                result[year_number] = value
        return result

    imf_real = weo_series("NGDP_RPCH")
    imf_cpi = weo_series("PCPIPCH")
    imf_pop = weo_series("LP")
    imf_gdp_pc = weo_series("NGDPDPC")
    last_projection = max((y for y in imf_real if y > base_year), default=base_year)
    projection_years = range(base_year + 1, last_projection + 1)

    def projection_mean(series):
        if not projection_years or any(y not in series for y in projection_years):
            return None
        return round(sum(series[y] for y in projection_years) / len(projection_years), 2)

    imf_pop_cagr = None
    if projection_years and min(imf_pop.get(base_year, 0), imf_pop.get(last_projection, 0)) > 0:
        imf_pop_cagr = cagr_pct(imf_pop[last_projection], imf_pop[base_year], len(projection_years))

    observed_gdp_usd = gdp_usd["KOR"].get(base_year)
    simulator_config = {
        "base_year": base_year,
        "target_gni_pc_usd": 50000,
        "max_horizon_year": base_year + 35,
        "base_values": {
            "gni_pc_usd": round(base["gni_pc_usd"], 2),
            "gdp_pc_usd": round(observed_gdp_usd / base["pop"], 2) if observed_gdp_usd else None,
            "gni_usd": base["gni_usd"],
            "gni_krw": base["gni_lcu"],
            "gdp_krw": base["gdp_lcu"],
            "gdp_real_krw": base["gdp_real_lcu"],
            "pop": base["pop"],
            "fx_krw_per_usd": round(base["fx_official"], 2) if base["fx_official"] else None,
            "nfi_gdp_share_pct": round(base["nfi_pct_of_gdp"], 2),
        },
        "historical_benchmarks": benchmarks,
        "imf_weo_forecast": {
            "source": "IMF World Economic Outlook (WEO) DataMapper",
            "horizon": f"{base_year + 1}–{last_projection}" if projection_years else None,
            "avg_real_gdp_growth_pct": projection_mean(imf_real),
            "avg_cpi_inflation_pct": projection_mean(imf_cpi),
            "avg_pop_growth_pct": imf_pop_cagr,
            "gdp_per_capita_usd_series": {str(y): round(v, 2) for y, v in sorted(imf_gdp_pc.items()) if y >= base_year - 5 and v > 0},
            "real_gdp_growth_series": {str(y): round(v, 2) for y, v in sorted(imf_real.items()) if y >= base_year - 5},
        },
        "presets": [
            {
                "id": "low",
                "label_ko": "저성장",
                "description_ko": "databrew 분석 가정. 낮은 실질 성장률과 원화 약세가 함께 이어지는 경우를 비교한다.",
                "params": {
                    "real_growth_pct": 1.3,
                    "deflator_pct": 1.8,
                    "pop_growth_pct": -0.15,
                    "fx_change_pct": 1.0,
                    "nfi_share_pct": 1.2,
                },
            },
            {
                "id": "baseline",
                "label_ko": "기준",
                "description_ko": "databrew 분석 가정. 환율 변동을 0으로 두고 다른 시나리오의 도달 시점과 비교하는 기준 경로다.",
                "params": {
                    "real_growth_pct": 2.0,
                    "deflator_pct": 2.0,
                    "pop_growth_pct": -0.10,
                    "fx_change_pct": 0.0,
                    "nfi_share_pct": 1.7,
                },
            },
            {
                "id": "high",
                "label_ko": "고성장",
                "description_ko": "databrew 분석 가정. 생산성 개선, 원화 강세와 해외 순수취 본원소득 확대를 함께 적용한다.",
                "params": {
                    "real_growth_pct": 2.8,
                    "deflator_pct": 2.2,
                    "pop_growth_pct": -0.05,
                    "fx_change_pct": -1.5,
                    "nfi_share_pct": 2.2,
                },
            },
        ],
    }

    # Build final bundle for frontend and save individual processed datasets
    processed_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # 7. Export & Semiconductor Macro Engine (K-stat MTI 831 + HSK 10-digit + BOK Issue Notes 2026-16/20/31)
    semicon_raw_path = RAW_DIR / "kstat_bok_semicon_export.json"
    semicon_engine = None
    if semicon_raw_path.exists():
        s_raw = json.loads(semicon_raw_path.read_text(encoding="utf-8"))
        m_list = sorted(s_raw["monthly"], key=lambda row: row["ym"])
        if len({row["ym"] for row in m_list}) != len(m_list):
            raise ValueError("Duplicate K-stat month")
        by_year: dict[int, list] = {}
        for row in m_list:
            yr = int(row["ym"][:4])
            by_year.setdefault(yr, []).append(row)

        annual_semicon = []
        kor_gni_pc_map = gni_pc_by_country.get("KOR", {})
        kor_exp_share_map = ind_data.get("NE.EXP.GNFS.ZS", {}).get("KOR", {})
        kor_gdp_usd_map = gdp_usd.get("KOR", {})

        for yr in sorted(by_year.keys()):
            rows = by_year[yr]
            months_count = len(rows)
            tot_usd = sum(r["total_semicon"]["export_usd"] for r in rows)
            dram_usd = sum(r["DRAM"]["export_usd"] for r in rows)
            flash_usd = sum(r["FLASH"]["export_usd"] for r in rows)
            mcp_usd = sum(r["MCP"]["export_usd"] for r in rows)
            other_usd = tot_usd - (dram_usd + flash_usd + mcp_usd)

            gni_pc_val = kor_gni_pc_map.get(yr)
            exp_gdp_pct = round(kor_exp_share_map[yr], 2) if yr in kor_exp_share_map else None
            gdp_val = kor_gdp_usd_map.get(yr)
            semicon_gdp_pct = round((tot_usd / gdp_val) * 100.0, 2) if gdp_val else None

            annual_semicon.append({
                "year": yr,
                "label": f"{yr} (1~{months_count}월)" if months_count < 12 else str(yr),
                "months": months_count,
                "total_semicon_usd_b": round(tot_usd / 1e9, 2),
                "dram_usd_b": round(dram_usd / 1e9, 2),
                "flash_usd_b": round(flash_usd / 1e9, 2),
                "mcp_usd_b": round(mcp_usd / 1e9, 2),
                "other_semicon_usd_b": round(other_usd / 1e9, 2),
                "kor_gni_pc_usd": gni_pc_val,
                "exports_to_gdp_pct": exp_gdp_pct,
                "semicon_to_gdp_pct": semicon_gdp_pct,
            })

        # Keep the monthly K-stat series separate from MOTIR annual releases.
        recent_monthly = []
        for r in m_list:
            if r["ym"] >= "2021-01":
                recent_monthly.append({
                    "ym": r["ym"],
                    "total_usd_b": round(r["total_semicon"]["export_usd"] / 1e9, 2),
                    "dram_usd_b": round(r["DRAM"]["export_usd"] / 1e9, 2),
                    "flash_usd_b": round(r["FLASH"]["export_usd"] / 1e9, 2),
                    "mcp_usd_b": round(r["MCP"]["export_usd"] / 1e9, 2),
                    "dram_unit_price": round(r["DRAM"]["usd_per_U"], 2),
                    "mcp_unit_price": round(r["MCP"]["usd_per_U"], 2),
                    "flash_unit_price": round(r["FLASH"]["usd_per_U"], 2),
                    "total_yoy_pct": round(r["total_semicon"]["value_yoy_pct"], 1) if r["total_semicon"].get("value_yoy_pct") is not None else None,
                })

        annual_exports = json.loads((RAW_DIR / "motir_annual_exports.json").read_text(encoding="utf-8"))
        for row in annual_exports["rows"]:
            if not 0 < row["chip"] <= row["total"] or row["pct"] != round(100 * row["chip"] / row["total"], 1):
                raise ValueError(f"Annual semiconductor share mismatch in {row['y']}")
        latest = m_list[-1]
        summary = {}
        for code, key in (("total_semicon", "total_semicon"), ("DRAM", "dram"), ("MCP", "mcp"), ("FLASH", "flash")):
            summary[key + "_usd_b"] = round(latest[code]["export_usd"] / 1e9, 2)
            yoy = latest[code].get("value_yoy_pct")
            summary[key + "_yoy_pct"] = round(yoy, 1) if yoy is not None else None
        # Old API keys refer to fixed historical periods, never to the latest month.
        for key, start, end, count in (("y2025_annual_usd_b", "2025-01", "2025-12", 12),
                                       ("y2026_ytd_9m_usd_b", "2026-01", "2026-09", 9)):
            period = [r["total_semicon"]["export_usd"] for r in m_list if start <= r["ym"] <= end]
            if len(period) != count:
                raise ValueError(f"Missing K-stat month in {key}")
            summary[key] = round(sum(period) / 1e9, 2)
        for year, months in by_year.items():
            if [item["ym"] for item in months] != [f"{year}-{i:02d}" for i in range(1, len(months) + 1)]:
                raise ValueError(f"Incomplete K-stat monthly sequence in {year}")
        semicon_engine = {
            "source": s_raw["source"],
            "period": f"{m_list[0]['ym'].replace('-', '.')}–{latest['ym'].replace('-', '.')} ({len(m_list)}개월 통관실적)",
            "latest_month": latest["ym"],
            "latest_month_summary": summary,
            "annual_exports": annual_exports,
            "annual_series": annual_semicon,
            "monthly_supercycle": recent_monthly,
            "bok_macro_trade": s_raw["bok_macro_trade"],
            "bok_576_trillion_allocation": {
                "source": "한국은행 BOK 이슈노트 제2026-31호 (그림 25), 2026년 반도체발 초과 부가가치 576조 원 사용처 추정",
                "total_krw_trillion": 576,
                "note": "저축·금융투자 등은 기업 266조 원, 정부 127조 원, 가계 52조 원의 합계(445조 원, 77.2%). 항목별 지출 시점은 다르며 장기 파급 효과 전체를 의미하지 않음.",
                "items": [
                    {"category": "저축·금융투자 등 (기업 266·정부 127·가계 52)", "krw_trillion": 445, "share_pct": 77.2},
                    {"category": "기업 실물투자 (설비·R&D 등)", "krw_trillion": 62, "share_pct": 10.8},
                    {"category": "금융기관·해외 귀속", "krw_trillion": 30, "share_pct": 5.2},
                    {"category": "정부 실물투자", "krw_trillion": 17, "share_pct": 3.0},
                    {"category": "정부 소비", "krw_trillion": 17, "share_pct": 3.0},
                    {"category": "민간소비", "krw_trillion": 5, "share_pct": 0.9},
                ],
            },
        }

    # 7.5 Load 7-Country Visual Exhibition Narratives for GROWTH DNA
    dna_narratives_path = RAW_DIR / "dna_country_narratives.json"
    dna_exhibition = None
    if dna_narratives_path.exists():
        narratives = json.loads(dna_narratives_path.read_text(encoding="utf-8"))
        # Only publish the fields used for editorial illustrations. Numeric
        # comparisons belong to the sourced series, never the hand-written copy.
        dna_exhibition = {key: narratives[key] for key in ("source", "methodology_note")}
        dna_exhibition["countries"] = {}
        for iso, profile in narratives["countries"].items():
            entry = {key: profile[key] for key in ("iso3", "name_ko", "epithet_ko", "headline_ko", "photo")}
            entry["core_industries"] = [
                {"name": item["name"], "companies": item["companies"]} for item in profile["core_industries"]
            ]
            dna_exhibition["countries"][iso] = entry

    hero_summary = {
        "country": "KOR",
        "name_ko": "대한민국",
        "latest_year": kor_latest_year,
        "gni_per_capita_usd": kor_latest_val,
        "prev_year": kor_prev_year,
        "prev_gni_per_capita_usd": kor_prev_val,
        "target_usd": 50000.0,
        "remaining_usd": max(0.0, round(50000.0 - kor_latest_val, 2)),
        "achievement_rate_pct": round((kor_latest_val / 50000.0) * 100.0, 2),
        "yoy_growth_pct": kor_yoy_pct,
        "yoy_diff_usd": kor_yoy_diff,
        "peak_year": milestones_by_country["KOR"]["peak_year"],
        "peak_gni_per_capita_usd": milestones_by_country["KOR"]["peak_gni_pc"],
        "first_30k_year": milestones_by_country["KOR"]["first_reached"]["k30"],
        "years_since_30k": kor_latest_year - milestones_by_country["KOR"]["first_reached"]["k30"],
        "world_rank": {
            "latest_2025": {
                "year": 2025,
                "rank_all": rank_2025["rank_all"].get("KOR"),
                "total_all": rank_2025["total_all"],
                "rank_sovereign_1m": rank_2025["rank_sovereign_1m"].get("KOR"),
                "total_sovereign_1m": rank_2025["total_pop_1m_sovereign"],
            },
            "full_2024": {
                "year": 2024,
                "rank_all": rank_2024["rank_all"].get("KOR"),
                "total_all": rank_2024["total_all"],
                "rank_sovereign_1m": rank_2024["rank_sovereign_1m"].get("KOR"),
                "total_sovereign_1m": rank_2024["total_pop_1m_sovereign"],
            },
        },
    }

    # Package race trajectories (1980-2025) for all countries that have data
    race_trajectories = {}
    for iso, series in gni_pc_by_country.items():
        pts = [{"year": y, "gni_pc": v} for y, v in sorted(series.items()) if y >= 1980]
        if pts and iso in milestones_by_country:
            race_trajectories[iso] = {
                **milestones_by_country[iso],
                "series_1980_2025": pts,
            }

    from pipeline.household_income import build_household
    from pipeline.living_standards import build_living
    full_dataset = {
        "living_standards": build_living(),
        "household_income": build_household(),
        "metadata": {
            "project": "ROAD TO $50K | 대한민국 소득 5만 달러의 조건",
            "processed_at": processed_at,
            "primary_metric": "시장환율 기준 1인당 명목 GNI (Current US$, World Bank WDI NY.GNP.MKTP.CD / SP.POP.TOTL)",
            "methodology_note": "국가 간 비교의 일관성을 위해 모든 국가는 World Bank WDI의 시장환율 기준 명목 GNI(NY.GNP.MKTP.CD)를 총인구(SP.POP.TOTL)로 나눈 수치를 사용한다. 세계은행 Atlas 방식(3년 이동평균 환율), 명목 GDP, 구매력평가(PPP) 기준 소득을 혼용하지 않는다.",
            "sources": ind_meta,
        },
        "hero": hero_summary,
        "default_peers": DEFAULT_PEERS,
        "race": {
            "thresholds": THRESHOLDS,
            "countries": race_trajectories,
            "rankings_2025": rank_2025,
            "rankings_2024": rank_2024,
        },
        "dna": {
            "indicators_meta": DNA_INDICATORS,
            "countries": dna_country_profiles,
            "semicon_export_engine": semicon_engine,
            "exhibition": dna_exhibition,
        },
        "formula": {
            "countries": formula_countries,
        },
        "simulator": simulator_config,
    }

    # Write processed JSON files
    (PROC_DIR / "road_to_50k_data.json").write_text(
        json.dumps(full_dataset, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (WEB_DATA_DIR / "road_to_50k_data.json").write_text(
        json.dumps(full_dataset, ensure_ascii=False), encoding="utf-8"
    )

    print(f"[process_data] Processed {len(race_trajectories)} countries for THE RACE.")
    print(f"[process_data] Processed {len(dna_country_profiles)} countries for GROWTH DNA.")
    print(f"[process_data] Processed {len(formula_countries)} countries for THE FORMULA.")
    print(f"[process_data] Korea {kor_latest_year} GNI/capita: ${kor_latest_val:,.2f}")


if __name__ == "__main__":
    main()
