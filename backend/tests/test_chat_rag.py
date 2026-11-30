"""Unit tests for Grounded RAG Compliance Q&A service (#87, #63 Phase 5)."""

from __future__ import annotations

import json
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import compliance

client = TestClient(app)


def test_chat_ask_grounded_gemini_synthesis_with_citations(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")

    mock_chunks = [
        {
            "obligation_id": "OSS-001",
            "content": "Pelaku usaha mikro wajib memiliki NIB melalui sistem OSS-RBA.",
            "source_article": "PP No. 5 Tahun 2021 Pasal 12 ayat (1)",
            "source_url": "https://peraturan.bpk.go.id/Details/161835/pp-no-5-tahun-2021",
        }
    ]

    def fake_gemini_json(system_prompt: str, user_prompt: str, **kwargs) -> str:
        if "DILARANG mengarang pasal" not in system_prompt:
            return json.dumps({"items": {}})
        return json.dumps(
            {
                "answer": (
                    "Pelaku usaha mikro wajib mengurus Nomor Induk Berusaha (NIB) melalui "
                    "sistem OSS-RBA sesuai PP No. 5 Tahun 2021 Pasal 12 ayat (1) [OSS-001]."
                ),
                "cited_obligation_ids": ["OSS-001"],
            }
        )

    with (
        patch.object(
            compliance, "_retrieve_regulation_chunks", return_value=mock_chunks
        ),
        patch.object(compliance, "_call_gemini_json", side_effect=fake_gemini_json),
    ):
        res = client.post(
            "/api/v1/chat/ask",
            json={
                "question": "Apa syarat izin dasar untuk usaha keripik pisang mikro?",
                "kbli_code": "10794",
            },
        )

    assert res.status_code == 200
    body = res.json()
    assert "10794" in body["answer"]
    assert "PP No. 5 Tahun 2021" in body["answer"]
    assert len(body["citations"]) == 1
    assert body["citations"][0]["obligation_id"] == "OSS-001"
    assert (
        body["citations"][0]["source_article"]
        == "PP No. 5 Tahun 2021 Pasal 12 ayat (1)"
    )
    assert body["citations"][0]["source_url"].startswith("https://")
    assert body["disclaimer"]


def test_chat_ask_deterministic_fallback_without_api_keys(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)

    res = client.post(
        "/api/v1/chat/ask",
        json={
            "question": "Apa kewajiban perizinan berusaha untuk industri keripik?",
            "kbli_code": "10794",
        },
    )

    assert res.status_code == 200
    body = res.json()
    assert "10794" in body["answer"]
    assert len(body["citations"]) > 0
    for cit in body["citations"]:
        assert cit["obligation_id"]
        assert cit["source_article"]
        assert cit["source_url"].startswith("https://")


ID_PATTERN = r"\b(?:OSS|PIRT|HALAL|SPT)-\d{3}\b"


def _pool(*ids: str) -> dict[str, dict[str, str]]:
    return {i: {"obligation_id": i, "content": f"isi {i}", "source_article": "a", "source_url": "https://x"} for i in ids}


def test_diverse_context_covers_all_tracks() -> None:
    pool = _pool("HALAL-001", "HALAL-002", "HALAL-003", "HALAL-004", "HALAL-005", "HALAL-006", "OSS-004", "PIRT-001")
    ctx = compliance._select_diverse_context(pool)
    tracks = {c["obligation_id"].split("-")[0] for c in ctx}
    assert tracks == {"HALAL", "OSS", "PIRT"}
    assert len(ctx) <= 8
    assert [c["obligation_id"].split("-")[0] for c in ctx][0] == "OSS"  # OSS first


def test_strip_obligation_ids() -> None:
    assert compliance._strip_obligation_ids("Wajib [HALAL-001] dan OSS-004 ya") == "Wajib dan ya"


def test_dedupe_citations_by_article_and_url() -> None:
    from app.schemas import ChatCitation

    cits = [
        ChatCitation(obligation_id="HALAL-001", source_article="UU 33/2014", source_url="https://u"),
        ChatCitation(obligation_id="HALAL-002", source_article="UU 33/2014", source_url="https://u"),
        ChatCitation(obligation_id="OSS-004", source_article="PP 28/2025", source_url="https://v"),
    ]
    assert [c.obligation_id for c in compliance._dedupe_citations(cits)] == ["HALAL-001", "OSS-004"]


def test_chat_answer_has_no_ids_and_deduped_citations(monkeypatch: pytest.MonkeyPatch) -> None:
    import re

    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")
    chunks = [
        {"obligation_id": f"HALAL-00{n}", "content": "halal", "source_article": "UU No. 33 Tahun 2014", "source_url": "https://halal.example/uu"}
        for n in (1, 2, 3)
    ]
    answer = json.dumps(
        {"answer": "Wajib bersertifikat halal [HALAL-001] dan NIB (OSS-004).", "cited_obligation_ids": ["HALAL-001", "HALAL-002", "HALAL-003"]}
    )
    with (
        patch.object(compliance, "_retrieve_regulation_chunks", return_value=chunks),
        patch.object(compliance, "_call_gemini_json", return_value=answer),
    ):
        body = client.post(
            "/api/v1/chat/ask",
            json={"question": "apa saja izin warung makan nasi padang", "kbli_code": "56101"},
        ).json()
    assert not re.search(ID_PATTERN, body["answer"])
    keys = [(c["source_article"], c["source_url"]) for c in body["citations"]]
    assert len(keys) == len(set(keys))


def test_chat_fallback_without_llm_groups_by_track_without_ids(monkeypatch: pytest.MonkeyPatch) -> None:
    import re

    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    body = client.post(
        "/api/v1/chat/ask",
        json={"question": "apa saja izin warung makan nasi padang", "kbli_code": "56101"},
    ).json()
    assert not re.search(ID_PATTERN, body["answer"])
    assert "Perizinan usaha" in body["answer"] and "halal" in body["answer"].lower()
    keys = [(c["source_article"], c["source_url"]) for c in body["citations"]]
    assert len(keys) == len(set(keys)) and keys


def test_chat_fallback_empty_pool() -> None:
    from app.schemas import ChecklistResponse

    empty = ChecklistResponse(kbli_code="10794", kbli_title="x", business_scale="mikro", risk_tier="rendah", obligations=[], tracks={})
    out = compliance._build_deterministic_chat_fallback(checklist=empty)
    assert "Belum ditemukan" in out.answer and out.citations == []


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("Perizinan:\n[OSS-001] Daftar NIB", "Perizinan:\nDaftar NIB"),
        ("- Halal\n\nOSS-004 adalah izin", "- Halal\n\nadalah izin"),
        ("Lihat [OSS-001, OSS-002] ya.", "Lihat ya."),
        ("(lihat OSS-004 dan HALAL-001)", "(lihat dan)"),
        ("HALAL-001/HALAL-002 berlaku", "berlaku"),
        ("Pajak: (SPT-001; SPT-002)", "Pajak:"),
        ("Sesuai OSS-RBA dan Pasal 130", "Sesuai OSS-RBA dan Pasal 130"),
    ],
)
def test_strip_obligation_ids_keeps_layout(raw: str, expected: str) -> None:
    assert compliance._strip_obligation_ids(raw) == expected


