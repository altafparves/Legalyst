"""Schema & content validation tests for data/obligations_*.csv (#13, #14, #15)."""

from __future__ import annotations

import csv
import re
from pathlib import Path

from app.services.kbli import load_kbli_catalog

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = REPO_ROOT / "data"
TEMPLATE_PATH = DATA_DIR / "TEMPLATE_obligations.csv"
EXPECTED_FILES = (
    "obligations_oss.csv",
    "obligations_pirt.csv",
    "obligations_halal_spt.csv",
)
VALID_TRACKS = {"OSS", "PIRT", "HALAL", "SPT"}
VALID_SCALES = {"mikro", "kecil"}
VALID_RISK_TIERS = {"rendah", "menengah rendah", "menengah tinggi", "tinggi"}


def test_obligation_corpus_files_exist_and_match_template_headers():
    with open(TEMPLATE_PATH, encoding="utf-8", newline="") as f:
        expected_headers = next(csv.reader(f))

    for filename in EXPECTED_FILES:
        path = DATA_DIR / filename
        assert path.exists(), f"Missing corpus file: {path}"
        with open(path, encoding="utf-8", newline="") as f:
            reader = csv.reader(f)
            headers = next(reader)
            assert headers == expected_headers, f"Header mismatch in {filename}"


def test_all_obligation_rows_follow_data_readme_rules():
    catalog = load_kbli_catalog()
    seen_ids: set[str] = set()
    tracks_present: set[str] = set()

    for filename in EXPECTED_FILES:
        with open(DATA_DIR / filename, encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        assert len(rows) > 0, f"{filename} must not be empty"

        for row in rows:
            oid = row["obligation_id"].strip()
            track = row["track"].strip()
            kbli_scope = row["kbli_scope"].strip()
            scale_raw = row["business_scale"].strip()
            risk_tier = row["risk_tier"].strip()

            assert oid and oid.startswith(f"{track}-"), f"Invalid obligation_id format: {oid}"
            assert oid not in seen_ids, f"Duplicate obligation_id: {oid}"
            seen_ids.add(oid)

            assert track in VALID_TRACKS, f"Invalid track in {oid}: {track}"
            tracks_present.add(track)

            if kbli_scope != "ALL":
                codes = [c.strip() for c in kbli_scope.split(",") if c.strip()]
                assert codes, f"Empty kbli_scope in {oid}"
                for code in codes:
                    assert code in catalog, f"Unknown KBLI 2025 code '{code}' in {oid}"

            scales = {s.strip() for s in scale_raw.split(",") if s.strip()}
            assert scales and scales.issubset(VALID_SCALES), f"Invalid scale in {oid}: {scale_raw}"

            if track == "OSS":
                assert risk_tier in VALID_RISK_TIERS, f"Invalid OSS risk_tier in {oid}: {risk_tier}"
            else:
                assert risk_tier == "", f"Non-OSS row {oid} must leave risk_tier blank"

            title = row["title"].strip()
            assert title, f"Blank title in {oid}"
            assert len(title) <= 60, f"Title too long in {oid}: {title!r}"
            assert not re.search(r"\b(OSS|PIRT|HALAL|SPT)-\d{3}\b", title), f"ID in title of {oid}"

            assert row["requirement_text"].strip(), f"Blank requirement_text in {oid}"
            assert row["issuing_agency"].strip(), f"Blank issuing_agency in {oid}"
            assert row["source_url"].strip().startswith("https://"), f"Invalid source_url in {oid}"
            assert row["source_article"].strip(), f"Blank source_article in {oid}"

    assert tracks_present == VALID_TRACKS



def test_no_row_cites_revoked_regulations() -> None:
    """PP 5/2021 (revoked by PP 28/2025) and Perban BKPM 3/4/5 2021 (revoked by Permen 5/2025)."""
    import csv
    import glob
    import re
    from pathlib import Path

    data_dir = Path(__file__).resolve().parents[2] / "data"
    revoked = re.compile(
        r"PP No\. 5 Tahun 2021|Peraturan BKPM No\. [345] Tahun 2021", re.IGNORECASE
    )
    offenders = []
    for path in glob.glob(str(data_dir / "obligations_*.csv")):
        with open(path, encoding="utf-8", newline="") as fh:
            for row in csv.DictReader(fh):
                if revoked.search(row["source_article"]):
                    offenders.append(row["obligation_id"])
    assert offenders == []
