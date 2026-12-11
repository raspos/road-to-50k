"""Annual Korean household-sector real net disposable income growth from OECD NAAG."""
import csv
import io
import json
import math
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile

RAW = Path(__file__).resolve().parents[1] / "data" / "raw" / "oecd_kor_household_income.json"
FLOW = "DSD_NAAG@DF_NAAG_V"
MEASURE = "B6N_R_PPP_P31S14_GR"
SERIES = f"A.KOR.{MEASURE}.PC.NAAG_V"
API = f"https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,{FLOW},1.0/{SERIES}"
EXPLORER = f"https://data-explorer.oecd.org/vis?df[ag]=OECD.SDD.NAD&df[id]={FLOW}&df[vs]=1.0&dq={SERIES}&vw=tb"


def build_household(path: Path = RAW):
    snapshot = json.loads(path.read_text(encoding="utf-8"))
    return household_series(snapshot)


def household_series(snapshot: dict):
    if snapshot["api_url"] != API:
        raise ValueError("Unexpected OECD household-income source")
    required = {
        "FREQ": "A", "REF_AREA": "KOR", "MEASURE": MEASURE, "UNIT_MEASURE": "PC",
        "CHAPTER": "NAAG_V", "SECTOR": "S1M", "TRANSACTION": "B6N_R",
        "PRICE_BASE": "L", "TRANSFORMATION": "GO1", "UNIT_MULT": "0",
    }
    observations = []
    for row in csv.DictReader(io.StringIO(snapshot["sdmx_csv"])):
        for field, code in required.items():
            if row[field] != code:
                raise ValueError(f"Unexpected OECD {field} {row[field]}")
        if not row["OBS_VALUE"]:
            continue
        period = row["TIME_PERIOD"]
        value = float(row["OBS_VALUE"])
        if len(period) != 4 or not period.isdigit() or not math.isfinite(value):
            raise ValueError(f"Invalid OECD observation at {period}")
        observations.append({"period": period, "value": value, "status": row["OBS_STATUS"]})
    if not observations or len({r["period"] for r in observations}) != len(observations):
        raise ValueError("Missing or duplicate OECD household-income observations")
    return {
        "source": "OECD National Accounts at a Glance",
        "source_url": EXPLORER, "api_url": API, "series_id": SERIES,
        "indicator_ko": "실질 가계 순처분가능소득 증가율",
        "unit_ko": "전년 대비 %", "frequency": "annual",
        "definition_ko": "가계와 가계봉사 비영리단체의 순처분가능소득을 해당 부문의 최종소비지출 물가로 실질화한 연간 증가율이다. 고정자본소모를 차감한 부문 전체 소득을 기준으로 한다.",
        "fetched_at": snapshot["fetched_at"],
        "observations": sorted(observations, key=lambda r: r["period"]),
    }


def fetch_household(path: Path = RAW):
    result = subprocess.run([
        "curl", "--fail", "--silent", "--show-error", "--location", "--max-time", "90", "--retry", "2",
        "--header", "Accept: application/vnd.sdmx.data+csv;version=2.0.0;labels=id", API,
    ], check=True, stdout=subprocess.PIPE)
    body = result.stdout.decode("utf-8-sig")
    snapshot = {"api_url": API, "fetched_at": datetime.now(timezone.utc).isoformat(), "sdmx_csv": body}
    household_series(snapshot)
    with NamedTemporaryFile("w", dir=path.parent, delete=False, encoding="utf-8") as tmp:
        json.dump(snapshot, tmp, ensure_ascii=False, indent=2)
    Path(tmp.name).replace(path)


if __name__ == "__main__":
    fetch_household()
