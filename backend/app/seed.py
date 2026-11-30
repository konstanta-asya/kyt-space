"""Наповнення БД тестовими даними для локальної розробки.

Запуск: docker compose exec backend python -m app.seed
Скрипт ідемпотентний — повторний запуск не створює дублів.
"""

import json
from datetime import time
from pathlib import Path

from app.core.db import SessionLocal
from app.modules.equipment.models import Equipment, EquipmentStatus
from app.modules.rooms.models import Room

ROOMS = [
    dict(
        name="Репетиційна №2",
        description="Репетиційна кімната.",
        booking_types=["rehearsal"],
        capacity=6,
        area=25,
        is_members_only=False,
        open_from=time(9, 0),
        open_to=time(21, 0),
    ),
    dict(
        name="Репетиційна №3",
        description="Репетиційна кімната.",
        booking_types=["rehearsal"],
        capacity=10,
        area=40,
        is_members_only=False,
        open_from=time(9, 0),
        open_to=time(21, 0),
    ),
    dict(
        name="Звукарська/Подкаст-студія",
        booking_types=["rental", "podcast"],
        description="Звукоізольована студія для запису подкастів.",
        capacity=4,
        area=15,
        is_members_only=False,
        open_from=time(9, 0),
        open_to=time(21, 0),
    ),
    dict(
        name="Лаунж",
        booking_types=["event"],
        description="Зона відпочинку — лише для кутівців.",
        capacity=15,
        area=50,
        is_members_only=True,
        open_from=time(9, 0),
        open_to=time(21, 0),
    ),
    dict(
        name="Переговорка",
        booking_types=["event"],
        description="Кімната для зустрічей — лише для кутівців.",
        capacity=8,
        area=20,
        is_members_only=True,
        open_from=time(9, 0),
        open_to=time(21, 0),
    ),
]

# Справжній інвентар (Інвентаризація, осінь 2026): склад -> переносна апаратура, кімнати -> стаціонарна.
# Згенеровано з таблиці інвентаризації; оновлювати — перегенерувати файл.
EQUIPMENT = json.loads((Path(__file__).parent / "seed_equipment.json").read_text(encoding="utf-8"))


def seed_rooms(db) -> None:
    for data in ROOMS:
        room = db.query(Room).filter(Room.name == data["name"]).first()
        if room:
            room.booking_types = data["booking_types"]  # типи — захардкожена властивість, оновлюємо й наявні
            continue
        db.add(Room(**data))


def seed_equipment(db) -> None:
    rooms = {room.name: room.id for room in db.query(Room)}
    seeded = set()
    for data in EQUIPMENT:
        room_id = rooms.get(data["room"]) if data["room"] else None
        # ключ — назва + кімната + статус: та сама позиція буває і справна, і в ремонті
        item = (
            db.query(Equipment)
            .filter(Equipment.name == data["name"], Equipment.room_id == room_id, Equipment.status == data["status"])
            .first()
        )
        if item is None:
            item = Equipment(name=data["name"], room_id=room_id, status=data["status"])
            db.add(item)
        item.category = data["category"]
        item.type = data["type"]
        item.total_quantity = data["total_quantity"]
        seeded.add(item)

    # Чого немає в інвентаризації (старі тестові позиції, рядок зі старим статусом) — списуємо.
    # Не видаляємо: на апаратуру можуть посилатися бронювання.
    for item in db.query(Equipment):
        if item not in seeded:
            item.status = EquipmentStatus.WRITTEN_OFF.value


def main() -> None:
    db = SessionLocal()
    try:
        seed_rooms(db)
        db.flush()
        seed_equipment(db)
        db.commit()
    finally:
        db.close()
    print("Готово.")


if __name__ == "__main__":
    main()
