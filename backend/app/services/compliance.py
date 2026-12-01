"""Rule Engine & Grounded RAG Compliance Checklist + Q&A service (#83, #68, #63).

Enforces the Day 8 (Fri 28 Nov) data cutoff rule (#83):
Tracks (`OSS`, `PIRT`, `HALAL`, `SPT`) without ingested rows in `obligations`
return `track_status="coming_soon"` so the UI and RAG chat never hallucinate
missing regulations.

AI helpers (Gemini embeddings + Google AI Studio / OpenRouter grounded LLM
synthesis) are kept local to this module for #68 so Calvin's #86/#87 work stays
isolated and conflict-free.
"""

from __future__ import annotations

import csv
import hashlib
import json
import logging
import os
import re
import time
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Obligation, RegulationChunk
from app.schemas import (
    LEGAL_DISCLAIMER_ID,
    BusinessScale,
    ChatAskResponse,
    ChatCitation,
    ChecklistItem,
    ChecklistResponse,
    ObligationTrack,
    RiskTier,
    TrackChecklistGroup,
)
from app.services.embeddings import embed_query
from app.services.kbli import get_kbli_entry

logger = logging.getLogger(__name__)

REPO_ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = REPO_ROOT / "data"
ALL_TRACKS: tuple[ObligationTrack, ...] = ("OSS", "PIRT", "HALAL", "SPT")

_CHECKLIST_CACHE_TTL_SECONDS = 1800.0
_CHECKLIST_SYNTHESIS_CACHE: dict[str, tuple[float, dict[str, dict[str, str]]]] = {}


def clear_checklist_cache() -> None:
    """Clear the in-memory checklist synthesis TTL cache (used in tests)."""
    _CHECKLIST_SYNTHESIS_CACHE.clear()


def _load_fallback_csv_rows() -> list[dict[str, str]]:
    """Load all obligations_*.csv corpus files when DB obligations table is empty."""
    if not DATA_DIR.exists():
        return []
    rows: list[dict[str, str]] = []
    for csv_path in sorted(DATA_DIR.glob("obligations_*.csv")):
        with open(csv_path, encoding="utf-8", newline="") as f:
            rows.extend(csv.DictReader(f))
    return rows


def _scope_matches(kbli_scope: str, kbli_code: str) -> bool:
    scope = kbli_scope.strip().upper()
    if scope == "ALL":
        return True
    codes = {c.strip() for c in kbli_scope.split(",") if c.strip()}
    return kbli_code in codes


def _scale_matches(scope_scale: str, business_scale: BusinessScale) -> bool:
    raw = scope_scale.strip().lower()
    if not raw or raw == "all":
        return True
    scales = {s.strip() for s in raw.split(",") if s.strip()}
    return business_scale in scales


def _risk_tier_matches(kbli_scope: str, scope_risk: str, target_risk: RiskTier) -> bool:
    """Match obligation risk_tier against the KBLI's risk tier.

    Universal obligations (`kbli_scope == "ALL"`, e.g. KKPR, BPJS/WLKP, LKPM)
    apply across all risk tiers regardless of the CSV default `risk_tier` value.
    """
    if kbli_scope.strip().upper() == "ALL":
        return True
    raw = scope_risk.strip().lower()
    if not raw or raw == "all":
        return True
    tiers = {t.strip() for t in raw.split(",") if t.strip()}
    return target_risk.lower() in tiers


def _derive_title(obligation_id: str, track: str, requirement_text: str) -> str:
    first_sentence = requirement_text.split(".")[0].strip()
    if len(first_sentence) <= 75:
        return first_sentence
    cut = first_sentence[:60].rsplit(" ", 1)[0].rstrip(",;:")
    return f"{cut}…"


def _needs_manual_verification(notes: str | None, requirement_text: str) -> bool:
    text_blob = f"{notes or ''} {requirement_text}".lower()
    triggers = ("apabila", "jika", "tergantung", "verifikasi", "daerah", "dikecualikan")
    return any(t in text_blob for t in triggers)


