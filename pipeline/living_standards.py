"""Observed Korean living-standard series with their original units and vintages."""
import json
import math
from datetime import datetime, timezone
from pathlib import Path

from pipeline.fetch_data import RAW_DIR, fetch_json

WDI = {
    "ppp": "NY.GNP.PCAP.PP.CD",
    "real": "NY.GNP.PCAP.KD",
    "productivity": "SL.GDP.PCAP.EM.KD",
    "gini": "SI.POV.GINI",
}
SNAPSHOT = RAW_DIR / "kor_living_standards.json"


def fetch_living(path: Path = SNAPSHOT):
    payload = {}
    for key, code in WDI.items():
        url = f"https://api.worldbank.org/v2/country/KOR/indicator/{code}?format=json&per_page=200"
        result = fetch_json(url)
        if not isinstance(result, list) or len(result) != 2 or not any(
            row["value"] is not None for row in result[1] or []
        ):
            raise ValueError(f"No Korean observations returned for {code}")
        payload[key] = {"code": code, "url": url, "response": result}
    snapshot = {"collected_at": datetime.now(timezone.utc).isoformat(), "indicators": payload}
    path.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")


def build_living(path: Path = SNAPSHOT):
    raw = json.loads(path.read_text(encoding="utf-8"))
    result = {}
    for key, code in WDI.items():
        item = raw["indicators"][key]
        meta, rows = item["response"]
        series = []
        for row in rows:
            if row["countryiso3code"] != "KOR" or row["indicator"]["id"] != code:
                raise ValueError(f"Unexpected observation in {code}")
            value = row["value"]
            if value is not None and math.isfinite(value):
                series.append({"year": int(row["date"]), "value": value})
        if not series or len({r["year"] for r in series}) != len(series):
            raise ValueError(f"Missing or duplicate observations in {code}")
        result[key] = {
            "code": code, "definition": rows[0]["indicator"]["value"],
            "source": item["url"], "updated": meta["lastupdated"],
            "series": sorted(series, key=lambda r: r["year"]),
        }
    return result


if __name__ == "__main__":
    fetch_living()
