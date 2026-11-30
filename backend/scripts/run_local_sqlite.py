"""Run the API on a throwaway SQLite file, no Docker or Postgres needed.

    cd backend && python scripts/run_local_sqlite.py   # http://localhost:8000

For local end-to-end testing only. `regulation_chunks` needs pgvector, so it is skipped:
checklists and chat use the CSV corpus and deterministic fallbacks. Set no GEMINI_API_KEY.
"""
import os
import sys
import tempfile
from pathlib import Path

os.environ.pop("GEMINI_API_KEY", None)
os.environ.pop("OPENROUTER_API_KEY", None)
os.environ["CORS_ORIGINS"] = os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://localhost:3101")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import uvicorn
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db import Base
from app.deps import get_db
from app.main import app
from app.models import BusinessProfile, GeneratedDocument, Obligation, User

db_file = Path(tempfile.gettempdir()) / "legalyst-local.sqlite"
db_file.unlink(missing_ok=True)
engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(
    bind=engine,
    tables=[User.__table__, BusinessProfile.__table__, Obligation.__table__, GeneratedDocument.__table__],
)


def local_db():
    db = Session()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = local_db
if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("PORT", "8000")))