# ---------------------------------------------------------------------------
# Local Embedding & pgvector Retrieval Helpers (#68 FR 5)
# ---------------------------------------------------------------------------


def _retrieve_regulation_chunks(
    db: Session,
    query_text: str,
    limit: int = 5,
) -> list[dict[str, str]]:
    """Retrieve Top-K regulation chunks via pgvector cosine distance (<=>)."""
    try:
        bind = db.get_bind()
        if bind is None or bind.dialect.name != "postgresql":
            return []
    except Exception:
        return []

    qvec = embed_query(query_text)
    if qvec is None:
        return []

    try:
        distance = RegulationChunk.embedding.cosine_distance(qvec).label("distance")
        stmt = (
            select(
                RegulationChunk.source,
                RegulationChunk.content,
                Obligation.source_article,
                Obligation.source_url,
                distance,
            )
            .join(Obligation, Obligation.obligation_id == RegulationChunk.source)
            .order_by(distance)
            .limit(limit)
        )
        rows = db.execute(stmt).all()
        return [
            {
                "obligation_id": str(row.source),
                "content": str(row.content),
                "source_article": str(row.source_article),
                "source_url": str(row.source_url),
            }
            for row in rows
        ]
    except Exception as exc:
        logger.warning(
            "pgvector chunk retrieval failed; continuing with rule engine rows: %s", exc
        )
        return []


# ---------------------------------------------------------------------------
# Local Grounded LLM Helpers (#68 FR 6 — Google AI Studio + OpenRouter Ready)
# ---------------------------------------------------------------------------


def _extract_json_object(raw_text: str) -> dict[str, Any] | None:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(cleaned[start : end + 1])
                return parsed if isinstance(parsed, dict) else None
            except json.JSONDecodeError:
                return None
        return None


def _call_gemini_json(
    system_prompt: str,
    user_prompt: str,
    *,
    model: str,
    api_key: str,
    timeout_s: float,
) -> str | None:
    from google import genai
    from google.genai import types

    timeout_ms = max(int(timeout_s * 1000), 1000)
    client = genai.Client(api_key=api_key, http_options={"timeout": timeout_ms})
    response = client.models.generate_content(
        model=model,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.2,
            response_mime_type="application/json",
        ),
    )
    return getattr(response, "text", None)


