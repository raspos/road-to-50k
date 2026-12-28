"""Frozen documentary edition. Read WDI records without changing the monthly feed.

Run 'python -m pipeline.documentary' or append '--check' for a read-only check.
"""
import argparse
import csv
import io
import json
import math
from collections import Counter
from pathlib import Path

from pipeline.process_data import KO_NAMES

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data/raw"
EDITION = ROOT / "web/public/edition"
FIRST, LAST = 1970, 2025
TARGET = 50_000
LABELS = {
    "A": "지속 성장형", "B": "정체·등락형", "C": "재이탈형", "D": "재진입형",
    "short": "관측 짧음", "gap": "관측 공백", "below": "관측 중 미도달", "missing": "미관측",
}

# World Bank economies include non-sovereign territories. Use their WB codes.
NAMES = {
    **KO_NAMES,
    "ABW": "아루바", "AFG": "아프가니스탄", "AGO": "앙골라", "ALB": "알바니아",
    "ARM": "아르메니아", "ASM": "미국령 사모아", "AZE": "아제르바이잔",
    "BDI": "부룬디", "BEN": "베냉", "BFA": "부르키나파소", "BGD": "방글라데시",
    "BIH": "보스니아 헤르체고비나", "BLR": "벨라루스", "BLZ": "벨리즈", "BOL": "볼리비아",
    "BTN": "부탄", "BWA": "보츠와나", "CAF": "중앙아프리카공화국", "CIV": "코트디부아르",
    "CMR": "카메룬", "COD": "콩고민주공화국", "COG": "콩고공화국", "COL": "콜롬비아",
    "COM": "코모로", "CPV": "카보베르데", "CUB": "쿠바", "CUW": "퀴라소", "DJI": "지부티",
    "DMA": "도미니카연방", "DOM": "도미니카공화국", "DZA": "알제리", "ECU": "에콰도르",
    "EGY": "이집트", "ERI": "에리트레아", "ETH": "에티오피아", "FJI": "피지",
    "FSM": "미크로네시아연방", "GAB": "가봉", "GEO": "조지아", "GHA": "가나",
    "GIB": "지브롤터", "GIN": "기니", "GMB": "감비아", "GNB": "기니비사우",
    "GNQ": "적도기니", "GRD": "그레나다", "GTM": "과테말라", "GUY": "가이아나",
    "HND": "온두라스", "HTI": "아이티", "IRN": "이란", "IRQ": "이라크", "JAM": "자메이카",
    "JOR": "요르단", "KAZ": "카자흐스탄", "KEN": "케냐", "KGZ": "키르기스스탄",
    "KHM": "캄보디아", "KIR": "키리바시", "LAO": "라오스", "LBN": "레바논",
    "LBR": "라이베리아", "LBY": "리비아", "LCA": "세인트루시아", "LKA": "스리랑카",
    "LSO": "레소토", "MAF": "생마르탱", "MAR": "모로코", "MDA": "몰도바",
    "MDG": "마다가스카르", "MDV": "몰디브", "MHL": "마셜제도", "MKD": "북마케도니아",
    "MLI": "말리", "MMR": "미얀마", "MNE": "몬테네그로", "MNG": "몽골",
    "MNP": "북마리아나제도", "MOZ": "모잠비크", "MRT": "모리타니", "MUS": "모리셔스",
    "MWI": "말라위", "NAM": "나미비아", "NER": "니제르", "NGA": "나이지리아",
    "NIC": "니카라과", "NPL": "네팔", "PAK": "파키스탄", "PER": "페루",
    "PNG": "파푸아뉴기니", "PRK": "북한", "PRY": "파라과이", "PSE": "서안지구·가자지구",
    "RWA": "르완다", "SDN": "수단", "SEN": "세네갈", "SLB": "솔로몬제도",
    "SLE": "시에라리온", "SLV": "엘살바도르", "SOM": "소말리아", "SRB": "세르비아",
    "SSD": "남수단", "STP": "상투메 프린시페", "SUR": "수리남", "SWZ": "에스와티니",
    "SXM": "신트마르턴", "SYR": "시리아", "TCA": "터크스 케이커스제도", "TCD": "차드",
    "TGO": "토고", "TJK": "타지키스탄", "TKM": "투르크메니스탄", "TLS": "동티모르",
    "TON": "통가", "TUN": "튀니지", "TUV": "투발루", "TZA": "탄자니아",
    "UGA": "우간다", "UKR": "우크라이나", "UZB": "우즈베키스탄", "VCT": "세인트빈센트 그레나딘",
    "VEN": "베네수엘라", "VGB": "영국령 버진아일랜드", "VUT": "바누아투", "WSM": "사모아",
    "XKX": "코소보", "YEM": "예멘", "ZMB": "잠비아", "ZWE": "짐바브웨",
}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def indicator(code):
    raw = read(RAW / f"wb_{code}.json")
    if raw["indicator_code"] != code or len(raw["records"]) != raw["non_null_rows"]:
        raise ValueError(f"Check WDI metadata for {code}")
    values = {}
    for row in raw["records"]:
        key = row["countryiso3code"], int(row["date"])
        if key in values or not math.isfinite(row["value"]):
            raise ValueError(f"Duplicate or invalid observation for {code} {key}")
        values[key] = row["value"]
    return values, {key: raw[key] for key in ("url", "collected_at", "last_updated")}


