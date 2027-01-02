"""Negative controls: stale, altered and mixed-vintage inputs cannot silently promote."""
import json
from pathlib import Path
import pytest
from pipeline import edition_guard as guard


def test_monthly_variation_creates_evidence_but_cannot_pass_gate(tmp_path, monkeypatch):
    baseline={"gni":{"KOR":36957.672}, "source_dates":{"WDI":"2026-12-16"}}
    lock=tmp_path/"lock.json"
    lock.write_text(json.dumps(baseline))
    before=lock.read_bytes()
    monkeypatch.setattr(guard,"ROOT",tmp_path)
    monkeypatch.setattr(guard,"LOCK",lock)
    monkeypatch.setattr(guard,"snapshot",lambda:{"gni":{"KOR":1},"source_dates":{"WDI":"2027-01-01"}})
    guard.main("monthly")
    report=guard.read(tmp_path/"artifacts/data-review/diff.json")
    assert {v["field"] for v in report["changes"]}=={"/gni/KOR","/source_dates/WDI"}
    with pytest.raises(RuntimeError,match="Unapproved"):
        guard.main("verify")
    assert lock.read_bytes()==before


def test_workflow_has_no_scheduled_or_review_deployment():
    workflow=(guard.ROOT/".github/workflows/site.yml").read_text(encoding="utf8")
    collection,publish=workflow.split("  build-pages:")
    assert '0 3 15 * *' in collection
    assert "HEAD:refs/heads/data-review/" in collection
    assert "HEAD:refs/heads/main" not in collection and "actions/deploy" not in collection
    assert 'secrets.ECOS_API_KEY' in collection
    assert "python -m pipeline.edition_guard verify" in publish
    assert "needs.build-pages.result == 'success' && github.ref == 'refs/heads/main'" in publish
    assert "github.event_name == 'schedule'" not in publish
    assert 'aws s3' not in workflow and 'configure-aws-credentials' not in workflow
    assert 'audit-001.mjs --built' in guard.read(guard.ROOT/'web/package.json')['scripts']['build']
