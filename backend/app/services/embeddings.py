"""Shared Google Gemini embedding service (#63 Phase 5).

Provides `embed_texts` (batching, L2 normalization, 429 exponential backoff)
and `embed_query` (safe single-query wrapper returning None when unconfigured).
"""

from __future__ import annotations

import logging
import math
import os
import time

logger = logging.getLogger(__name__)


def _is_rate_limit_error(exc: Exception) -> bool:
    msg = str(exc).upper()
    return "429" in msg or "RESOURCE_EXHAUSTED" in msg or "RATE LIMIT" in msg


def embed_texts(
    texts: list[str],
    task_type: str = "RETRIEVAL_QUERY",
    batch_size: int = 20,
    pause: float = 0.5,
    max_retries: int = 5,
) -> list[list[float]]:
    """Embed texts using Google Gemini (`gemini-embedding-001`) with L2 normalization.

    Reads `GEMINI_API_KEY`, `GEMINI_EMBED_MODEL`, and `GEMINI_EMBED_DIM` from the
    environment at call time so test monkeypatching works reliably.
    """
    if not texts:
        return []

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")

    model = (
        os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-001").strip()
        or "gemini-embedding-001"
    )
    dim = int(os.environ.get("GEMINI_EMBED_DIM", "1536"))

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    all_vectors: list[list[float]] = []

    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]

        for attempt in range(max_retries + 1):
            try:
                res = client.models.embed_content(
                    model=model,
                    contents=batch,
                    config=types.EmbedContentConfig(
                        task_type=task_type,
                        output_dimensionality=dim,
                    ),
                )
                for emb in res.embeddings:
                    vec = [float(x) for x in emb.values]
                    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
                    all_vectors.append([x / norm for x in vec])
                break
            except Exception as exc:
                if _is_rate_limit_error(exc) and attempt < max_retries:
                    backoff = min(2**attempt, 30)
                    logger.warning(
                        "Gemini embedding rate-limited (attempt %d/%d); retrying in %ss",
                        attempt + 1,
                        max_retries,
                        backoff,
                    )
                    time.sleep(backoff)
                    continue
                raise

        if start + batch_size < len(texts) and pause > 0:
            time.sleep(pause)

    return all_vectors


def embed_query(text: str) -> list[float] | None:
    """Safely embed a single query string, returning None on missing key or API failure."""
    if not os.environ.get("GEMINI_API_KEY", "").strip():
        return None
    try:
        vectors = embed_texts([text], task_type="RETRIEVAL_QUERY")
        return vectors[0] if vectors else None
    except Exception as exc:
        logger.warning("embed_query failed, falling back: %s", exc)
        return None