"""add location to business_profiles

Revision ID: 3b9c5d2f7a12
Revises: 2a8f4c1e9b01
Create Date: 2026-11-30 10:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "3b9c5d2f7a12"
down_revision: str | None = "2a8f4c1e9b01"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "business_profiles",
        sa.Column("location", sa.String(length=255), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("business_profiles", "location")
