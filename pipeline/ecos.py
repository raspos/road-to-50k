"""Read annual ECOS series, compare to the film edition and stage updates for review.

Run with python -m pipeline.ecos and ECOS_API_KEY in the environment.
The scheduled task never overwrites the editorial reference or its collection dates.
"""
import json
import os
import re
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT / "data/raw/bok_ecos_reference.json"
REPORT = ROOT / "artifacts/ecos"
ORIGIN = "https://ecos.bok.or.kr/"
ANNOUNCEMENT = "https://www.bok.or.kr/portal/bbs/B0000501/view.do?menuNo=200690&nttId=10098382"
FIRST, LAST = 2021, 2025
USD = "gni_per_capita_usd_bok"
FX = "fx_krw_usd"
# ECOS item identifiers are strings. Leading zeroes and the average-rate selector matter.
INDICATORS = {
    USD: ("200Y101", ["1010601"], "1인당 국민총소득(명목, 달러표시)", "달러"),
    "gdp_krw_billion": ("200Y101", ["10101"], "국내총생산(명목, 원화표시)", "십억원"),
    "gni_krw_billion": ("200Y101", ["10102"], "국민총소득(명목, 원화표시)", "십억원"),
    "gni_per_capita_manwon": ("200Y101", ["10106"], "1인당 국민총소득(명목, 원화표시)", "만원"),
    "pgdi_per_capita_manwon": ("200Y101", ["1010602"], "1인당 가계총처분가능소득(명목, 원화표시)", "만원"),
    FX: ("731Y004", ["0000001", "0000100"], "원/미국달러(매매기준율) · 평균자료", "원"),
    "net_primary_income_krw_billion": ("200Y105", ["1500"], "국외순수취요소소득", "십억원"),
    "net_compensation_krw_billion": ("200Y115", ["10106"], "국외순수취피용자보수", "십억원"),
    "net_business_property_krw_billion": ("200Y115", ["10108"], "국외순수취기업 및 재산소득", "십억원"),
}


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _timestamp(s):
    stamp = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if not stamp.tzinfo:
        raise ValueError("ECOS collection timestamp requires timezone")
    return stamp


def _start(field):
    return 1953 if field == USD else FIRST


def _metadata(field):
    table, items, name, unit = INDICATORS[field]
    return dict(table=table, items=items, name=name, unit=unit, frequency="A")


def _number(value, field):
    if not isinstance(value, str) or not re.fullmatch(r"-?\d{1,16}(?:\.\d{1,10})?", value):
        raise ValueError(f"ECOS {field} invalid value")
    n = Decimal(value)
    if n <= 0 and not field.startswith("net_"):
        raise ValueError(f"ECOS {field} must be positive")
    return n


def _annual(indicators):
    """Project raw observations into the stable per-year interface."""
    if set(indicators) != set(INDICATORS):
        raise ValueError("ECOS indicator set incomplete")
    last = max(int(k) for k in indicators[USD]["values"])
    if last < LAST or last > datetime.now(timezone.utc).year:
        raise ValueError("ECOS last year out of range")
    for key, data in indicators.items():
        if {k: data.get(k) for k in _metadata(key)} != _metadata(key):
            raise ValueError(f"ECOS {key} invalid table, unit or frequency")
        _timestamp(data["fetched_at"])
        if set(data["values"]) != {str(y) for y in range(_start(key), last + 1)}:
            raise ValueError(f"ECOS {key} incomplete years")
        for raw in data["values"].values():
            _number(raw, key)
    series = {}
    for y in range(FIRST, last + 1):
        row = {k: Decimal(s["values"][str(y)]) for k, s in indicators.items()}
        nfi = row["net_primary_income_krw_billion"]
        # Each published amount is independently rounded to 0.1 billion won.
        if abs(row["gni_krw_billion"] - row["gdp_krw_billion"] - nfi) > Decimal("0.1"):
            raise ValueError(f"ECOS {y} GNI − GDP disagrees with net primary income")
        if abs(row["net_compensation_krw_billion"] + row["net_business_property_krw_billion"] - nfi) > Decimal("0.1"):
            raise ValueError(f"ECOS {y} net primary income components disagree")
        # Check the intersection of the rounding intervals, never replace a published amount.
        won = row["gni_per_capita_manwon"] * 10000
        usd, fx = row[USD], row[FX]
        lower = (usd - Decimal(".05")) * (fx - Decimal(".005"))
        upper = (usd + Decimal(".05")) * (fx + Decimal(".005"))
        if upper < won - 500 or lower > won + 500:
            raise ValueError(f"ECOS {y} KRW and USD GNI per capita disagree")
        series[str(y)] = {k: float(v) for k, v in row.items()}
    return series


