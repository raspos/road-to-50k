"""
UN Comtrade 공개 API(preview)에서 7개국 HS 2단위 품목별 상품수출(대세계)을 수집해 원본 그대로 저장한다.
- 상품수출(Merchandise exports)만 다룬다. 서비스 수출·부가가치와 혼용하지 않는다.
- 재수출 포함(보고국 기준 총수출). 싱가포르·네덜란드는 재수출 비중이 커 해석에 주의.
"""
import json
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"

REPORTERS = {"IRL": 372, "SGP": 702, "CHE": 757, "DNK": 208, "NLD": 528, "JPN": 392, "KOR": 410}
YEARS = [2000, 2023]
CHAPTERS = ["TOTAL"] + [f"{i:02d}" for i in range(1, 98) if i != 77]


def fetch(reporter: int, year: int):
    out = []
    # split chapter list to keep URLs short
    for i in range(0, len(CHAPTERS), 25):
        codes = ",".join(CHAPTERS[i : i + 25])
        url = (
            "https://comtradeapi.un.org/public/v1/preview/C/A/HS"
            f"?reporterCode={reporter}&period={year}&partnerCode=0&flowCode=X&cmdCode={codes}"
        )
        for attempt in range(4):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "databrew-RoadTo50K/1.0"})
                payload = json.loads(urllib.request.urlopen(req, timeout=60).read())
                out.extend(payload.get("data") or [])
                break
            except Exception:
                time.sleep(3 * (attempt + 1))
        time.sleep(1.2)
    return out


def main():
    collected = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    result = {
        "source": "UN Comtrade Database, public preview API (HS, annual, partner=World, flow=Export)",
        "unit": "current US$",
        "collected_at": collected,
        "note": "상품수출(재수출 포함) 기준. 서비스수출·부가가치 아님.",
        "data": {},
    }
    for iso, code in REPORTERS.items():
        result["data"][iso] = {}
        for y in YEARS:
            rows = fetch(code, y)
            result["data"][iso][str(y)] = {
                r["cmdCode"]: r["primaryValue"] for r in rows if r.get("primaryValue") is not None
            }
            print(iso, y, len(result["data"][iso][str(y)]), "chapters")
    (RAW / "comtrade_hs2_exports.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
