"""Tests for GET /api/v1/kbli (manual KBLI override search, #67)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_kbli_search_by_code_prefix() -> None:
    res = client.get("/api/v1/kbli", params={"q": "10794"})
    assert res.status_code == 200
    body = res.json()
    assert [c["kode"] for c in body] == ["10794"]
    assert body[0]["judul"]
    assert body[0]["risk_tier"] in {"rendah", "menengah rendah", "menengah tinggi", "tinggi"}


def test_kbli_search_by_keyword() -> None:
    res = client.get("/api/v1/kbli", params={"q": "keripik"})
    assert res.status_code == 200
    codes = [c["kode"] for c in res.json()]
    assert "10794" in codes


def test_kbli_search_empty_query_respects_limit() -> None:
    res = client.get("/api/v1/kbli", params={"limit": 5})
    assert res.status_code == 200
    assert len(res.json()) == 5


def test_kbli_search_no_match_and_validation() -> None:
    res = client.get("/api/v1/kbli", params={"q": "zzzxqj"})
    assert res.status_code == 200
    assert res.json() == []
    assert client.get("/api/v1/kbli", params={"limit": 0}).status_code == 422