def summarize(series):
    """Calculate on unrounded observations. Only adjacent years establish a transition."""
    years = sorted(series)
    last = years[-1] if years else None
    peak = max(years, key=series.get, default=None)
    first = {f"first{k}": next((y for y in years if series[y] >= 1000 * k), None)
             for k in (10, 20, 30, 40, 50)}
    y30, start = first["first30"], first["first50"]
    after = [y for y in years if start is not None and y >= start]
    gap = any(y - 1 not in series for y in after[1:])
    exits = [y for y in after[1:] if y - 1 in series and series[y - 1] >= TARGET > series[y]]
    returns = [y for y in after[1:] if y - 1 in series and series[y - 1] < TARGET <= series[y]]
    if not years:
        group = "missing"
    elif start is None:
        group = "below"
    elif gap:
        group = "gap"
    elif last - start < 5:
        group = "short"
    elif series[last] < TARGET:
        group = "C"
    elif len(exits) >= 3:
        group = "B"
    elif exits:
        group = "D"
    else:
        group = "A" if series[last] >= 60_000 else "B"

    # Compute largest decline from any earlier running peak, not a future peak.
    running, high, low = start, None, None
    decline = 0.0 if len(after) > 1 and not gap else None
    if decline is not None:
        for year in after[1:]:
            change = 100 * (series[year] / series[running] - 1)
            if change < decline:
                high, low, decline = running, year, change
            if series[year] > series[running]:
                running = year
    duration = None
    if start is not None and all(y in series for y in range(y30 - 1, start + 1)):
        duration = start - y30

    def usd(y):
        return round(series[y], 2) if y in series else None

    return {
        **first, "type": group,
        "left30": y30 is not None and y30 - 1 not in series,
        "left50": start is not None and start - 1 not in series,
        "years30to50": duration, "entry": usd(start), "latestYear": last, "latest": usd(last),
        "peakYear": peak, "peak": usd(peak), "drawdownFrom": high, "drawdownTo": low,
        "drawdownPct": None if decline is None else round(decline, 4),
        "exits": exits, "returns": returns,
        "recoveryYears": [next((r - e for r in returns if r > e), None) for e in exits] if not gap else [],
        **{f"plus{k}": usd(start + k) if start is not None else None for k in (5, 10, 15)},
        "series": [{"year": year, "value": usd(year)} for year in years],
    }


def build():
    gni, source = indicator("NY.GNP.MKTP.CD")
    pop, pop_source = indicator("SP.POP.TOTL")
    countries = {}
    for item in read(RAW / "wb_countries.json")["data"]:
        if item["region"]["id"] == "NA":
            continue
        code = item["id"]
        pairs = [(code, year) for year in range(FIRST, LAST + 1)]
        series = {k[1]: gni[k] / pop[k] for k in pairs if k in gni and k in pop and pop[k] > 0}
        countries[code] = {"iso3": code, "name": NAMES[code], "nameEn": item["name"], **summarize(series)}
    rows = list(countries.values())
    meta = {
        "startYear": FIRST, "endYear": LAST, "target": TARGET, "labels": LABELS,
        "metric": "World Bank WDI NY.GNP.MKTP.CD / SP.POP.TOTL (current US$ per person)",
        "gni": source, "population": pop_source,
        "total": len(rows), "observed": sum(bool(c["series"]) for c in rows),
        "entered": sum(c["first50"] is not None for c in rows),
        "exited": sum(bool(c["exits"]) for c in rows),
        "reentered": sum(bool(c["returns"]) for c in rows),
        "recovered": sum(bool(c["returns"]) and c["returns"][-1] > c["exits"][-1]
                         for c in rows if c["type"] != "gap"),
        "counts": dict(Counter(c["type"] for c in rows)),
    }
    return {"meta": meta, "countries": countries}


