"""End-to-End integration tests & LLM fallback hardening across 5 realistic MSME scenarios (#74).

Covers:
1. Low-risk retail (47112 - Warung Kelontong Sembako, mikro, rendah)
2. Packaged food P-IRT home producer (10794 - Keripik Pisang Rumahan, mikro, rendah)
3. Medium-low risk restaurant & catering SLHS (56101 & 56210, kecil, menengah rendah)
4. Medium-high risk drinking water refill depot (11052 - Depot Air Minum Isi Ulang, kecil, menengah tinggi)
5. High-risk baby food manufacturer (10791 - Industri Makanan Bayi, kecil, tinggi)

Also verifies:
- Checklist generation latency < 10 seconds
- 100% regulatory citations (source_article + source_url) across all scenarios
- Rate-limit (HTTP 429) & timeout fallback resilience across Profiler, Checklist, and Chat Q&A
"""

from __future__ import annotations

import io
import json
import time
import zipfile
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.db import Base
from app.main import app
from app.models import BusinessProfile, GeneratedDocument, Obligation, User
from app.services import compliance, profiler
from tests.test_auth import engine

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_db_and_env(monkeypatch: pytest.MonkeyPatch):
    tables = [
        User.__table__,
        BusinessProfile.__table__,
        Obligation.__table__,
        GeneratedDocument.__table__,
    ]
    Base.metadata.create_all(bind=engine, tables=tables)
    compliance.clear_checklist_cache()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    yield
    compliance.clear_checklist_cache()
    Base.metadata.drop_all(bind=engine, tables=tables)


MSME_SCENARIOS: list[dict[str, Any]] = [
    {
        "id": "low_risk_retail_warung_kelontong",
        "email": "warung@umkm.id",
        "business_name": "Warung Kelontong Berkah Jaya",
        "description": "Warung kelontong rumahan menjual sembako, beras, minyak goreng, dan minuman kemasan eceran.",
        "kbli_code": "47112",
        "expected_doc_count": 1,  # no P-IRT and no halal declaration for a reseller
        "business_scale": "mikro",
        "expected_risk_tier": "rendah",
        "expected_obligation_ids": {
            "OSS-001",
            "OSS-002",
            "OSS-003",
            "OSS-010",
            "OSS-013",
            "OSS-019",
            "PIRT-010",
            "HALAL-007",
            "SPT-001",
            "SPT-002",
            "SPT-007",
        },
        "excluded_obligation_ids": {"OSS-004", "OSS-006", "OSS-008", "OSS-012", "PIRT-001"},
        "question": "Apa saja syarat NIB untuk warung kelontong sembako skala mikro?",
    },
    {
        "id": "packaged_food_pirt_keripik",
        "email": "keripik@umkm.id",
        "business_name": "Keripik Pisang Nusantara",
        "description": "Memproduksi keripik pisang dan singkong kemasan dari dapur rumah untuk dijual ke toko oleh-oleh.",
        "kbli_code": "10794",
        "expected_doc_count": 3,
        "business_scale": "mikro",
        "expected_risk_tier": "rendah",
        "expected_obligation_ids": {
            "OSS-001",
            "OSS-002",
            "OSS-003",
            "OSS-010",
            "OSS-013",
            "OSS-022",
            "OSS-023",
            "PIRT-001",
            "PIRT-004",
            "HALAL-001",
            "HALAL-002",
            "SPT-002",
            "SPT-007",
        },
        "excluded_obligation_ids": {"OSS-004", "OSS-006", "OSS-008", "OSS-012", "PIRT-009"},
        "question": "Bagaimana kewajiban CPPOB dan SIINas untuk usaha keripik pisang skala mikro?",
    },
    {
        "id": "medium_low_restaurant_catering_slhs",
        "email": "resto@umkm.id",
        "business_name": "Rumah Makan & Katering Sari Rasa",
        "description": "Membuka rumah makan nasi padang dengan 20 kursi makan dan layanan pesan antar.",
        "kbli_code": "56101",
        "expected_doc_count": 2,  # P-IRT exempt for this KBLI (corpus "Pengecualian" row)
        "business_scale": "kecil",
        "expected_risk_tier": "menengah rendah",
        "expected_obligation_ids": {
            "OSS-004",
            "OSS-005",
            "OSS-010",
            "OSS-012",
            "OSS-014",
            "OSS-016",
            "OSS-018",
            "PIRT-008",
            "HALAL-001",
            "SPT-001",
            "SPT-007",
        },
        "excluded_obligation_ids": {"OSS-001", "OSS-006", "OSS-008", "OSS-013", "PIRT-001"},
        "question": "Apakah rumah makan skala kecil wajib mengurus SLHS dan lapor LKPM?",
    },
    {
        "id": "medium_high_depot_air_minum",
        "email": "depotair@umkm.id",
        "business_name": "Depot Air Minum Tirta Segar",
        "description": "Usaha depot air minum isi ulang galon dengan mesin filtrasi RO dan UV untuk warga sekitar.",
        "kbli_code": "11052",
        "expected_doc_count": 2,  # P-IRT exempt for this KBLI (corpus "Pengecualian" row)
        "business_scale": "kecil",
        "expected_risk_tier": "menengah tinggi",
        "expected_obligation_ids": {
            "OSS-006",
            "OSS-007",
            "OSS-010",
            "OSS-012",
            "OSS-025",
            "OSS-027",
            "PIRT-009",
            "HALAL-001",
            "SPT-001",
        },
        "excluded_obligation_ids": {"OSS-001", "OSS-004", "OSS-008", "OSS-013", "PIRT-001"},
        "question": "Apa syarat verifikasi Sertifikat Standar dan SLHS untuk Depot Air Minum Isi Ulang?",
    },
    {
        "id": "high_risk_baby_food_industry",
        "email": "makananbayi@umkm.id",
        "business_name": "PT Bubur Bayi Sehat Mandiri",
        "description": "Industri pengolahan makanan bayi dan MPASI bubur bayi kemasan terfortifikasi.",
        "kbli_code": "10791",
        "expected_doc_count": 2,  # P-IRT exempt for this KBLI (corpus "Pengecualian" row)
        "business_scale": "kecil",
        "expected_risk_tier": "tinggi",
        "expected_obligation_ids": {
            "OSS-008",
            "OSS-009",
            "OSS-010",
            "OSS-012",
            "OSS-026",
            "PIRT-009",
            "HALAL-004",
            "SPT-001",
        },
        "excluded_obligation_ids": {"OSS-001", "OSS-004", "OSS-006", "OSS-013", "PIRT-001"},
        "question": "Mengapa industri makanan bayi berisiko tinggi dan apa syarat Izin komersialnya?",
    },
]


