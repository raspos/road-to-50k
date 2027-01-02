import json
import math
from pathlib import Path

import pytest

from pipeline import process_data
from pipeline.edition_guard import DB, ROOT, main, read
from pipeline.peer_review import build_review


def test_release_matches_locked_raw_and_manifest():
    main("verify")


def test_rebuild_matches_all_downloaded_fields(tmp_path,monkeypatch):
    db=read(DB)
    for name in ["PROC_DIR","WEB_DATA_DIR"]:
        path=tmp_path/name
        path.mkdir()
        monkeypatch.setattr(process_data,name,path)
    process_data.main()
    for name in ["PROC_DIR","WEB_DATA_DIR"]:
        other=read(tmp_path/name/DB.name)
        # Processing date is not a publication date.
        assert other["metadata"]["processed_at"].endswith("Z")
        other["metadata"]["processed_at"]=db["metadata"]["processed_at"]
        assert db==other


def test_missing_year_does_not_count_as_falling_below_threshold():
    data={"X":{2000:49999.6,2001:50000,**{y:50001 for y in range(2002,2012) if y!=2008}}}
    result=build_review(["X"],data,{"NY.GNP.MKTP.CD":{"last_updated":"2026-12-16"}})
    assert result["countries"]["X"]==dict(first=2001,exit=None,reentry=None,decade=None)
    assert result["totals"]["observed"]==result["totals"]["ever_below"]==0


def test_duplicate_year_stops_processing(tmp_path,monkeypatch):
    monkeypatch.setattr(process_data,"RAW_DIR",tmp_path)
    row=dict(date="2025",countryiso3code="KOR",value=52)
    (tmp_path/"wb_TEST.json").write_text(json.dumps({"records":[row,row]}),encoding="utf8")
    with pytest.raises(ValueError,match="Duplicate"):
        process_data.load_wb_indicator("TEST")


def test_domestic_and_international_are_distinct():
    data=read(DB)
    base=data["simulator"]["base_values"]
    domestic=data["hero"]["bok_ecos_comparison"]["series"]["2025"]
    assert base["gni_pc_usd"]==base["gni_usd"]/base["pop"]
    assert round(base["gni_pc_usd"])==36958
    assert round(domestic["gni_per_capita_usd_bok"])==36963
    assert domestic["fx_krw_usd"]==1422.22
    assert round(base["fx_krw_per_usd"],4)==1422.4408
    assert round(base["gni_krw"]/base["pop"]/domestic["fx_krw_usd"],1)==36963.4
    assert round(domestic["pgdi_per_capita_manwon"])==2918
    assert domestic["gni_per_capita_manwon"]==5257
    assert math.isclose(base["gni_krw"]-base["gdp_krw"],40388000000000,abs_tol=1)