def _call_openrouter_json(
    system_prompt: str,
    user_prompt: str,
    *,
    model: str,
    base_url: str,
    api_key: str,
    timeout_s: float,
) -> str | None:
    endpoint = f"{base_url.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://legalyst-frontend.vercel.app",
        "X-Title": "Legalyst Compliance Copilot",
    }
    payload = {
        "model": model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    res = httpx.post(endpoint, headers=headers, json=payload, timeout=timeout_s)
    res.raise_for_status()
    data = res.json()
    choices = data.get("choices") or []
    if not choices:
        return None
    return choices[0].get("message", {}).get("content")


def _generate_grounded_json(
    system_prompt: str, user_prompt: str
) -> dict[str, Any] | None:
    """Call configured LLM provider with automatic fallback chain and latency cap."""
    provider = os.environ.get("LLM_PROVIDER", "gemini").strip().lower() or "gemini"
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    gemini_primary = os.environ.get(
        "GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite"
    ).strip() or ("gemini-3.5-flash-lite")
    gemini_fallback = os.environ.get(
        "GEMINI_FALLBACK_MODEL", "gemini-3.8-flash"
    ).strip() or ("gemini-3.8-flash")
    openrouter_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    openrouter_base = (
        os.environ.get("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").strip()
        or "https://openrouter.ai/api/v1"
    )
    openrouter_model = os.environ.get(
        "OPENROUTER_MODEL", "google/gemini-2.5-flash"
    ).strip() or ("google/gemini-2.5-flash")
    total_timeout = float(os.environ.get("LLM_TIMEOUT_SECONDS", "20.0"))

    if provider == "openrouter":
        attempts: list[tuple[str, str]] = [
            ("openrouter", openrouter_model),
            ("gemini", gemini_primary),
            ("gemini", gemini_fallback),
        ]
    else:
        attempts = [
            ("gemini", gemini_primary),
            ("gemini", gemini_fallback),
            ("openrouter", openrouter_model),
        ]

    seen: set[tuple[str, str]] = set()
    deadline = time.monotonic() + max(total_timeout, 1.0)

    for prov, model in attempts:
        if (prov, model) in seen:
            continue
        seen.add((prov, model))

        remaining = deadline - time.monotonic()
        if remaining <= 0.2:
            break

        if prov == "gemini" and not gemini_key:
            continue
        if prov == "openrouter" and not openrouter_key:
            continue

        try:
            if prov == "gemini":
                raw = _call_gemini_json(
                    system_prompt,
                    user_prompt,
                    model=model,
                    api_key=gemini_key,
                    timeout_s=remaining,
                )
            else:
                raw = _call_openrouter_json(
                    system_prompt,
                    user_prompt,
                    model=model,
                    base_url=openrouter_base,
                    api_key=openrouter_key,
                    timeout_s=remaining,
                )
            if not raw:
                continue
            parsed = _extract_json_object(raw)
            if parsed is not None:
                return parsed
        except Exception as exc:
            logger.warning("LLM provider=%s model=%s failed: %s", prov, model, exc)
            continue

    return None


def _build_cache_key(
    kbli_code: str,
    business_scale: BusinessScale,
    risk_tier: RiskTier,
    obligation_ids: list[str],
    description: str | None,
) -> str:
    norm_desc = " ".join((description or "").lower().split())
    raw = f"{kbli_code}|{business_scale}|{risk_tier}|{','.join(sorted(obligation_ids))}|{norm_desc}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _apply_synthesized_map(
    items: list[ChecklistItem],
    synthesized: dict[str, dict[str, str]],
) -> list[ChecklistItem]:
    enriched: list[ChecklistItem] = []
    for item in items:
        override = synthesized.get(item.obligation_id)
        if isinstance(override, dict):
            new_req = str(override.get("requirement_text") or "").strip()
            enriched.append(
                item.model_copy(
                    update={
                        "title": item.title,
                        "requirement_text": new_req
                        if new_req
                        else item.requirement_text,
                    }
                )
            )
        else:
            enriched.append(item)
    return enriched


