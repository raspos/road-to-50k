import json

from pipeline.living_standards import SNAPSHOT, build_living


def test_edition_matches_all_original_observations():
    built = build_living()
    raw = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    for key, item in raw["indicators"].items():
        metadata, rows = item["response"]
        expected = {int(row["date"]): row["value"] for row in rows if row["value"] is not None}
        assert {row["year"]: row["value"] for row in built[key]["series"]} == expected
        assert built[key]["updated"] == metadata["lastupdated"]
        assert built[key]["code"] == rows[0]["indicator"]["id"]


def test_revision_and_missing_year(tmp_path):
    raw = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    rows = [r for r in raw["indicators"]["real"]["response"][1] if r["value"] is not None]
    latest, previous = rows[:2]
    latest["value"] += 10
    previous["value"] = None
    revised = tmp_path / "revised.json"
    revised.write_text(json.dumps(raw), encoding="utf-8")
    result = build_living(revised)["real"]["series"]
    assert result[-1] == {"year": int(latest["date"]), "value": latest["value"]}
    assert int(previous["date"]) not in {r["year"] for r in result}
