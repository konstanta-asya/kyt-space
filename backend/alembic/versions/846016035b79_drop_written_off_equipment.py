"""статус written_off прибрано: списану апаратуру видаляємо

Revision ID: 846016035b79
Revises: b174b19319ac
Create Date: 2026-12-01 18:00:00.000000

"""

from typing import Sequence, Union

from alembic import op

revision: str = "846016035b79"
down_revision: Union[str, Sequence[str], None] = "b174b19319ac"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

FK = "booking_equipment_equipment_id_fkey"


def upgrade() -> None:
    # Видалена апаратура зникає й з бронювань
    op.drop_constraint(FK, "booking_equipment", type_="foreignkey")
    op.create_foreign_key(FK, "booking_equipment", "equipment", ["equipment_id"], ["id"], ondelete="CASCADE")
    op.execute("DELETE FROM equipment WHERE status = 'written_off'")


def downgrade() -> None:
    # Видалені рядки не повертаємо
    op.drop_constraint(FK, "booking_equipment", type_="foreignkey")
    op.create_foreign_key(FK, "booking_equipment", "equipment", ["equipment_id"], ["id"])