def _synthesize_checklist_items(
    *,
    kbli_code: str,
    kbli_title: str,
    business_scale: BusinessScale,
    risk_tier: RiskTier,
    description: str | None,
    items: list[ChecklistItem],
    retrieved_chunks: list[dict[str, str]],
) -> list[ChecklistItem]:
    """Synthesize plain-language Indonesian summaries in 1 batched LLM call (FR 6)."""
    if not items:
        return items

    cache_key = _build_cache_key(
        kbli_code=kbli_code,
        business_scale=business_scale,
        risk_tier=risk_tier,
        obligation_ids=[i.obligation_id for i in items],
        description=description,
    )
    now = time.monotonic()
    cached = _CHECKLIST_SYNTHESIS_CACHE.get(cache_key)
    if cached is not None:
        expires_at, cached_map = cached
        if now < expires_at:
            return _apply_synthesized_map(items, cached_map)
        _CHECKLIST_SYNTHESIS_CACHE.pop(cache_key, None)

    system_prompt = (
        "Anda adalah asisten kepatuhan regulasi UMKM Indonesia (Legalyst). "
        "Tugas Anda menyederhanakan daftar kewajiban hukum yang diberikan menjadi bahasa Indonesia "
        "yang jelas, praktis, dan mudah dipahami pemilik UMKM.\n"
        "ATURAN KETAT:\n"
        "1. HANYA gunakan fakta dari daftar kewajiban dan kutipan regulasi yang diberikan.\n"
        "2. DILARANG menambah kewajiban baru, menghapus obligation_id, atau mengarang pasal/tautan.\n"
        "3. Untuk setiap obligation_id, buat 'requirement_text' ringkas (1-2 kalimat lugas) "
        "dalam Bahasa Indonesia. Judul sudah tersedia dan tidak perlu dibuat.\n"
        "4. Balas HANYA dengan JSON valid berbentuk: "
        '{"items": {"OSS-001": {"requirement_text": "..."}, ...}}.'
    )

    obligations_payload = [
        {
            "obligation_id": item.obligation_id,
            "track": item.track,
            "requirement_text": item.requirement_text,
            "issuing_agency": item.issuing_agency,
            "source_article": item.source_article,
            "notes": item.notes or "",
        }
        for item in items
    ]
    user_payload: dict[str, Any] = {
        "business_context": {
            "kbli_code": kbli_code,
            "kbli_title": kbli_title,
            "business_scale": business_scale,
            "risk_tier": risk_tier,
            "description": description or "",
        },
        "obligations": obligations_payload,
    }
    if retrieved_chunks:
        user_payload["retrieved_regulation_chunks"] = [
            {
                "obligation_id": c["obligation_id"],
                "source_article": c["source_article"],
                "content": c["content"][:500],
            }
            for c in retrieved_chunks
        ]

    parsed = _generate_grounded_json(
        system_prompt=system_prompt,
        user_prompt=json.dumps(user_payload, ensure_ascii=False),
    )
    if not parsed or not isinstance(parsed.get("items"), dict):
        return items

    synthesized_map: dict[str, dict[str, str]] = {}
    valid_ids = {i.obligation_id for i in items}
    for ob_id, val in parsed["items"].items():
        if ob_id in valid_ids and isinstance(val, dict):
            synthesized_map[ob_id] = {
                "requirement_text": str(val.get("requirement_text") or "").strip(),
            }

    if not synthesized_map:
        return items

    _CHECKLIST_SYNTHESIS_CACHE[cache_key] = (
        now + _CHECKLIST_CACHE_TTL_SECONDS,
        synthesized_map,
    )
    return _apply_synthesized_map(items, synthesized_map)


# ---------------------------------------------------------------------------
# Public Compliance Services
# ---------------------------------------------------------------------------


