"""Unit tests for shared Gemini embeddings service and profiler integration."""

from __future__ import annotations

import math
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from app.services import embeddings, profiler


def test_embed_query_returns_none_without_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    assert embeddings.embed_query("warung pecel lele") is None


def test_embed_texts_normalizes_and_retries_on_429(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_EMBED_MODEL", "gemini-embedding-001")
    monkeypatch.setenv("GEMINI_EMBED_DIM", "4")

    mock_client = MagicMock()
    mock_response = SimpleNamespace(
        embeddings=[SimpleNamespace(values=[3.0, 4.0, 0.0, 0.0])]
    )
    mock_client.models.embed_content.side_effect = [
        RuntimeError("429 RESOURCE_EXHAUSTED"),
        mock_response,
    ]

    with (
        patch("google.genai.Client", return_value=mock_client),
        patch("app.services.embeddings.time.sleep") as mock_sleep,
    ):
        result = embeddings.embed_texts(["warung makan"], task_type="RETRIEVAL_QUERY")

    assert len(result) == 1
    assert result[0] == pytest.approx([0.6, 0.8, 0.0, 0.0])
    assert math.isclose(math.sqrt(sum(x * x for x in result[0])), 1.0)
    mock_sleep.assert_called_once_with(1)


def test_match_kbli_falls_back_when_embed_query_returns_none(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    candidates = profiler.match_kbli("usaha warung makan dan minuman")
    assert len(candidates) == 3
    assert all(c.kode and c.judul for c in candidates)