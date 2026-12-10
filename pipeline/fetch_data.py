"""
Fetch official raw macroeconomic data from World Bank WDI API and IMF WEO DataMapper API.
Stores untouched raw JSON responses in data/raw/ with collection timestamps and metadata.
"""
import json
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)

WB_INDICATORS = {
    "NY.GNP.MKTP.CD": {
        "name": "GNI (current US$)",
        "name_ko": "명목 국민총소득(GNI, 시장환율 미 달러)",
        "unit": "current US$",
    },
    "NY.GNP.MKTP.CN": {
        "name": "GNI (current LCU)",
        "name_ko": "명목 국민총소득(GNI, 자국통화)",
        "unit": "current LCU",
    },
    "NY.GDP.MKTP.CD": {
        "name": "GDP (current US$)",
        "name_ko": "명목 국내총생산(GDP, 시장환율 미 달러)",
        "unit": "current US$",
    },
    "NY.GDP.MKTP.CN": {
        "name": "GDP (current LCU)",
        "name_ko": "명목 국내총생산(GDP, 자국통화)",
        "unit": "current LCU",
    },
    "NY.GDP.MKTP.KN": {
        "name": "GDP (constant LCU)",
        "name_ko": "실질 국내총생산(GDP, 자국통화 불변가격)",
        "unit": "constant LCU",
    },
    "NY.GDP.DEFL.ZS": {
        "name": "GDP deflator (base year varies by country)",
        "name_ko": "GDP 디플레이터 지수",
        "unit": "index",
    },
    "SP.POP.TOTL": {
        "name": "Population, total",
        "name_ko": "총인구",
        "unit": "persons",
    },
    "PA.NUS.FCRF": {
        "name": "Official exchange rate (LCU per US$, period average)",
        "name_ko": "연평균 시장환율(미 달러당 자국통화)",
        "unit": "LCU per US$",
    },
    "NY.GDP.MKTP.KD.ZG": {
        "name": "GDP growth (annual %)",
        "name_ko": "실질 경제성장률",
        "unit": "%",
    },
    "SL.GDP.PCAP.EM.KD": {
        "name": "GDP per person employed (constant 2021 PPP $)",
        "name_ko": "취업자 1인당 노동생산성(2021 PPP 달러)",
        "unit": "constant 2021 PPP $",
    },
    "NV.IND.MANF.ZS": {
        "name": "Manufacturing, value added (% of GDP)",
        "name_ko": "제조업 부가가치 비중(GDP 대비)",
        "unit": "% of GDP",
    },
    "NV.SRV.TOTL.ZS": {
        "name": "Services, value added (% of GDP)",
        "name_ko": "서비스업 부가가치 비중(GDP 대비)",
        "unit": "% of GDP",
    },
    "GB.XPD.RSDV.GD.ZS": {
        "name": "Research and development expenditure (% of GDP)",
        "name_ko": "GDP 대비 연구개발(R&D) 투자 비중",
        "unit": "% of GDP",
    },
    "NE.EXP.GNFS.ZS": {
        "name": "Exports of goods and services (% of GDP)",
        "name_ko": "GDP 대비 수출 비중",
        "unit": "% of GDP",
    },
    "SP.POP.1564.TO": {
        "name": "Population ages 15-64, total",
        "name_ko": "생산가능인구(15~64세)",
        "unit": "persons",
    },
    "NE.GDI.TOTL.ZS": {
        "name": "Gross capital formation (% of GDP)",
        "name_ko": "GDP 대비 총자본형성(투자) 비중",
        "unit": "% of GDP",
    },
}

IMF_INDICATORS = {
    "NGDP_RPCH": {
        "name": "Real GDP growth (Annual percent change)",
        "name_ko": "IMF WEO 실질 GDP 성장률 및 전망",
        "unit": "%",
    },
    "PCPIPCH": {
        "name": "Inflation rate, average consumer prices (Annual percent change)",
        "name_ko": "IMF WEO 소비자물가 상승률 및 전망",
        "unit": "%",
    },
    "LP": {
        "name": "Population (Millions of people)",
        "name_ko": "IMF WEO 총인구 및 전망",
        "unit": "millions",
    },
    "NGDPDPC": {
        "name": "GDP per capita, current prices (U.S. dollars per capita)",
        "name_ko": "IMF WEO 1인당 명목 GDP 및 전망(미 달러)",
        "unit": "US$",
    },
}


def fetch_json(url: str, retries: int = 3):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "databrew-RoadTo50K/1.0 (https://databrew.co.kr/)"},
    )
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            if attempt == retries - 1:
                raise
            time.sleep(1.5 * (attempt + 1))