def generate_checklist(
    db: Session,
    kbli_code: str,
    business_scale: BusinessScale = "mikro",
    description: str | None = None,
    risk_tier_override: RiskTier | None = None,
) -> ChecklistResponse:
    """Rule engine filtering + pgvector retrieval + grounded LLM synthesis (FR 4 – FR 8, #68)."""
    kbli_entry = get_kbli_entry(kbli_code)
    kbli_title = kbli_entry.judul if kbli_entry else f"KBLI {kbli_code}"
    risk_tier: RiskTier = (
        risk_tier_override
        if risk_tier_override is not None
        else (kbli_entry.default_risk_tier if kbli_entry else "rendah")
    )

    try:
        db_rows = db.query(Obligation).all()
    except Exception:
        # A failed query leaves a Postgres transaction aborted; clear it so later
        # queries on this session (and the CSV fallback below) still work.
        try:
            db.rollback()
        except Exception:
            pass
        db_rows = []

    raw_rows: list[dict[str, str | None]] = []
    if db_rows:
        for r in db_rows:
            raw_rows.append(
                {
                    "obligation_id": r.obligation_id,
                    "title": r.title,
                    "track": r.track,
                    "kbli_scope": r.kbli_scope,
                    "business_scale": r.business_scale,
                    "risk_tier": r.risk_tier,
                    "requirement_text": r.requirement_text,
                    "issuing_agency": r.issuing_agency,
                    "source_url": r.source_url,
                    "source_article": r.source_article,
                    "notes": r.notes,
                }
            )
    else:
        for r in _load_fallback_csv_rows():
            raw_rows.append(r)

    ingested_tracks = {str(r.get("track") or "").strip().upper() for r in raw_rows}
    tracks_map: dict[ObligationTrack, TrackChecklistGroup] = {
        track: TrackChecklistGroup(
            track=track,
            track_status="ready" if track in ingested_tracks else "coming_soon",
            items=[],
        )
        for track in ALL_TRACKS
    }

    matched_items: list[ChecklistItem] = []
    for r in raw_rows:
        track_raw = str(r.get("track") or "OSS").strip().upper()
        if track_raw not in ALL_TRACKS:
            continue
        track: ObligationTrack = track_raw  # type: ignore[assignment]
        kbli_scope = str(r.get("kbli_scope") or "")
        scale_scope = str(r.get("business_scale") or "")
        row_risk = str(r.get("risk_tier") or "")

        if not _scope_matches(kbli_scope, kbli_code):
            continue
        if not _scale_matches(scale_scope, business_scale):
            continue
        if not _risk_tier_matches(kbli_scope, row_risk, risk_tier):
            continue

        obligation_id = str(r.get("obligation_id") or "")
        req_text = str(r.get("requirement_text") or "")
        article = str(r.get("source_article") or "Regulasi Terkait").strip()
        notes = r.get("notes")

        item = ChecklistItem(
            obligation_id=obligation_id,
            track=track,
            title=(str(r.get("title") or "").strip() or _derive_title(obligation_id, track, req_text)),
            requirement_text=req_text,
            issuing_agency=str(r.get("issuing_agency") or ""),
            citation=article,
            source_article=article,
            source_url=str(r.get("source_url") or ""),
            needs_manual_verification=_needs_manual_verification(notes, req_text),
            notes=notes,
        )
        matched_items.append(item)

    # FR 5: Vector retrieval against pgvector (gracefully returns [] on SQLite / no API key)
    query_text = (
        f"KBLI {kbli_code} {kbli_title} skala {business_scale} risiko {risk_tier}. "
        f"{description or ''}"
    ).strip()
    retrieved_chunks = _retrieve_regulation_chunks(
        db=db, query_text=query_text, limit=5
    )

    # FR 6: Batched grounded Indonesian synthesis with TTL cache + deterministic fallback
    synthesized_items = _synthesize_checklist_items(
        kbli_code=kbli_code,
        kbli_title=kbli_title,
        business_scale=business_scale,
        risk_tier=risk_tier,
        description=description,
        items=matched_items,
        retrieved_chunks=retrieved_chunks,
    )

    for item in synthesized_items:
        tracks_map[item.track].items.append(item)

    # NIB/OSS first (everything else builds on it), then PIRT, Halal, SPT; stable within a track.
    track_rank = {t: i for i, t in enumerate(ALL_TRACKS)}
    synthesized_items = sorted(
        synthesized_items, key=lambda i: (track_rank.get(i.track, len(ALL_TRACKS)), i.obligation_id)
    )
    return ChecklistResponse(
        kbli_code=kbli_code,
        kbli_title=kbli_title,
        business_scale=business_scale,
        risk_tier=risk_tier,
        obligations=synthesized_items,
        tracks=tracks_map,
        disclaimer=LEGAL_DISCLAIMER_ID,
    )


_STOPWORDS = frozenset(
    "apa itu yang dan atau di ke dari untuk dengan saya anda kami wajib apakah bagaimana "
    "berapa siapa kapan bisa harus ada tidak punya usaha usahanya adalah akan pada oleh "
    "ini tersebut agar serta juga sudah belum".split()
)


def _question_tokens(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {w for w in words if len(w) >= 3 and w not in _STOPWORDS}


def _rank_by_question(question: str, items: list, text_of) -> list:
    """Stable sort by keyword overlap with the question (ties keep the original order)."""
    q = _question_tokens(question)
    return sorted(items, key=lambda it: -len(q & _question_tokens(text_of(it))))


_ID = r"(?:OSS|PIRT|HALAL|SPT)-\d{3}"
_ID_LIST = rf"{_ID}(?:[ \t]*[,;/][ \t]*{_ID})*"
_ID_TOKEN_RE = re.compile(rf"[ \t]*(?:[\[(][ \t]*{_ID_LIST}[ \t]*[\])]|\b{_ID_LIST}\b)")
_TRACK_LABEL: dict[str, str] = {
    "OSS": "Perizinan usaha (NIB, Sertifikat Standar, SLHS)",
    "PIRT": "Izin produksi pangan rumahan (P-IRT)",
    "HALAL": "Sertifikasi halal",
    "SPT": "Pajak (PPh Final dan SPT)",
}


def _strip_obligation_ids(text: str) -> str:
    """Remove internal obligation IDs such as [HALAL-001] from text shown to users, keeping line layout."""
    cleaned = _ID_TOKEN_RE.sub("", text)
    cleaned = re.sub(r"\(\s*\)", "", cleaned)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned)
    cleaned = re.sub(r"[ \t]+([.,;:])", r"\1", cleaned)
    cleaned = re.sub(r"[ \t]*\n[ \t]*", "\n", cleaned)
    return cleaned.strip()


