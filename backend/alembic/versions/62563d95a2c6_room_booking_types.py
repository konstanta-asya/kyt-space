"""rooms.booking_types + тип бронювання rental

Revision ID: 62563d95a2c6
Revises: 868a1410e2dd
Create Date: 2026-11-30 22:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "62563d95a2c6"
down_revision: Union[str, Sequence[str], None] = "868a1410e2dd"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "rooms",
        sa.Column(
            "booking_types", postgresql.ARRAY(sa.String(length=20)), server_default="{rehearsal}", nullable=False
        ),
    )
    # Наявні кімнати: Лаунж/Переговорка (лише кутівцям) — заходи, звукарська — оренда й подкасти.
    # Нові кімнати отримують типи з seed або від адміна.
    op.execute("UPDATE rooms SET booking_types = '{event}' WHERE is_members_only")
    op.execute("UPDATE rooms SET booking_types = '{rental,podcast}' WHERE name ILIKE '%подкаст%'")

    op.drop_constraint("bookings_type_valid", "bookings", type_="check")
    op.create_check_constraint("bookings_type_valid", "bookings", "type IN ('rehearsal', 'rental', 'podcast', 'event')")


def downgrade() -> None:
    op.execute("UPDATE bookings SET type = 'podcast' WHERE type = 'rental'")
    op.drop_constraint("bookings_type_valid", "bookings", type_="check")
    op.create_check_constraint("bookings_type_valid", "bookings", "type IN ('rehearsal', 'podcast', 'event')")
    op.drop_column("rooms", "booking_types")
