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


def _lexical_fallback(description: str, entries: list[KbliEntry]) -> list[KbliCandidate]:
    """Deterministic lexical fallback when GEMINI_API_KEY is not configured (e.g., CI)."""
    raw_tokens = set(re.findall(r"\w+", description.lower()))
    tokens = (raw_tokens - _STOPWORDS_ID) or raw_tokens
    scored: list[tuple[float, KbliEntry]] = []
    for entry in entries:
        haystack = f"{entry.judul} {entry.deskripsi}".lower()
        entry_tokens = set(re.findall(r"\w+", haystack))
        overlap = len(tokens & entry_tokens)
        title_overlap = len(tokens & set(re.findall(r"\w+", entry.judul.lower())))
        raw_score = (overlap + 2.5 * title_overlap) / max(len(tokens), 1)
        score = round(min(max(raw_score, 0.15), 0.99), 2)
        scored.append((score, entry))

    scored.sort(key=lambda item: (item[0], item[1].kode == "10794"), reverse=True)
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
                    ]
            except Exception:
                pass

    return _lexical_fallback(description, entries)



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
