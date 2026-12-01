"""Regression tests for the E2E findings: email case, password length, JWT secret guard."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import DEFAULT_JWT_SECRET, Settings
from app.db import Base
from app.deps import get_db
from app.main import app
from app.models import User


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine, tables=[User.__table__])
    Session = sessionmaker(bind=engine)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    previous = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = override
    yield TestClient(app)
    if previous is not None:
        app.dependency_overrides[get_db] = previous
    else:
        app.dependency_overrides.pop(get_db, None)


PW = "Passw0rd!demo"


def test_email_is_case_insensitive(client):
    assert client.post("/auth/register", json={"email": "Uda@Example.com", "password": PW}).status_code == 201
    dup = client.post("/auth/register", json={"email": "uda@example.com", "password": PW})
    assert dup.status_code == 400
    login = client.post("/auth/login", json={"email": "UDA@EXAMPLE.COM", "password": PW})
    assert login.status_code == 200
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {login.json()['access_token']}"})
    assert me.json()["email"] == "uda@example.com"


def test_password_over_72_bytes_rejected(client):
    res = client.post("/auth/register", json={"email": "long@example.com", "password": "a" * 73})
    assert res.status_code == 422
    ok = client.post("/auth/register", json={"email": "ok@example.com", "password": "a" * 72})
    assert ok.status_code == 201


def test_default_jwt_secret_rejected_outside_development(monkeypatch):
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    monkeypatch.setenv("APP_ENV", "production")
    with pytest.raises(RuntimeError):
        Settings()
    monkeypatch.setenv("JWT_SECRET_KEY", "a-real-secret-" + "x" * 20)
    assert Settings().jwt_secret_key != DEFAULT_JWT_SECRET
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.delenv("JWT_SECRET_KEY")
    assert Settings().jwt_secret_key == DEFAULT_JWT_SECRET


def test_chat_context_ranks_question_matches_first():
    from app.services.compliance import _rank_by_question

    rows = [
        {"obligation_id": "HALAL-001", "content": "Sertifikat Halal wajib bagi UMK"},
        {"obligation_id": "SPT-001", "content": "Tarif PPh Final UMKM 0,5%"},
        {"obligation_id": "OSS-004", "content": "Memperoleh Nomor Induk Berusaha (NIB) dan Sertifikat Standar"},
    ]
    ranked = _rank_by_question(
        "Apakah usaha saya wajib punya NIB?", rows, lambda r: f"{r['obligation_id']} {r['content']}"
    )
    assert ranked[0]["obligation_id"] == "OSS-004"
    # No keyword overlap keeps the original order.
    same = _rank_by_question("xyzzy", rows, lambda r: r["content"])
    assert [r["obligation_id"] for r in same] == ["HALAL-001", "SPT-001", "OSS-004"]


def test_keyword_fallback_is_flagged_and_never_looks_confident(monkeypatch):
    from app.services import profiler

    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    candidates, mode = profiler.match_kbli_with_mode(
        "Saya produksi kue kering dan roti di rumah, dikemas lalu dijual online"
    )
    assert mode == "keyword"
    assert len(candidates) == 3
    assert all(c.score <= profiler.LEXICAL_MAX_SCORE < 0.5 for c in candidates)


def test_match_endpoint_reports_mode(client, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    res = client.post(
        "/api/v1/profiler/match", json={"description": "Saya jual nasi goreng keliling di Depok"}
    )
    assert res.status_code == 200
    assert res.json()["mode"] == "keyword"


def test_profile_text_rejects_markup():
    from pydantic import ValidationError

    from app.schemas import BusinessProfileUpsertRequest

    ok = {"business_name": "Warung Uda", "description": "Rumah makan Padang di Depok", "kbli_code": "56101"}
    assert BusinessProfileUpsertRequest(**ok).business_name == "Warung Uda"
    for field in ("business_name", "location", "description"):
        bad = {**ok, field: "<script>alert(1)</script> Depok"}
        with pytest.raises(ValidationError):
            BusinessProfileUpsertRequest(**bad)
