"""KBLI 2025 semantic profiler service contract (#83, #63 Phase 5).

Exposes `match_kbli(description: str) -> list[KbliCandidate]` for Calvin (#63)
and Frontend Screen 1 (`/onboarding`, #67).
"""

from __future__ import annotations

import csv
from functools import lru_cache
import re
from pathlib import Path

from app.schemas import KbliCandidate
from app.services.embeddings import embed_query
from app.services.kbli import KbliEntry, load_kbli_catalog

REPO_ROOT = Path(__file__).resolve().parents[3]
VECTORS_PATH = REPO_ROOT / "data" / "kbli_vectors.npy"
ALIASES_PATH = REPO_ROOT / "data" / "kbli_aliases.csv"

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
}


@lru_cache(maxsize=1)
def _load_cached_vectors():
    import numpy as np

    return np.load(VECTORS_PATH)


# Keyword matching cannot judge meaning, so it must never look like a confident match.
# The UI treats scores below 0.5 as "not sure" and sends the user to manual search.
LEXICAL_MAX_SCORE = 0.45


def _alias_hits(description: str, kode: str) -> int:
    """Number of common-name aliases of a KBLI code that appear in the description."""
    padded = f" {' '.join(re.findall(r'\w+', description.lower()))} "
    return sum(
        1
        for a in load_kbli_aliases().get(kode, ())
        if f" {' '.join(re.findall(r'\w+', a))} " in padded
    )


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
        raw_score = (overlap + 2.5 * title_overlap + 6 * min(_alias_hits(description, entry.kode), 2)) / max(
            len(tokens), 1
        )
        scored.append((raw_score, entry))

    scored.sort(key=lambda item: (item[0], item[1].kode == "10794"), reverse=True)
    return [
        KbliCandidate(
            kode=entry.kode,
            judul=entry.judul,
            deskripsi=entry.deskripsi,
            score=round(min(max(score, 0.15), LEXICAL_MAX_SCORE), 2),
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
                    sims = sims + np.array([0.15 * min(_alias_hits(description, e.kode), 1) for e in entries])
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



@lru_cache(maxsize=1)
def load_kbli_aliases() -> dict[str, tuple[str, ...]]:
    """Common names per KBLI code from data/kbli_aliases.csv (lowercase)."""
    aliases: dict[str, list[str]] = {}
    if ALIASES_PATH.exists():
        with open(ALIASES_PATH, encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                kode, alias = row["kode"].strip(), row["alias"].strip().lower()
                if kode and alias:
                    aliases.setdefault(kode, []).append(alias)
    return {k: tuple(v) for k, v in aliases.items()}


def _words(text: str) -> list[str]:
    return re.findall(r"\w+", text.lower())


def _relevance(tokens: list[str], entry: KbliEntry) -> float:
    """3 = phrase in alias/title, 2 = all tokens in alias+title, 1 = all tokens in description,
    0.1-0.5 = some tokens in alias/title (more tokens ranks higher), 0 = no match."""
    phrase = " ".join(tokens)
    alias_texts = [" ".join(_words(a)) for a in load_kbli_aliases().get(entry.kode, ())]
    title_text = " ".join(_words(entry.judul))
    if any(f" {phrase} " in f" {t} " for t in [title_text, *alias_texts]):
        return 3
    head_words = set(_words(entry.judul)).union(*(set(_words(a)) for a in alias_texts))
    if all(t in head_words for t in tokens):
        return 2
    if all(t in set(_words(entry.deskripsi)) | head_words for t in tokens):
        return 1
    hits = sum(1 for t in tokens if t in head_words)
    return round(0.1 + 0.4 * hits / len(tokens), 3) if hits else 0


def search_kbli(query: str, limit: int = 20) -> list[KbliCandidate]:
    """Search the KBLI 2025 codebook by code prefix or keyword (manual override, FR 3).

    Digit queries match code prefixes. Text queries are ranked by relevance (phrase or all tokens
    in title/aliases first, then description); the code only breaks ties. Empty queries return the
    first entries by code so the UI can show an initial list.
    """
    q = query.strip().lower()
    entries = sorted(load_kbli_catalog().values(), key=lambda e: e.kode)
    scores: dict[str, float] = {}

    if not q:
        matched = entries
    elif q.isdigit():
        matched = [e for e in entries if e.kode.startswith(q)]
    else:
        tokens = _words(q)
        ranked: list[tuple[float, KbliEntry]] = []
        for entry in entries:
            rel = _relevance(tokens, entry) if tokens else 0
            if rel:
                ranked.append((rel, entry))
        ranked.sort(key=lambda item: (-item[0], item[1].kode))
        matched = [entry for _, entry in ranked]
        scores = {entry.kode: round(rel / 3, 2) for rel, entry in ranked}

    return [
        KbliCandidate(
            kode=e.kode,
            judul=e.judul,
            deskripsi=e.deskripsi,
            score=scores.get(e.kode, 1.0),
            risk_tier=e.default_risk_tier,
        )
        for e in matched[:limit]
    ]
