"""equipment.category

Revision ID: b174b19319ac
Revises: 62563d95a2c6
Create Date: 2026-12-01 00:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b174b19319ac'
down_revision: Union[str, Sequence[str], None] = '62563d95a2c6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('equipment', sa.Column('category', sa.String(length=50), nullable=True))


def downgrade() -> None:
    op.drop_column('equipment', 'category')
