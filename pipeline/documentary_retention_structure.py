"""Common calendar period for the 10-year retention cohorts and Korea."""
import argparse
import json
import math
from statistics import fmean, median, pstdev

from pipeline.documentary import EDITION, indicator
from pipeline.documentary_retention import build_retention

OUTPUT = EDITION / "structure.json"
START, END = 2013, 2022
YEARS = range(START, END + 1)
SPECS = [
    ("growth", "실질 GDP 성장률", "%", "전년 대비 실질 GDP 성장률의 연평균", "NY.GDP.MKTP.KD.ZG"),
    ("productivity", "취업자당 GDP", "국제달러", "취업자 1명당 실질 GDP의 연평균. 2021년 불변 구매력평가(PPP) 기준", "SL.GDP.PCAP.EM.KD"),
    ("productivityGrowth", "노동생산성 증가율", "%", "취업자당 실질 GDP의 전년 대비 증가율 평균", "SL.GDP.PCAP.EM.KD"),
    ("incomeGrowth", "1인당 명목 GNI 증가율", "%", "당해 미 달러 기준 1인당 명목 GNI의 전년 대비 증가율 평균", "NY.GNP.MKTP.CD / SP.POP.TOTL"),
    ("manufacturing", "제조업 비중", "%", "GDP 대비 제조업 부가가치 비중의 연평균", "NV.IND.MANF.ZS"),
    ("services", "서비스업 비중", "%", "GDP 대비 서비스업 부가가치 비중의 연평균", "NV.SRV.TOTL.ZS"),
    ("research", "연구개발비 비중", "%", "GDP 대비 연구개발 지출 비중의 연평균", "GB.XPD.RSDV.GD.ZS"),
    ("workingAge", "생산가능인구 비중", "%", "총인구 중 15~64세 인구 비중의 연평균", "SP.POP.1564.TO / SP.POP.TOTL"),
    ("workingGrowth", "생산가능인구 증가율", "%", "15~64세 인구의 전년 대비 증가율 평균", "SP.POP.1564.TO"),
    ("fxChange", "달러 환산율 변동률", "%", "달러당 자국통화 환산율의 전년 대비 변동률 평균. 양수는 자국통화 약세 방향", "NY.GNP.MKTP.CN / NY.GNP.MKTP.CD"),
    ("fxVolatility", "달러 환산율 변동성", "%p", "달러당 자국통화 환산율의 연간 변동률 10개의 모집단 표준편차. 연도별 원값은 변동률(%)", "NY.GNP.MKTP.CN / NY.GNP.MKTP.CD"),
    ("nfi", "해외 순수취 본원소득 비중", "%", "GDP 대비 해외 순수취 본원소득 비중의 연평균. 자국통화 명목 GNI를 명목 GDP로 나눈 값에서 1을 빼고 100을 곱함", "NY.GNP.MKTP.CN / NY.GDP.MKTP.CN"),
    ("exports", "수출 비중", "%", "GDP 대비 상품·서비스 수출액 비중의 연평균. 총수출이므로 100%를 넘을 수 있음", "NE.EXP.GNFS.ZS"),
]


def ratio(a, b):
    return a / b if a is not None and b is not None and b > 0 else None


def percent(r, delta=True):
    return None if r is None else (r - int(delta)) * 100


def country(code, name, group, inputs):
    def v(k, y):
        return inputs[k].get((code, y))

    def q(a, b, y):
        return ratio(v(a, y), v(b, y))

    def level(k, y):
        if k == "incomeGrowth":
            return q("NY.GNP.MKTP.CD", "SP.POP.TOTL", y)
        if k in ("fxChange", "fxVolatility"):
            return q("NY.GNP.MKTP.CN", "NY.GNP.MKTP.CD", y)
        return v("SP.POP.1564.TO" if k == "workingGrowth" else "SL.GDP.PCAP.EM.KD", y)

    def yearly(k, src, y):
        if k in ("incomeGrowth", "fxChange", "fxVolatility", "productivityGrowth", "workingGrowth"):
            return percent(ratio(level(k, y), level(k, y-1)))
        if k == "nfi":
            return percent(q("NY.GNP.MKTP.CN", "NY.GDP.MKTP.CN", y))
        if k == "workingAge":
            return percent(q("SP.POP.1564.TO", "SP.POP.TOTL", y), False)
        return v(src, y)

    annual, values = {}, {}
    for k, _, _, _, src in SPECS:
        vals = [yearly(k, src, y) for y in YEARS]
        annual[k] = vals
        if any(n is None for n in vals):
            values[k] = None
            continue
        x = pstdev(vals) if k == "fxVolatility" else fmean(vals)
        # Omit binary noise from a dollar-denominated account with a constant rate.
        values[k] = 0.0 if math.isclose(x, 0.0, abs_tol=1e-10) else x
    return {"iso3": code, "name": name, "group": group, "values": values, "annual": annual}


def build_structure(retention=None):
    retention = retention or build_retention()
    codes = {src for *_, sources in SPECS for src in sources.split(" / ")}
    tables = {k: indicator(k)[0] for k in sorted(codes)}
    countries = {iso: country(iso, r["name"], "kept" if r["kept"] else "exited", tables)
                 for iso, r in retention["countries"].items()}
    countries["KOR"] = country("KOR", "한국", "korea", tables)
    rows = []
    for key, label, unit, description, source in SPECS:
        row = {"key": key, "label": label, "unit": unit, "description": description, "source": source,
               "korea": countries["KOR"]["values"][key]}
        for group in ("kept", "exited"):
            values = [m["values"][key] for m in countries.values()
                      if m["group"] == group and m["values"][key] is not None]
            row[group] = median(values) if values else None
            row[group+"N"] = len(values)
        rows.append(row)
    return {
        "meta": {"start": START, "end": END, "years": len(YEARS), "kept": retention["meta"]["kept"],
                 "exited": retention["meta"]["exited"], "cohortYears": retention["meta"]["years"],
                 "method": "진입 후 10년간 무이탈·이탈 여부로 나눈 뒤 공통 연도 10개 값이 모두 있는 경제권만 지표별 중앙값에 포함했다. 한국은 별도 비교 대상이다."},
        "metrics": rows, "countries": countries,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build_structure()
    text = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    if args.check:
        if OUTPUT.read_text(encoding="utf8") != text:
            raise SystemExit("The published structure table needs review.")
    else:
        OUTPUT.write_text(text, encoding="utf8")
    for row in data["metrics"]:
        print(row["key"], *(round(row[k], 3) if row[k] is not None else None
                            for k in ("kept", "exited", "korea")), row["keptN"], row["exitedN"])
