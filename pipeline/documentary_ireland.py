"""Rebuild the Ireland feature from the archived WDI edition and cited releases.

Run python -m pipeline.documentary_ireland or append --check. No downloads.
"""
import argparse
import json

from pipeline.documentary import EDITION, FIRST, LAST, TARGET, indicator, read, summarize
from pipeline.documentary_retention import INPUTS, changes, factors

OUTPUT = EDITION / "ireland.json"
ISO = "IRL"
STRUCTURE = {
    "manufacturing": "NV.IND.MANF.ZS", "services": "NV.SRV.TOTL.ZS",
    "exports": "NE.EXP.GNFS.ZS", "growth": "NY.GDP.MKTP.KD.ZG",
}
CSO = "https://www.cso.ie/en/releasesandpublications/ep/"
ACCOUNTS = CSO + "p-ana/annualnationalaccounts2025/"
SOURCES = {
    "accounts": ACCOUNTS + "data/",
    "modified": ACCOUNTS + "gniandde-globalisedresults/",
    "gva": ACCOUNTS + "gdpbyincomes/grossvalueaddedbyactivity/",
    "goods": CSO + "p-gei/goodsexportsandimportsdecember2025/keyfindings/",
    "services": CSO + "p-its/internationaltradeinservices2025/",
    "silc": CSO + "p-silc/surveyonincomeandlivingconditionssilc2025/keyfindings/",
    "housing": CSO + "p-silced/surveyonincomeandlivingconditionssilcenforceddeprivation2025/financialburdens/",
    "assets": "https://www.cso.ie/en/methods/nationalaccounts/din/nie2017faq/",
    "oecd": "https://www.oecd.org/en/data/insights/data-explainers/2016/10/irish-gdp-up-by-26-per-cent-in-2015.html",
    "ida": "https://www.idaireland.com/latest-news/press-release/strength-and-resilience-of-fdi-propels-growth,-innovation,-and-competitiveness",
    "crisis": "https://www.elibrary.imf.org/view/journals/002/2010/209/article-A003-en.xml",
    "euro": "https://www.ecb.europa.eu/euro/exchange/ir/html/index.en.html",
}

# Transcription of official 2025 releases, distinct from the WDI time series.
# Monetary totals are in EUR million. Household amounts are in euros.
# CSO annual services release: summary and Table 1 disagree on amounts.
# Both imply a computer services share of 60% at whole-percent precision.
FACTS = {
    "year": 2025,
    # CSO Annual National Accounts 2025, Tables 2.2, 5.3 and accompanying text.
    "gdp": 602441, "gni": 430012, "gniStar": 333971, "gniStarShare": 55.4,
    "redomiciled": 16288, "ipDepreciation": 69410, "aircraftDepreciation": 10343,
    "mneShare": 50.4, "ictGrowth": 14.8,
    # IDA year-end results. Jobs denotes total employment, not jobs created.
    "idaProjects": 323, "idaNew": 78, "idaJobs": 312400,
    # CSO goods (SITC 54) and services exports have separate denominators.
    "pharma": 138554, "pharmaPrior": 99662, "pharmaGrowth": 39.0, "pharmaShare": 53.2,
    "computerShare": 60,
    # SILC 2025, income reference year 2024. Real median is in 2019 prices.
    "incomeYear": 2024, "householdMedian": 61666, "realHouseholdMedian": 51624,
    "realHouseholdGrowth": 2.4, "equivalisedMedian": 31767, "housingBurden": 26.6,
}


def streak(incomes, end):
    """Consecutive observations through end, inclusive. Stop at a gap."""
    year = end
    while year in incomes and incomes[year] >= TARGET:
        year -= 1
    return {"streakStart": year + 1 if year < end else None, "streakYears": end - year}


def build_ireland():
    archive = {code: indicator(code) for code in [*INPUTS, "NY.GDP.MKTP.CD", *STRUCTURE.values()]}
    tables = [archive[code][0] for code in INPUTS]
    years = range(FIRST, LAST + 1)
    values = {y: factors(tables, ISO, y) for y in years}
    incomes = {y: v["income"] for y, v in values.items()}
    event = summarize(incomes)
    published = read(EDITION / "paths.json")["countries"][ISO]
    if any(published[k] != value for k, value in event.items()):
        raise ValueError("Ireland differs from paths.json. Check the WDI vintage.")
    meta = {k: v for k, v in event.items() if k != "series"}
    meta.update(iso3=ISO, **streak(incomes, LAST))
    series = []
    for year, level in values.items():
        key = ISO, year
        gdp = archive["NY.GDP.MKTP.CD"][0][key] / archive["SP.POP.TOTL"][0][key]
        series.append({
            "year": year, "gni": round(level["income"], 2), "gdp": round(gdp, 2),
            "fx": level["fx"], "nfi": level["nfi"] * 100, "localGni": round(level["localPc"], 2),
            **{name: archive[code][0].get(key) for name, code in STRUCTURE.items()},
        })
    comparisons = [{"from": start, "to": end, **changes(values[start], values[end])}
                   for start, end in [(2008, 2009), (2014, 2015), (2015, 2016), (2016, 2025), (2024, 2025)]]
    return {
        "meta": meta, "series": series, "comparisons": comparisons,
        "facts": FACTS, "sources": SOURCES, "wdi": {k: v[1] for k, v in archive.items()},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = build_ireland()
    if args.check:
        if result != read(OUTPUT):
            raise SystemExit("Ireland edition no longer matches the archive or transcribed releases.")
    else:
        OUTPUT.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False, separators=(",", ":")),
                          encoding="utf-8")
    print(result["meta"])
