from __future__ import annotations

import json
import math
import re
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import compliance, embeddings

client = TestClient(app)


def test_embeddings_l2_normalized_and_missing_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "fake-ci-gemini-key")
    monkeypatch.setenv("GEMINI_EMBED_DIM", "1536")

    raw_vec = [float((i % 7) + 1) for i in range(1536)]

    class FakeModels:
        def embed_content(
            self, *, model: str, contents: list[str], config: object
        ) -> object:
            return SimpleNamespace(embeddings=[SimpleNamespace(values=raw_vec)])

    class FakeClient:
        def __init__(self, *, api_key: str) -> None:
            self.models = FakeModels()

    with patch("google.genai.Client", FakeClient):
        vectors = embeddings.embed_texts(["Usaha produksi keripik pisang rumahan"])

    assert vectors is not None
    assert len(vectors) == 1
    assert len(vectors[0]) == 1536
    norm = math.sqrt(sum(v * v for v in vectors[0]))
    assert math.isclose(norm, 1.0, rel_tol=1e-5)

    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    assert embeddings.embed_query("Usaha produksi keripik pisang rumahan") is None


def test_profiler_match_returns_top3_valid_candidates(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    res = client.post(
        "/api/v1/profiler/match",
        json={
            "description": "Saya memproduksi keripik pisang aneka rasa di dapur rumah."
        },
    )

    assert res.status_code == 200
    candidates = res.json()["candidates"]
    assert len(candidates) == 3

    valid_tiers = {"rendah", "menengah rendah", "menengah tinggi", "tinggi"}
    for cand in candidates:
        assert re.match("\\d{5}$", cand["kode"])
        assert 0.0 <= cand["score"] <= 1.0
        assert cand["risk_tier"] in valid_tiers


def test_chat_ask_grounded_rag_with_mocked_retrieval_and_llm(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "fake-ci-gemini-key")
    compliance.clear_checklist_cache()

    mock_chunks = [
        {
            "obligation_id": "OSS-001",
            "content": "Pelaku usaha mikro wajib memiliki NIB melalui sistem OSS-RBA.",
            "source_article": "PP No. 5 Tahun 2021 Pasal 12 ayat (1)",
            "source_url": "https://peraturan.bpk.go.id/Details/161835/pp-no-5-tahun-2021",
        }
    ]

    def fake_gemini(system_prompt: str, user_prompt: str, **kwargs: object) -> str:
        if "DILARANG mengarang pasal" not in system_prompt:
            return json.dumps({"items": {}})
        return json.dumps(
            {
                "answer": "Pelaku usaha mikro wajib mengurus NIB [OSS-001].",
                "cited_obligation_ids": ["OSS-001"],
            }
        )

    with (
        patch.object(
            compliance, "_retrieve_regulation_chunks", return_value=mock_chunks
        ),
        patch.object(compliance, "_call_gemini_json", side_effect=fake_gemini),
    ):
        res = client.post(
            "/api/v1/chat/ask",
            json={
                "question": "Apa syarat izin usaha dasar keripik pisang?",
                "kbli_code": "10794",
            },
        )

    assert res.status_code == 200
    body = res.json()
    assert body["answer"].strip()
    assert len(body["citations"]) == 1
    citation = body["citations"][0]
    assert citation["obligation_id"] == "OSS-001"
    assert citation["source_article"] == "PP No. 5 Tahun 2021 Pasal 12 ayat (1)"
    assert citation["source_url"].startswith("https://")
    assert body["disclaimer"].strip()


def test_llm_timeout_and_failure_falls_back_cleanly(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "fake-ci-gemini-key")
    monkeypatch.setenv("OPENROUTER_API_KEY", "fake-ci-openrouter-key")
    compliance.clear_checklist_cache()

    def raise_timeout(*args: object, **kwargs: object) -> str:
        raise TimeoutError("Upstream LLM request timed out")

    def fake_fallback(system_prompt: str, user_prompt: str, **kwargs: object) -> str:
        if "DILARANG mengarang pasal" not in system_prompt:
            return json.dumps({"items": {}})
        return json.dumps(
            {
                "answer": "Kewajiban dasar NIB tetap berlaku sesuai OSS-001.",
                "cited_obligation_ids": ["OSS-001"],
            }
        )

    with (
        patch.object(compliance, "_call_gemini_json", side_effect=raise_timeout),
        patch.object(compliance, "_call_openrouter_json", side_effect=fake_fallback),
    ):
        res_secondary = client.post(
            "/api/v1/chat/ask",
            json={
                "question": "Apakah usaha mikro wajib punya NIB?",
                "kbli_code": "10794",
            },
        )

    assert res_secondary.status_code == 200
    answer = res_secondary.json()["answer"]
    assert "Kewajiban dasar NIB tetap berlaku" in answer  # fallback provider answered
    assert "OSS-001" not in answer  # internal IDs are stripped

    compliance.clear_checklist_cache()
    with (
        patch.object(compliance, "_call_gemini_json", side_effect=raise_timeout),
        patch.object(compliance, "_call_openrouter_json", side_effect=raise_timeout),
    ):
        res_det = client.post(
            "/api/v1/chat/ask",
            json={
                "question": "Apakah usaha mikro wajib punya NIB?",
                "kbli_code": "10794",
            },
        )

    assert res_det.status_code == 200
    det_body = res_det.json()
    assert det_body["answer"].strip()
    assert len(det_body["citations"]) > 0


def test_match_kbli_lexical_rumah_makan_padang(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import profiler

    monkeypatch.setattr(profiler, "VECTORS_PATH", profiler.VECTORS_PATH.with_name("missing.npy"))
    top = profiler.match_kbli("Saya buka rumah makan Padang")
    assert top[0].kode == "56101"


def test_match_kbli_alias_boost_lifts_semantic_candidate(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    import numpy as np

    from app.services import profiler
    from app.services.kbli import load_kbli_catalog

    entries = list(load_kbli_catalog().values())
    idx = {e.kode: i for i, e in enumerate(entries)}
    vectors = np.zeros((len(entries), 2), dtype="float32")
    vectors[:, 1] = 1.0  # orthogonal to the query vector
    vectors[idx["10112"]] = [1.0, 0.0]  # best cosine for the query vector
    vectors[idx["56101"]] = [0.9, 0.436]  # slightly lower cosine; alias should lift it to rank 1

    monkeypatch.setattr(profiler, "_load_cached_vectors", lambda: vectors)
    monkeypatch.setattr(profiler, "embed_query", lambda _q: [1.0, 0.0])
    fake = tmp_path / "vectors.npy"
    fake.touch()
    monkeypatch.setattr(profiler, "VECTORS_PATH", fake)

    top = profiler.match_kbli("usaha warteg di pinggir jalan")
    assert top[0].kode == "56101"
