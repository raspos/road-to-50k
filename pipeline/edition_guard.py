"""Guard the reviewed edition and produce a review-only comparison on monthly runs."""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCK = ROOT / "data" / "edition-001.lock.json"
DB = ROOT / "data" / "processed" / "road_to_50k_data.json"


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def snapshot():
    data = read(DB)
    files = sorted((ROOT / "data" / "raw").glob("*.json"))
    return {
        "edition": "001", "seconds": 278,
        "source_dates": {key: value["last_updated"] for key, value in data["metadata"]["sources"].items()},
        "source_hashes": {path.name: hashlib.sha256(path.read_bytes().replace(b"\r\n", b"\n")).hexdigest() for path in files},
        "gni": {iso: data["race"]["countries"][iso]["latest_gni_pc"] for iso in data["default_peers"]},
        "peer_review": data["peer_review"]["totals"],
        "base": data["simulator"]["base_values"],
        "bok": data["hero"]["bok_ecos_comparison"]["series"],
        "assumptions": read(ROOT / "web/public/edition/outlook.json"),
        "publication": hashlib.sha256((ROOT/"web/approved.json").read_bytes().replace(b"\r\n",b"\n")).hexdigest(),
    }


def diff(old, new, key=""):
    if isinstance(old,dict) and isinstance(new,dict):
        return [item for k in sorted(set(old) | set(new)) for item in diff(old.get(k),new.get(k),key+"/"+k)]
    return [] if old == new else [dict(field=key, before=old, after=new)]


def main(mode):
    now = snapshot()
    if mode == "prepare-editorial-review":
        LOCK.write_text(json.dumps(now,indent=2,ensure_ascii=False,allow_nan=False)+"\n",encoding="utf8",newline="\n")
        return
    changes = diff(read(LOCK),now)
    if mode == "monthly":
        target=ROOT/"artifacts/data-review"
        target.mkdir(parents=True,exist_ok=True)
        report={"edition":"001","status":"기자 검토 대기","changes":changes,
                "collected":read(DB)["metadata"]["processed_at"],"as_of":now["source_dates"]}
        (target/"diff.json").write_text(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False),encoding="utf8")
        print("Candidate changes",len(changes))
    elif mode != "verify" or changes:
        raise RuntimeError("Unapproved data changes: "+str([r["field"] for r in changes][:15]))


if __name__ == "__main__":
    main(sys.argv[1])