def _dedupe_citations(cits: list[ChatCitation]) -> list[ChatCitation]:
    seen: set[tuple[str, str]] = set()
    unique: list[ChatCitation] = []
    for c in cits:
        key = (c.source_article, c.source_url)
        if key not in seen:
            seen.add(key)
            unique.append(c)
    return unique


def _select_diverse_context(
    pool: dict[str, dict[str, str]], per_track: int = 2, max_total: int = 8
) -> list[dict[str, str]]:
    """Pick context so every track present gets slots; OSS first. Track = obligation_id prefix."""
    chosen: list[dict[str, str]] = []
    counts: dict[str, int] = {}
    for item in pool.values():
        track = item["obligation_id"].split("-")[0]
        if counts.get(track, 0) < per_track and len(chosen) < max_total:
            counts[track] = counts.get(track, 0) + 1
            chosen.append(item)
    for item in pool.values():
        if len(chosen) >= max_total:
            break
        if item not in chosen:
            chosen.append(item)
    order = {t: i for i, t in enumerate(ALL_TRACKS)}
    chosen.sort(key=lambda c: order.get(c["obligation_id"].split("-")[0], len(order)))
    return chosen


def _first_sentence(text: str) -> str:
    # Split at a sentence end only: ". " followed by a capital letter, so "PP No. 28" stays whole.
    return re.split(r"(?<=[a-z0-9)])\.\s+(?=[A-Z])", text.strip(), maxsplit=1)[0].rstrip(".")


def _build_deterministic_chat_fallback(
    *, checklist: ChecklistResponse
) -> ChatAskResponse:
    """Grouped, ID-free answer used when no LLM is reachable."""
    shown: list[ChecklistItem] = []
    lines: list[str] = []
    for track in ALL_TRACKS:
        items = [i for i in checklist.obligations if i.track == track][:2]
        if not items:
            continue
        shown.extend(items)
        lines.append(f"{_TRACK_LABEL[track]}:")
        lines.extend(f"- {i.title}: {_first_sentence(i.requirement_text)}." for i in items)
    if shown:
        answer = (
            f"Untuk usaha KBLI {checklist.kbli_code} ({checklist.kbli_title}, risiko {checklist.risk_tier}), "
            "hal-hal utama yang perlu Anda urus:\n" + "\n".join(lines)
        )
    else:
        answer = "Belum ditemukan klausa regulasi spesifik di korpus yang ter-ingest untuk pertanyaan ini. Silakan periksa kembali kode KBLI atau portal resmi OSS-RBA."
    citations = _dedupe_citations(
        [
            ChatCitation(
                obligation_id=i.obligation_id,
                source_article=i.source_article,
                source_url=i.source_url,
            )
            for i in shown
        ]
    )
    return ChatAskResponse(
        answer=answer, citations=citations, disclaimer=LEGAL_DISCLAIMER_ID
    )


