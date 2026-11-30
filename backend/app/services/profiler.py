"""KBLI 2025 semantic profiler service contract (#83, #63 Phase 5).

Exposes `match_kbli(description: str) -> list[KbliCandidate]` for Calvin (#63)
and Frontend Screen 1 (`/onboarding`, #67).
"""

from __future__ import annotations

from functools import lru_cache
import re
from pathlib import Path

from app.schemas import KbliCandidate
from app.services.embeddings import embed_query
from app.services.kbli import KbliEntry, load_kbli_catalog

REPO_ROOT = Path(__file__).resolve().parents[3]
VECTORS_PATH = REPO_ROOT / "data" / "kbli_vectors.npy"

_STOPWORDS_ID = {
    "saya",
    "kami",
    "usaha",
    "bisnis",
    "jualan",
    "menjual",
    "jual",
    "buka",
    "di",
    "ke",
    "dari",
    "dan",
    "atau",
    "yang",
    "untuk",
    "dengan",
    "pada",
    "secara",
    "skala",
    "mikro",
    "kecil",
    "rumahan",
    "rumah",
}


@lru_cache(maxsize=1)
def _load_cached_vectors():
    import numpy as np

    return np.load(VECTORS_PATH)


# Keyword matching cannot judge meaning, so it must never look like a confident match.
# The UI treats scores below 0.5 as "not sure" and sends the user to manual search.
LEXICAL_MAX_SCORE = 0.45


def _lexical_fallback(description: str, entries: list[KbliEntry]) -> list[KbliCandidate]:
    """Keyword fallback used when no embedding is available (no key, quota, or network)."""
    import math

    raw_tokens = set(re.findall(r"\w+", description.lower()))
    tokens = (raw_tokens - _STOPWORDS_ID) or raw_tokens
    entry_tokens = [
        (
            entry,
            set(re.findall(r"\w+", f"{entry.judul} {entry.deskripsi}".lower())),
            set(re.findall(r"\w+", entry.judul.lower())),
        )
        for entry in entries
    ]
    # Rare words (e.g. "padang", "pecel") say more than common ones (e.g. "masakan", "usaha").
    n = max(len(entry_tokens), 1)
    idf = {
        t: math.log(1 + n / (1 + sum(1 for _, body, _ in entry_tokens if t in body)))
        for t in tokens
    }
    total = sum(idf.values()) or 1.0
    scored: list[tuple[float, KbliEntry]] = []
    for entry, body, title in entry_tokens:
        raw = sum(idf[t] for t in tokens & body) + 1.5 * sum(idf[t] for t in tokens & title)
        score = round(min(max(raw / (2.5 * total), 0.05), 1.0) * LEXICAL_MAX_SCORE, 2)
        scored.append((score, entry))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [
        KbliCandidate(
            kode=entry.kode,
            judul=entry.judul,
            deskripsi=entry.deskripsi,
            score=score,
            risk_tier=entry.default_risk_tier,
        )
        for score, entry in scored[:3]
    ]


def match_kbli(description: str) -> list[KbliCandidate]:
    """Return Top-3 KBLI 2025 candidates for a Bahasa Indonesia business description."""
    return match_kbli_with_mode(description)[0]


def match_kbli_with_mode(description: str) -> tuple[list[KbliCandidate], str]:
    """Like `match_kbli`, also returning "semantic" (embeddings) or "keyword" (fallback)."""
    catalog = load_kbli_catalog()
    entries = list(catalog.values())

    if VECTORS_PATH.exists():
        query_vec = embed_query(description)
        if query_vec is not None:
            try:
                import numpy as np

                vectors = _load_cached_vectors()
                if len(vectors) == len(entries):
                    q = np.asarray(query_vec, dtype="float32")
                    sims = vectors @ q / (
                        np.linalg.norm(vectors, axis=1) * max(float(np.linalg.norm(q)), 1e-12)
                    )
                    top_idx = sims.argsort()[::-1][:3]
                    return [
                        KbliCandidate(
                            kode=entries[int(i)].kode,
                            judul=entries[int(i)].judul,
                            deskripsi=entries[int(i)].deskripsi,
                            score=round(max(min(float(sims[int(i)]), 1.0), 0.0), 2),
                            risk_tier=entries[int(i)].default_risk_tier,
                        )
                        for i in top_idx
                    ], "semantic"
            except Exception:
                pass

    return _lexical_fallback(description, entries), "keyword"



def search_kbli(query: str, limit: int = 20) -> list[KbliCandidate]:
    """Search the KBLI 2025 codebook by code prefix or keyword (manual override, FR 3).

    Digit queries match code prefixes. Text queries require every token to appear in
    the title or description; title hits rank first. Empty queries return the first
    entries by code so the UI can show an initial list.
    """
    q = query.strip().lower()
    entries = sorted(load_kbli_catalog().values(), key=lambda e: e.kode)

    if not q:
        matched = entries
    elif q.isdigit():
        matched = [e for e in entries if e.kode.startswith(q)]
    else:
        tokens = re.findall(r"\w+", q)
        ranked: list[tuple[int, KbliEntry]] = []
        for entry in entries:
            title = entry.judul.lower()
            haystack = f"{title} {entry.deskripsi.lower()}"
            if tokens and all(t in haystack for t in tokens):
                ranked.append((sum(t in title for t in tokens), entry))
        ranked.sort(key=lambda item: (-item[0], item[1].kode))
        matched = [entry for _, entry in ranked]

    return [
        KbliCandidate(
            kode=e.kode,
            judul=e.judul,
            deskripsi=e.deskripsi,
            score=1.0,
            risk_tier=e.default_risk_tier,
        )
        for e in matched[:limit]
    ]
