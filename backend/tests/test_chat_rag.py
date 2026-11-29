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
