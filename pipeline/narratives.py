"""Generate the comparison text and the seven exhibition cards from unrounded WDI records."""

from decimal import Decimal, ROUND_HALF_UP
from math import isfinite

GNI, GDP = "NY.GNP.MKTP.CD", "NY.GDP.MKTP.CD"
GNI_LOCAL, GDP_LOCAL = "NY.GNP.MKTP.CN", "NY.GDP.MKTP.CN"
POP, FX = "SP.POP.TOTL", "PA.NUS.FCRF"
STRUCTURE = {
    "NV.IND.MANF.ZS": "제조업 부가가치",
    "NV.SRV.TOTL.ZS": "서비스업 부가가치",
    "NE.EXP.GNFS.ZS": "상품·서비스 수출",
    "NE.GDI.TOTL.ZS": "총투자",
}
EXHIBIT = {"IRL", "SGP", "CHE", "DNK", "NLD", "JPN", "KOR"}


def _fmt(value, places=0):
    if not isfinite(value):
        raise ValueError("통계값이 유한하지 않습니다")
    rounded = Decimal(str(value)).quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)
    if rounded == 0:
        rounded = abs(rounded)
    return f"{rounded:,.{places}f}"


def _dollars(value):
    # Keep classifications and labels consistent on the display boundary.
    for line in (30_000, 40_000, 50_000):
        if value != line and abs(value - line) <= .5:
            if abs(value - line) < .005:
                return f"{line:,}달러 " + ("미만" if value < line else "초과")
            return _fmt(value, 2) + "달러"
    return _fmt(value) + "달러"


def _value(data, code, iso, year, *, positive=False):
    val = data.get(code, {}).get(iso, {}).get(year)
    if val is None or not isfinite(val) or (positive and val <= 0):
        raise ValueError(f"{iso} {year} {code} 관측값 누락 또는 오류")
    return val


def _pct(value):
    if 0 < abs(value) < .05:
        return "−0.05%와 0% 사이" if value < 0 else "0%와 0.05% 사이"
    return ("+" if value > 0 else "") + _fmt(value, 1) + "%"


def _country(iso, data, years, fixed):
    last = years[-1]
    def number(code):
        return _value(data, code, iso, last, positive=True)
    pc = {
        y: _value(data, GNI, iso, y, positive=True) / _value(data, POP, iso, y, positive=True)
        for y in years
    }
    gni, gdp = pc[last], number(GDP) / number(POP)
    net = (number(GNI_LOCAL) / number(GDP_LOCAL) - 1) * 100
    first30 = next((y for y in years if pc[y] >= 30_000), None)
    first50 = next((y for y in years if pc[y] >= 50_000), None)
    exit50 = next((y for y in years if first50 and y > first50 and pc[y] < 50_000), None)
    return50 = next((y for y in years if exit50 and y > exit50 and pc[y] >= 50_000), None)
    sentences = [
        f"{last}년 1인당 명목 GDP는 {_dollars(gdp)}, 1인당 명목 GNI는 {_dollars(gni)}였다.",
        f"GDP 대비 국외순수취본원소득은 {_pct(net)}였다.",
    ]
    result = {
        "year": last, "gni_pc_usd": gni, "gdp_pc_usd": gdp,
        "nfi_to_gdp_pct": net, "first_30k_year": first30, "first_50k_year": first50,
        "first_exit_year": exit50, "first_return_year": return50,
    }
    if first30:
        sentences.append(f"{first30}년에 처음으로 3만 달러 이상을 기록했다.")
    if first50:
        sentences.append(f"5만 달러에 처음 도달한 해는 {first50}년이다.")
        if exit50:
            sentences.append(f"{exit50}년에 처음으로 다시 5만 달러를 밑돌았다.")
            if return50:
                sentences.append(f"{return50}년에 처음으로 기준선을 회복했다.")
    else:
        sentences.append(f"{last}년까지 5만 달러에 도달하지 않았다.")
    if iso == "NLD" and first30 is not None and first50 is not None and first50 > first30:
        sentences.append(f"두 기준선에 처음 도달한 해의 차이는 {first50 - first30}년이다.")
    if iso == "KOR":
        fx = number(FX)
        result["official_fx"] = fx
        sentences.append(f"{last}년 연평균 공식 환율은 달러당 {_fmt(fx, 2)}원이었다.")
        if first30 and last > first30:
            sentences.append(f"3만 달러 첫 진입 이후 {last - first30}년이 지났다.")
    if iso == "JPN":
        # A fixed case study, even if another year later becomes the peak.
        base = fixed["japan_comparison"]
        change = (gni / pc[base] - 1) * 100
        result.update(comparison_year=base, comparison_gni_pc_usd=pc[base], gni_change_pct=change)
        if change == 0:
            direction = "같았다"
        else:
            amount = "0.05% 미만" if abs(change) < .05 else _fmt(abs(change), 1) + "%"
            direction = amount + (" 증가했다" if change > 0 else " 감소했다")
        sentences.append(f"{last}년 1인당 명목 GNI는 {base}년({_dollars(pc[base])})과 비교해 {direction}.")
        gap = gni - gdp
        if abs(gap) >= .5:
            trend = "많았다" if gap > 0 else "적었다"
            sentences.append(f"같은 해 1인당 명목 GDP보다 {_fmt(abs(gap))}달러 {trend}.")
    result["text"] = " ".join(sentences)
    return result


