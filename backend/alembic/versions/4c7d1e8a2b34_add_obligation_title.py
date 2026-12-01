"""add title to obligations

Revision ID: 4c7d1e8a2b34
Revises: 3b9c5d2f7a12
Create Date: 2026-12-01 10:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "4c7d1e8a2b34"
down_revision: str | None = "3b9c5d2f7a12"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("obligations", sa.Column("title", sa.String(length=120), nullable=True))


def downgrade() -> None:
    op.drop_column("obligations", "title")