def edition(indicators):
    """Construct the 2026-06-09 edition only, never assign its date to future releases."""
    series = _annual(indicators)
    if str(LAST) != max(series):
        raise ValueError("ECOS edition requires a new release record")
    return {
        "source": "한국은행 경제통계시스템(ECOS) 국민계정과 연평균 원/미국달러 매매기준율",
        "source_url": ORIGIN,
        "reference_note": "국내 설명은 한국은행의 1인당 명목 GNI 공표치를 사용한다. 국제 비교는 모든 나라에 세계은행 WDI의 당해 미 달러 명목 GNI를 총인구로 나눈 값을 적용한다. 인구 기준과 달러 환산, 자료 개정 시점이 달라 두 값은 다를 수 있다.",
        "collected_at": max((v["fetched_at"] for v in indicators.values()), key=_timestamp),
        "reference_period": {"annual": [FIRST, LAST], "historical_gni_usd": [1953, LAST]},
        "national_accounts_release": {
            "published_at": "2026-06-09",
            "url": ANNOUNCEMENT,
            "status": {"2021": "소급 수정 대상 기간", "2022": "소급 수정 대상 기간",
                       "2023": "소급 수정 대상 기간", "2024": "확정", "2025": "잠정"},
            "scope": "2024년 확정·2025년 잠정 공표 때 2021~2023년 주요 항목도 소급 수정됐다. ECOS 응답에 각 관측값의 개별 발표일과 개정 이력이 없어 그 밖의 연도는 별도로 확정하지 않았다.",
        },
        "exchange_rate_release": {"published_at": None, "status": "ECOS 응답에서 개별 발표일·잠정 여부 미확인"},
        "units_note": "십억원은 10억 원, 만원은 1인당 1만 원, 달러는 1인당 미 달러, 환율은 미 달러당 원이다. 국외순수취본원소득은 임금 등 피용자보수와 기업·재산소득을 포함한다. 항목별 반올림으로 총액과 합계가 0.1십억원 차이 날 수 있다.",
        "indicators": indicators,
        "series": series,
    }


def validate_reference(reference):
    if reference != edition(reference["indicators"]):
        raise ValueError("ECOS metadata or annual series do not match source observations")


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def _fetch(url):
    with build_opener(_NoRedirect()).open(url, timeout=30) as res:
        return json.loads(res.read().decode("utf-8-sig"))


def _read(field, key, last, fetch):
    meta = _metadata(field)
    start = _start(field)
    path = f"{meta['table']}/A/{start}/{last}/" + "/".join(meta["items"])
    # Keys occur in the API path. Never serialize URLs, upstream errors or raw response metadata.
    data = fetch(ORIGIN + "api/StatisticSearch/" + quote(key, safe="") + "/json/kr/1/100/" + path)
    result = data["StatisticSearch"]
    rows = result["row"]
    if not rows or int(result["list_total_count"]) != len(rows):
        raise ValueError("empty or truncated ECOS response")
    values = {}
    for r in rows:
        codes = [r.get(f"ITEM_CODE{i}") for i in range(1, 5) if r.get(f"ITEM_CODE{i}")]
        year = r["TIME"]
        if (r["STAT_CODE"] != meta["table"] or codes != meta["items"] or r["UNIT_NAME"] != meta["unit"]
                or r.get("CYCLE", "A") != "A" or not re.fullmatch(r"[0-9]{4}", year)
                or not start <= int(year) <= last or year in values):
            raise ValueError("wrong series, unit, year or duplicate ECOS observation")
        _number(r["DATA_VALUE"], field)
        values[year] = r["DATA_VALUE"]
    return {**meta, "fetched_at": _now(), "values": dict(sorted(values.items()))}


def _write(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as f:
        json.dump(obj, f, ensure_ascii=False, indent=2, allow_nan=False)
        f.write("\n")
    Path(f.name).replace(path)


def check_ecos(reference=REFERENCE, report=REPORT, fetch=_fetch):
    """Fail closed on missing access, incomplete observations, revisions or new years."""
    status = report / "status.json"
    candidate = report / "candidate.json"
    attempt = {"checked_at": _now(), "provider": "ECOS", "status": "failed"}
    token = os.environ.get("ECOS_API_KEY", "").strip()
    if not token:
        _write(status, {**attempt, "reason": "ECOS_API_KEY missing"})
        raise RuntimeError("ECOS_API_KEY missing. ECOS verification failed.")
    staged = {}
    phase = "reference"
    try:
        old = json.loads(reference.read_text(encoding="utf-8"))
        validate_reference(old)
        last = datetime.now(timezone.utc).year
        for field in INDICATORS:
            phase = field
            staged[field] = _read(field, token, last, fetch)
            if field == USD:
                last = int(max(staged[field]["values"]))
        phase = "accounting and coverage"
        series = _annual(staged)
    except Exception as error:
        _write(status, {**attempt, "phase": phase, "reason": type(error).__name__})
        raise RuntimeError(f"ECOS verification failed at {phase}. Check artifacts/ecos/status.json.") from None
    differences = []
    for name, indicator in staged.items():
        source = old["indicators"][name]["values"]
        for year, value in indicator["values"].items():
            if year not in source or Decimal(value) != Decimal(source[year]):
                differences.append({"indicator": name, "year": year, "unit": indicator["unit"],
                                    "previous": source.get(year), "current": value})
    summary = {**attempt, "checked_at": _now(), "changes": differences, "last_year": last}
    _write(candidate, {"source_url": ORIGIN, "fetched_at": summary["checked_at"],
                       "publication_status": "개별 공표·개정일 별도 확인 필요",
                       "indicators": staged, "series": series})
    if differences:
        _write(status, {**summary, "status": "review_required"})
        raise RuntimeError("ECOS observations changed. Editorial review required. See artifacts/ecos/status.json.")
    _write(status, {**summary, "status": "verified"})


if __name__ == "__main__":
    check_ecos()