def _charts(data, iso, name, past, through):
    # Use an observed common period. Never label a previous observation as the latest GNI year.
    dates = set.intersection(*(set(data[code].get(iso, {})) for code in STRUCTURE))
    current = max((y for y in dates if past < y <= through), default=None)
    if current is None or past not in dates:
        raise ValueError(f"{iso} 산업 구조 비교 연도 자료가 없습니다")
    items, bars = [], []
    for code, label in STRUCTURE.items():
        before = _value(data, code, iso, past)
        after = _value(data, code, iso, current)
        items.append({"label": label, "past": before, "curr": after, "source_code": code})
        bars.append({"label": label, "value": after, "highlight": False, "source_code": code})
    chart = {"title": f"{name} 산업·수출·투자 규모 ({current}년)", "unit": "GDP 대비 %", "bars": bars}
    shift = {
        "title": f"산업·수출·투자 규모 변화 ({past}년 → {current}년)",
        "unit": "GDP 대비 %", "past_year": past, "curr_year": current, "items": items,
    }
    return chart, shift


def build_narratives(config, data, peers, names):
    """Return peer summaries and the existing, narrower, exhibition data model."""
    if set(config["countries"]) != EXHIBIT or not EXHIBIT.issubset(peers):
        raise ValueError("산업 사례 국가 집합 불일치")
    fixed = config["historical_years"]
    latest = max(max(data[GNI][iso]) for iso in peers)
    years = range(1970, latest + 1)
    summaries = {iso: _country(iso, data, years, fixed) for iso in peers}
    cards = {}
    for iso, copy in config["countries"].items():
        if copy["iso3"] != iso or copy["name_ko"] not in (names[iso], "대한민국" if iso == "KOR" else names[iso]):
            raise ValueError(f"{iso} 국가명 불일치")
        chart, shift = _charts(data, iso, names[iso], fixed["structure_start"], latest)
        cards[iso] = {
            **copy,
            "gni_vs_gdp_note": summaries[iso]["text"],
            "core_industries": [
                {**industry, "metric_label": "산업 사례"} for industry in copy["core_industries"]
            ],
            "sector_chart": chart,
            "structure_shift": shift,
        }
    return summaries, {
        "source": config["source"], "methodology_note": config["methodology_note"],
        "sources": {code: "https://data.worldbank.org/indicator/" + code
                    for code in [GNI, GDP, GNI_LOCAL, GDP_LOCAL, POP, FX, *STRUCTURE]},
        "countries": cards,
    }
