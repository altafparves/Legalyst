"""Guards for LLM defaults that broke in production-like testing (see docs/testing/bug-log.md)."""
from app.config import Settings

RETIRED_MODELS = {"gemini-2.5-flash", "gemini-2.5-flash-lite"}
GEMINI_MIN_DEADLINE_SECONDS = 10.0


def _clean_env(monkeypatch):
    for key in ("GEMINI_CHAT_MODEL", "GEMINI_FALLBACK_MODEL", "LLM_TIMEOUT_SECONDS"):
        monkeypatch.delenv(key, raising=False)


def test_default_models_are_not_retired(monkeypatch):
    _clean_env(monkeypatch)
    s = Settings()
    assert s.gemini_chat_model not in RETIRED_MODELS
    assert s.gemini_fallback_model not in RETIRED_MODELS


def test_default_llm_timeout_meets_gemini_minimum_deadline(monkeypatch):
    _clean_env(monkeypatch)
    assert Settings().llm_timeout_seconds >= GEMINI_MIN_DEADLINE_SECONDS
