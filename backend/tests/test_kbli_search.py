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


def _kodes(q: str) -> list[str]:
    res = client.get("/api/v1/kbli", params={"q": q})
    assert res.status_code == 200
    return [c["kode"] for c in res.json()]


def test_rumah_makan_ranks_56101_first() -> None:
    assert _kodes("rumah makan")[0] == "56101"


def test_rumah_makan_padang_and_warteg_alias() -> None:
    assert _kodes("rumah makan padang")[0] == "56101"
    assert _kodes("warteg")[0] == "56101"


def test_rumah_potong_babi_still_10112() -> None:
    assert _kodes("rumah potong babi")[0] == "10112"


def test_query_normalisation() -> None:
    assert _kodes("  Rumah  MAKAN!! ") == _kodes("rumah makan")


def test_digit_query_ignores_aliases() -> None:
    assert _kodes("56101") == ["56101"]


def test_partial_match_falls_back_when_extra_words() -> None:
    assert _kodes("rumah makan sunda")[0] == "56101"
    assert _kodes("warteg tegal")[0] == "56101"
    assert _kodes("kafe kopi susu")[0] == "56303"
    assert _kodes("zzzxqj rumah makan")[0] == "56101"


def test_lexical_matcher_gets_every_eval_row_top1(monkeypatch) -> None:
    import csv
    from pathlib import Path

    from app.services import profiler

    monkeypatch.setattr(
        profiler, "VECTORS_PATH", profiler.VECTORS_PATH.with_name("missing.npy")
    )
    path = Path(__file__).resolve().parents[2] / "data" / "kbli_eval.csv"
    misses = []
    with open(path, encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            top = profiler.match_kbli(row["description"])[0].kode
            if top != row["expected_kode"].strip():
                misses.append((row["description"][:50], row["expected_kode"], top))
    assert misses == []