@pytest.mark.parametrize("scenario", MSME_SCENARIOS, ids=[s["id"] for s in MSME_SCENARIOS])
def test_e2e_user_journey_across_five_msme_scenarios(scenario: dict[str, Any]):
    """Full E2E flow: Auth -> Profiler -> Save Profile -> Checklist (<10s, 100% citations) -> Chat -> PDF/ZIP."""
    # 1. Register & Login
    reg_res = client.post(
        "/auth/register",
        json={"email": scenario["email"], "password": "password123"},
    )
    assert reg_res.status_code in (200, 201)
    login_res = client.post(
        "/auth/login",
        json={"email": scenario["email"], "password": "password123"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Screen 1: KBLI 2025 Profiler Match
    prof_res = client.post(
        "/api/v1/profiler/match",
        json={"description": scenario["description"]},
    )
    assert prof_res.status_code == 200
    prof_body = prof_res.json()
    assert prof_body["kbli_version"] == "2025"
    assert len(prof_body["candidates"]) == 3
    for cand in prof_body["candidates"]:
        assert len(cand["kode"]) == 5
        assert 0.0 <= cand["score"] <= 1.0
        assert cand["risk_tier"] in ("rendah", "menengah rendah", "menengah tinggi", "tinggi")

    # 3. Screen 1 -> Screen 2 Bridge: Save confirmed Business Profile
    save_res = client.post(
        "/api/v1/business-profile",
        json={
            "business_name": scenario["business_name"],
            "description": scenario["description"],
            "kbli_code": scenario["kbli_code"],
            "business_scale": scenario["business_scale"],
            "is_manual_override": False,
        },
        headers=headers,
    )
    assert save_res.status_code == 200
    saved_profile = save_res.json()
    assert saved_profile["kbli_code"] == scenario["kbli_code"]
    assert saved_profile["risk_tier"] == scenario["expected_risk_tier"]

    # 4. Screen 2: Compliance Checklist (using saved Business Profile with no request body)
    t0 = time.monotonic()
    chk_res = client.post("/api/v1/compliance/checklist", headers=headers)
    elapsed_s = time.monotonic() - t0
    assert chk_res.status_code == 200
    assert elapsed_s < 10.0, f"Checklist latency {elapsed_s:.2f}s exceeded 10s SLA"

    chk_body = chk_res.json()
    assert chk_body["kbli_code"] == scenario["kbli_code"]
    assert chk_body["business_scale"] == scenario["business_scale"]
    assert chk_body["risk_tier"] == scenario["expected_risk_tier"]
    assert chk_body["disclaimer"]

    obligations = chk_body["obligations"]
    returned_ids = {item["obligation_id"] for item in obligations}
    assert scenario["expected_obligation_ids"].issubset(returned_ids)
    assert scenario["excluded_obligation_ids"].isdisjoint(returned_ids)

    # Verify 100% valid regulatory citations (FR 7) and boolean manual verification flags (FR 8)
    for item in obligations:
        assert item["obligation_id"]
        assert item["title"]
        assert item["requirement_text"]
        assert item["issuing_agency"]
        assert item["citation"] == item["source_article"]
        assert len(item["source_article"].strip()) > 3
        assert item["source_url"].startswith("https://")
        assert isinstance(item["needs_manual_verification"], bool)

    # Verify all 4 compiled tracks are ready and grouped items sum up to flat obligations list
    total_grouped = 0
    for track_name in ("OSS", "PIRT", "HALAL", "SPT"):
        assert chk_body["tracks"][track_name]["track_status"] == "ready"
        total_grouped += len(chk_body["tracks"][track_name]["items"])
    assert total_grouped == len(obligations)
    assert len(chk_body["tracks"]["OSS"]["items"]) > 0
    assert len(chk_body["tracks"]["PIRT"]["items"]) > 0
    assert len(chk_body["tracks"]["HALAL"]["items"]) > 0
    assert len(chk_body["tracks"]["SPT"]["items"]) > 0

    # 5. Screen 2: Grounded Compliance Chat Q&A (uses saved profile's KBLI when kbli_code omitted)
    chat_res = client.post(
        "/api/v1/chat/ask",
        json={"question": scenario["question"]},
        headers=headers,
    )
    assert chat_res.status_code == 200
    chat_body = chat_res.json()
    assert scenario["kbli_code"] in chat_body["answer"]
    assert len(chat_body["citations"]) > 0
    for cit in chat_body["citations"]:
        assert cit["obligation_id"] in returned_ids
        assert cit["source_article"]
        assert cit["source_url"].startswith("https://")

    # 6. Screen 3: Auto-Document PDF Generator & ZIP Bundle
    gen_res = client.post("/api/v1/documents/generate", headers=headers)
    assert gen_res.status_code == 200
    docs = gen_res.json()["documents"]
    assert len(docs) == scenario["expected_doc_count"]
    assert ("komitmen_sanitasi_pirt" in {d["document_type"] for d in docs}) == (
        scenario["expected_doc_count"] == 3
    )
    assert all(d["status"] == "ready" for d in docs)

    zip_res = client.get("/api/v1/documents/download-zip", headers=headers)
    assert zip_res.status_code == 200
    assert zip_res.headers["content-type"] == "application/zip"
    with zipfile.ZipFile(io.BytesIO(zip_res.content)) as zf:
        names = zf.namelist()
        assert len(names) == scenario["expected_doc_count"]
        for name in names:
            pdf_data = zf.read(name)
            assert pdf_data.startswith(b"%PDF-")


def test_rate_limit_429_and_timeout_hardening_across_all_ai_endpoints(
    monkeypatch: pytest.MonkeyPatch,
):
    """Verify HTTP 429 rate-limits on embeddings or LLM never cause HTTP 500 on any endpoint (#74)."""
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setenv("OPENROUTER_API_KEY", "fake-openrouter-key")

    def raise_429(*args, **kwargs):
        raise RuntimeError("429 RESOURCE_EXHAUSTED: Quota exceeded for quota metric")

    # 1. Profiler match when Gemini embedding fails/429s -> falls back to lexical matcher (HTTP 200)
    monkeypatch.setattr(profiler, "embed_query", lambda desc: None)
    prof_res = client.post(
        "/api/v1/profiler/match",
        json={"description": "Usaha katering nasi kotak rumahan untuk acara kantor dan arisan."},
    )
    assert prof_res.status_code == 200
    assert len(prof_res.json()["candidates"]) == 3

    # 2. Checklist when Gemini primary + fallback both hit 429, OpenRouter succeeds
    monkeypatch.setattr(compliance, "_call_gemini_json", raise_429)
    monkeypatch.setattr(
        compliance,
        "_call_openrouter_json",
        lambda *a, **kw: json.dumps(
            {
                "items": {
                    "OSS-004": {
                        "title": "NIB & Sertifikat Standar Katering",
                        "requirement_text": "Ringkasan katering dari OpenRouter setelah Gemini 429.",
                    }
                }
            }
        ),
    )
    chk_res = client.post(
        "/api/v1/compliance/checklist",
        json={"kbli": "56210", "business_scale": "kecil"},
    )
    assert chk_res.status_code == 200
    oss_004 = next(i for i in chk_res.json()["obligations"] if i["obligation_id"] == "OSS-004")
    assert oss_004["title"] == "Urus NIB dan Sertifikat Standar"  # corpus title wins
    assert "OpenRouter" in oss_004["requirement_text"]  # summary still came from the fallback provider

    # 3. Checklist & Chat when ALL providers hit 429 -> deterministic fallback returns HTTP 200
    compliance.clear_checklist_cache()
    monkeypatch.setattr(compliance, "_call_openrouter_json", raise_429)

    chk_fallback = client.post(
        "/api/v1/compliance/checklist",
        json={"kbli": "56210", "business_scale": "kecil"},
    )
    assert chk_fallback.status_code == 200
    assert len(chk_fallback.json()["obligations"]) > 0

    chat_fallback = client.post(
        "/api/v1/chat/ask",
        json={"question": "Apakah katering wajib punya SLHS?", "kbli_code": "56210"},
    )
    assert chat_fallback.status_code == 200
    assert len(chat_fallback.json()["citations"]) > 0