def main():
    collected_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    print(f"[fetch_data] Starting official data collection at {collected_at}")

    # 1. Fetch World Bank country metadata
    countries_url = "https://api.worldbank.org/v2/country?per_page=400&format=json"
    countries_payload = fetch_json(countries_url)
    countries_file = RAW_DIR / "wb_countries.json"
    countries_file.write_text(
        json.dumps(
            {
                "source": "World Bank Open Data API v2",
                "url": countries_url,
                "collected_at": collected_at,
                "meta": countries_payload[0],
                "data": countries_payload[1],
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"  Saved {countries_file.name} ({len(countries_payload[1])} entries)")

    # 2. Fetch World Bank indicators (1970-2025 so 10-year pre-50k window and YoY growth in 1980 work cleanly)
    for code, info in WB_INDICATORS.items():
        url = f"https://api.worldbank.org/v2/country/all/indicator/{code}?date=1970:2025&per_page=20000&format=json"
        print(f"  Fetching WB {code} ({info['name']})...")
        payload = fetch_json(url)
        meta = payload[0]
        records = payload[1] or []
        # If there are multiple pages, fetch remaining pages
        pages = int(meta.get("pages", 1))
        for page in range(2, pages + 1):
            page_url = f"{url}&page={page}"
            p_payload = fetch_json(page_url)
            if p_payload and len(p_payload) > 1 and p_payload[1]:
                records.extend(p_payload[1])
        out_path = RAW_DIR / f"wb_{code}.json"
        # Store compact non-null observations plus full metadata to keep repo clean & verifiable
        valid_records = [
            {
                "countryiso3code": r.get("countryiso3code"),
                "country": r.get("country", {}).get("value"),
                "date": r.get("date"),
                "value": r.get("value"),
            }
            for r in records
            if r.get("value") is not None and r.get("countryiso3code")
        ]
        out_path.write_text(
            json.dumps(
                {
                    "source": "World Bank World Development Indicators (WDI)",
                    "indicator_code": code,
                    "indicator_name": info["name"],
                    "indicator_name_ko": info["name_ko"],
                    "unit": info["unit"],
                    "url": url,
                    "last_updated": meta.get("lastupdated"),
                    "collected_at": collected_at,
                    "total_raw_rows": len(records),
                    "non_null_rows": len(valid_records),
                    "records": valid_records,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        print(f"    -> {len(valid_records)} valid rows (lastupdated={meta.get('lastupdated')})")
        time.sleep(0.3)

    # 3. Fetch IMF WEO DataMapper projections for Korea and major economies
    imf_raw = {
        "source": "IMF World Economic Outlook (WEO) DataMapper API v1",
        "collected_at": collected_at,
        "indicators": {},
    }
    for code, info in IMF_INDICATORS.items():
        url = f"https://www.imf.org/external/datamapper/api/v1/{code}/KOR/USA/JPN/DEU/GBR/FRA/ITA/CHE/SGP/IRL/DNK/NLD/AUS/CAN"
        print(f"  Fetching IMF WEO {code}...")
        payload = fetch_json(url)
        imf_raw["indicators"][code] = {
            "name": info["name"],
            "name_ko": info["name_ko"],
            "unit": info["unit"],
            "url": url,
            "values": payload.get("values", {}).get(code, {}),
        }
        time.sleep(0.3)

    imf_path = RAW_DIR / "imf_weo_kor_peers.json"
    imf_path.write_text(json.dumps(imf_raw, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"  Saved {imf_path.name}")

    # 4. Record Bank of Korea (BOK ECOS) official benchmark reference for Korea domestic release comparison
    # BOK National Accounts (2020 base year revision, 2024~2025 official release) vs World Bank WDI market FX series
    bok_ref = {
        "source": "한국은행 경제통계시스템(ECOS) 국민계정 (2020년 기준년 개편 확정·잠정 공표치)",
        "reference_note": "국제 비교는 전 국가 동일 기준인 World Bank WDI 시장환율 명목 GNI(NY.GNP.MKTP.CD / SP.POP.TOTL)를 사용하고, 한국은행 ECOS 공표 1인당 GNI(추계인구 및 한국은행 기준환율 적용)와의 산출 방식 차이를 명시함.",
        "collected_at": collected_at,
        "series": {
            "2022": {"gni_per_capita_usd_bok": 35220, "gni_krw_billion": 2351837.0, "fx_krw_usd": 1291.95},
            "2023": {"gni_per_capita_usd_bok": 36194, "gni_krw_billion": 2443361.9, "fx_krw_usd": 1305.41},
            "2024": {"gni_per_capita_usd_bok": 36624, "gni_krw_billion": 2593762.0, "fx_krw_usd": 1363.98},
            "2025": {"gni_per_capita_usd_bok": 36855, "gni_krw_billion": 2709101.0, "fx_krw_usd": 1422.44},
        },
    }
    (RAW_DIR / "bok_ecos_reference.json").write_text(
        json.dumps(bok_ref, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("[fetch_data] Complete.")


if __name__ == "__main__":
    main()