def answer_compliance_question(
    db: Session, question: str, kbli_code: str | None = None
) -> ChatAskResponse:
    target_kbli = kbli_code or "10794"
    checklist = generate_checklist(db=db, kbli_code=target_kbli)
    rq = (
        f"KBLI {checklist.kbli_code} ({checklist.kbli_title}): {question}"
        if kbli_code
        else question
    )
    chunks = _retrieve_regulation_chunks(db=db, query_text=rq, limit=10)
    pool: dict[str, dict[str, str]] = {}
    for c in chunks:
        oid = c["obligation_id"]
        if oid and oid not in pool:
            pool[oid] = {
                "obligation_id": oid,
                "content": c["content"],
                "source_article": c["source_article"],
                "source_url": c["source_url"],
            }
    for item in checklist.obligations:
        if item.obligation_id not in pool:
            note_val = item.notes or "-"
            pool[item.obligation_id] = {
                "obligation_id": item.obligation_id,
                "content": f"[{item.track}] {item.requirement_text} (Instansi: {item.issuing_agency}; Catatan: {note_val})",
                "source_article": item.source_article,
                "source_url": item.source_url,
            }
    if not pool:
        return _build_deterministic_chat_fallback(checklist=checklist)
    sys_p = (
        "Anda adalah asisten kepatuhan regulasi UMKM Indonesia (Legalyst). Jawab pertanyaan pengguna HANYA berdasarkan potongan regulasi resmi yang diberikan.\n"
        "ATURAN KETAT:\n"
        "1. Gunakan bahasa Indonesia yang jelas, ringkas, dan praktis untuk pemilik UMKM.\n"
        "2. Sebut dasar hukum dengan nama peraturan dan pasalnya (source_article). JANGAN menulis kode obligation_id (misalnya OSS-001 atau HALAL-001) di dalam jawaban.\n"
        "3. DILARANG mengarang pasal, nomor peraturan, tautan, atau kewajiban di luar konteks.\n"
        "4. Jika informasi yang ditanyakan tidak tersedia dalam potongan regulasi yang diberikan, nyatakan secara eksplisit bahwa regulasi tersebut belum tersedia di korpus saat ini.\n"
        "5. Susun jawaban terstruktur dalam teks polos (tanpa tabel, tanpa tebal/heading markdown): kelompokkan per jenis izin, mis. perizinan usaha/NIB, sertifikat higiene sanitasi, halal, pajak, dengan poin singkat berawalan '- '. Jika pengguna bertanya izin apa saja, cakup semua jenis izin yang ada di konteks.\n"
        '6. Balas HANYA dengan JSON valid berbentuk: {"answer": "jawaban lengkap dalam Bahasa Indonesia...", "cited_obligation_ids": ["OSS-001", ...]}.'
    )
    ranked = _rank_by_question(
        question, list(pool.values()), lambda p: f"{p['obligation_id']} {p['content']}"
    )
    ranked_pool = {p["obligation_id"]: p for p in ranked}
    ctx = _select_diverse_context(ranked_pool)
    usr_p = {
        "question": question,
        "kbli_context": {
            "kbli_code": checklist.kbli_code,
            "kbli_title": checklist.kbli_title,
            "risk_tier": checklist.risk_tier,
        }
        if kbli_code
        else None,
        "retrieved_regulations": ctx,
    }
    parsed = _generate_grounded_json(
        system_prompt=sys_p, user_prompt=json.dumps(usr_p, ensure_ascii=False)
    )
    if not parsed or not str(parsed.get("answer") or "").strip():
        return _build_deterministic_chat_fallback(checklist=checklist)
    ans = _strip_obligation_ids(str(parsed["answer"]))
    if not ans.strip():
        return _build_deterministic_chat_fallback(checklist=checklist)
    if kbli_code and kbli_code not in ans:
        ans = f"Untuk KBLI {kbli_code} ({checklist.kbli_title}): {ans}"
    raw_ids = parsed.get("cited_obligation_ids")
    cids: list[str] = []
    if isinstance(raw_ids, list):
        for cid in raw_ids:
            s = str(cid).strip()
            if s in pool and s not in cids:
                cids.append(s)
    if not cids:
        cids = [c["obligation_id"] for c in ctx[:3]]
    cits = _dedupe_citations(
        [
            ChatCitation(
                obligation_id=o,
                source_article=pool[o]["source_article"],
                source_url=pool[o]["source_url"],
            )
            for o in cids
            if pool[o]["source_article"] and pool[o]["source_url"]
        ]
    )
    return ChatAskResponse(answer=ans, citations=cits, disclaimer=LEGAL_DISCLAIMER_ID)
