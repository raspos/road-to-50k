"""Optional WDI, OECD and WEO checks. Public GETs only, without overwriting a vintage."""
import argparse
import json
import subprocess
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from pipeline.documentary import RAW, indicator, read
from pipeline.fetch_data import IMF_INDICATORS, fetch_json
from pipeline.household_income import API, build_household, household_series
from pipeline.living_standards import WDI
from pipeline.process_data import DEFAULT_PEERS

CODES = tuple(sorted(file.stem[3:] for file in RAW.glob("wb_*.json") if file.stem != "wb_countries"))


def fetch(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=90) as response:
                return json.load(response)
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def check(code):
    saved, meta = indicator(code)
    url = f"https://api.worldbank.org/v2/country/all/indicator/{code}?date=1970:2026&per_page=20000&format=json"
    header, records = fetch(url)
    if int(header["pages"]) != 1 or int(header["total"]) != len(records):
        raise ValueError(f"Check pagination before comparing {code}")
    current = {(r["countryiso3code"], int(r["date"])): r["value"] for r in records
               if r.get("countryiso3code") and r.get("value") is not None}
    differing = [key for key in current.keys() | saved.keys() if current.get(key) != saved.get(key)]
    print(code, meta["last_updated"], header["lastupdated"], len(saved), len(current),
          len(differing), sorted(differing)[:4], flush=True)
    return len(differing)


def check_households():
    # Use the same SDMX content negotiation as pipeline.household_income.
    result = subprocess.run([
        "curl", "--fail", "--silent", "--show-error", "--location", "--max-time", "90", "--retry", "2",
        "--header", "Accept: application/vnd.sdmx.data+csv;version=2.0.0;labels=id", API,
    ], check=True, stdout=subprocess.PIPE)
    csv_text = result.stdout.decode("utf-8-sig")
    current = household_series({"api_url": API, "sdmx_csv": csv_text, "fetched_at": None})
    frozen = build_household()["observations"]
    if current["observations"] != frozen:
        raise SystemExit("OECD data changed. Compare releases before updating the edition.")
    print("OECD", len(frozen), "observations and status codes match", flush=True)


def check_wdi():
    _, countries = fetch("https://api.worldbank.org/v2/country?per_page=400&format=json")
    def economies(rows):
        return {c["id"] for c in rows if c["region"]["id"] != "NA"}
    if economies(countries) != economies(read(RAW / "wb_countries.json")["data"]):
        raise SystemExit("World Bank economy list changed")
    print("Verified economies", len(economies(countries)), flush=True)
    print("indicator  archive  live  saved_rows  API_rows  different_rows  sample_keys")
    with ThreadPoolExecutor(max_workers=2) as pool:
        if sum(pool.map(check, CODES)):
            raise SystemExit("WDI revisions detected. Review changes before updating the edition.")


def check_living():
    """Korea-only series stay outside the documentary income numerator."""
    def levels(rows):
        return {(r["indicator"]["id"], r["countryiso3code"], r["date"]): r["value"] for r in rows}

    living = read(RAW / "kor_living_standards.json")["indicators"]
    for name, code in WDI.items():
        url = f"https://api.worldbank.org/v2/country/KOR/indicator/{code}?format=json&per_page=200"
        _, live = fetch_json(url)
        saved = living[name]["response"][1]
        if levels(live) != levels(saved):
            raise SystemExit(f"Changes in Korean supplemental indicator {code}")
        print(code, "KOR values", sum(r["value"] is not None for r in live), flush=True)


def check_weo():
    """Compare IMF forecast archive separately from WDI observations."""
    imf = read(RAW / "imf_weo_kor_peers.json")["indicators"]
    for code in IMF_INDICATORS:
        url = f"https://www.imf.org/external/datamapper/api/v1/{code}/" + "/".join(DEFAULT_PEERS)
        current = fetch_json(url)["values"][code]
        if current != imf[code]["values"]:
            raise SystemExit(f"WEO observations changed for {code}")
        print("WEO", code, sum(len(years) for years in current.values()), "entries match", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", choices=["oecd", "wdi", "weo", "living"])
    args = parser.parse_args()
    if args.only in (None, "wdi"):
        check_wdi()
    if args.only in (None, "oecd"):
        check_households()
    if args.only in (None, "weo"):
        check_weo()
    if args.only == "living":
        check_living()