def csv_text(rows):
    out = io.StringIO(newline="")
    writer = csv.writer(out)
    writer.writerow(["세계은행 코드", "경제권", "영문명", "유형", "유형명", "관측 시작", "관측 연수",
                     "첫 1만", "첫 2만", "첫 3만", "첫 4만", "첫 5만", "첫 3만 직전 미관측", "첫 5만 직전 미관측",
                     "3→5만 경과 연수", "첫 5만 관측액(USD)", "+5년(USD)", "+10년(USD)", "+15년(USD)",
                     "마지막 관측 연도", "마지막 관측액(USD)", "전체 최고 연도", "전체 최고액(USD)",
                     "진입 후 최대 낙폭 시작", "낙폭 끝", "최대 낙폭(%)", "이탈 횟수", "이탈 연도",
                     "재진입 횟수", "재진입 연도", "이탈별 회복 연수"])
    for c in sorted(rows, key=lambda r: (r["first50"] or LAST + 1, r["iso3"])):
        s = c["series"]
        valid = c["first50"] is not None and c["type"] != "gap"
        writer.writerow([
            c["iso3"], c["name"], c["nameEn"], c["type"], LABELS[c["type"]], s[0]["year"] if s else None, len(s),
            *(c[f"first{k}"] for k in (10, 20, 30, 40, 50)),
            *(("예" if c[f"left{k}"] else "아니요") if c[f"first{k}"] else None for k in (30, 50)),
            *(c[k] for k in ("years30to50", "entry", "plus5", "plus10", "plus15", "latestYear",
                              "latest", "peakYear", "peak", "drawdownFrom", "drawdownTo", "drawdownPct")),
            len(c["exits"]) if valid else None, " · ".join(map(str, c["exits"])),
            len(c["returns"]) if valid else None, " · ".join(map(str, c["returns"])),
            " · ".join("미회복" if n is None else str(n) for n in c["recoveryYears"]),
        ])
    return out.getvalue()


def markdown(rows):
    def value(n):
        return "—" if n is None else f"{n:,.2f}"

    def years(dates):
        return " · ".join(map(str, dates)) or "—"

    def mark(c, k):
        return str(c[f"first{k}"] or "—") + ("*" if c.get(f"left{k}") else "")

    lines = [
        "# 5만 달러를 전후한 경제권별 소득 경로", "",
        f"세계은행 WDI {FIRST}~{LAST}년 수록분에서 처음 확인한 연도다. 금액은 1인당 명목 GNI(미 달러)다. "
        "경제권마다 마지막 관측 시점이 다르다. 미관측과 미도달은 아래 별도 표로 구분했다.", "",
        "별표는 직전 연도 자료가 없어 실제 진입이 더 이를 수 있다는 뜻이다. 3만 직전부터 5만까지 "
        "관측이 연속되지 않으면 소요 기간을 계산하지 않았다. 대시는 해당 사건 또는 관측이 없다는 뜻이다. "
        "회복은 이탈한 해부터 기준을 다시 충족한 해까지의 차이다. 낙폭은 진입 이후 가장 크게 하락한 구간을 썼다.", "",
        "[검증 보고서](verification.md) · [전체 CSV](../web/public/edition/paths.csv) · "
        "[연도별 원자료 가공본](../web/public/edition/paths.json)", "",
        "## 한 번이라도 5만 달러 이상을 기록한 경제권", "",
        "|경제권|분류|3만|5만|기간(년)|첫 5만 관측액|+5년|+10년|+15년|최근(연도)|최고(연도)|최대 낙폭(구간)|이탈 연도|재진입 연도|회복(년)|",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|---|---|",
    ]
    for c in sorted((r for r in rows if r["first50"]), key=lambda r: (r["first50"], r["iso3"])):
        dd = c["drawdownPct"]
        drop = "—" if dd is None else f"{dd:.2f}%"
        if c["drawdownFrom"]:
            drop += f' ({c["drawdownFrom"]}~{c["drawdownTo"]})'
        fields = [
            f'{c["name"]} ({c["iso3"]})', LABELS[c["type"]], mark(c, 30), mark(c, 50),
            str(c["years30to50"] if c["years30to50"] is not None else "—"),
            *(value(c[k]) for k in ("entry", "plus5", "plus10", "plus15")),
            *(f'{value(c[k])} ({c[k+"Year"]})' for k in ("latest", "peak")),
            drop, years(c["exits"]), years(c["returns"]),
            years([n if n is not None else "미회복" for n in c["recoveryYears"]]),
        ]
        lines.append("|" + "|".join(fields) + "|")
    lines += ["", "## 관측 중 미도달", "", "|경제권|관측 범위|관측 연수|1만|2만|3만|4만|최고(연도)|마지막|",
              "|---|---|---:|---:|---:|---:|---:|---:|---:|"]
    for c in rows:
        if c["type"] == "below":
            s = c["series"]
            lines.append(f'|{c["name"]} ({c["iso3"]})|{s[0]["year"]}~{c["latestYear"]}|{len(s)}|'
                         + "|".join(mark(c, k) for k in (10, 20, 30, 40))
                         + f'|{value(c["peak"])} ({c["peakYear"]})|{value(c["latest"])}|')
    lines += ["", "## 미관측", "", " · ".join(f'{c["name"]} ({c["iso3"]})' for c in rows
                                          if c["type"] == "missing"), ""]
    return "\n".join(lines)


def products(data):
    return {
        EDITION / "paths.json": json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode(),
        EDITION / "paths.csv": csv_text(data["countries"].values()).encode("utf-8-sig"),
        ROOT / "docs/verification-paths.md": markdown(data["countries"].values()).encode(),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare generated paths to the saved edition")
    args = parser.parse_args()
    data = build()
    for path, content in products(data).items():
        if args.check:
            if path.read_bytes().replace(b"\r\n", b"\n") != content.replace(b"\r\n", b"\n"):
                raise SystemExit(f"Review editorial snapshot before release: {path.name}")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
    print(data["meta"])