def test_derive_title_never_contains_obligation_id() -> None:
    long_text = "Mendaftarkan dan memperoleh Nomor Induk Berusaha melalui Sistem OSS-RBA sebagai identitas pelaku usaha."
    title = compliance._derive_title("OSS-001", "OSS", long_text)
    assert "OSS-001" not in title and len(title) <= 80


def test_first_sentence_does_not_cut_at_abbreviations() -> None:
    from app.services.compliance import _first_sentence

    text = "Wajib NIB sesuai PP No. 28 Tahun 2025 Pasal 131. Kemudian isi SPPL."
    assert _first_sentence(text) == "Wajib NIB sesuai PP No. 28 Tahun 2025 Pasal 131"


def test_answer_empty_after_id_stripping_uses_fallback(monkeypatch) -> None:
    import json
    from unittest.mock import patch

    from fastapi.testclient import TestClient

    from app.main import app
    from app.services import compliance

    monkeypatch.setenv("GEMINI_API_KEY", "fake")
    compliance.clear_checklist_cache()
    with patch.object(
        compliance,
        "_generate_grounded_json",
        return_value={"answer": "[OSS-001]", "cited_obligation_ids": ["OSS-001"]},
    ):
        res = TestClient(app).post(
            "/api/v1/chat/ask",
            json={"question": "Apa syarat NIB?", "kbli_code": "56101"},
        )
    body = res.json()
    assert res.status_code == 200
    assert "OSS-001" not in body["answer"]
    assert "hal-hal utama" in body["answer"]  # grouped fallback, not an empty shell
    assert json.dumps(body["citations"])


def test_generate_checklist_rolls_back_when_obligation_query_fails() -> None:
    from unittest.mock import MagicMock

    from app.services import compliance

    db = MagicMock()
    db.query.side_effect = RuntimeError("column obligations.title does not exist")
    compliance.clear_checklist_cache()
    res = compliance.generate_checklist(db, "56101")
    db.rollback.assert_called_once()
    assert res.obligations  # CSV fallback still answers
