"""Наповнення БД тестовими даними для локальної розробки.

Запуск: docker compose exec backend python -m app.seed
Скрипт ідемпотентний — повторний запуск не створює дублів.

Тестові користувачі (пароль у всіх — password123):
    client@example.com    — клієнт
    kutivets@example.com  — кутівець
    admin@example.com     — адміністратор
    manager@example.com   — менеджер
    superadmin@example.com — суперадмін (лише для локальної розробки; на проді роль ставиться в БД руками)
"""

import json
from datetime import time
from pathlib import Path

from app.core.db import SessionLocal
from app.modules.auth.models import Role, User
from app.modules.auth.service import get_user_by_email, hash_password
from app.modules.equipment.models import Equipment, EquipmentStatus
from app.modules.rooms.models import Room

TEST_PASSWORD = "password123"

USERS = [
    dict(full_name="Тестовий Клієнт", email="client@example.com", role=Role.CLIENT, phone="+380501234567"),
    dict(full_name="Тестова Кутівчиня", email="kutivets@example.com", role=Role.KUTIVETS, phone=None),
    dict(full_name="Тестовий Адмін", email="admin@example.com", role=Role.ADMIN, phone=None),
    dict(full_name="Тестова Менеджерка", email="manager@example.com", role=Role.MANAGER, phone=None),
    dict(full_name="Тестовий Суперадмін", email="superadmin@example.com", role=Role.SUPERADMIN, phone=None),
]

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


def seed_users(db) -> None:
    missing = []
    for data in USERS:
        user = get_user_by_email(db, data["email"])
        if user:
            user.role = data["role"].value  # роль тестового акаунта захардкоджена — скидаємо, якщо змінили в адмінці
        else:
            missing.append(data)
    if not missing:
        return
    # bcrypt повільний, тож хешуємо спільний пароль один раз
    password_hash = hash_password(TEST_PASSWORD)
    for data in missing:
        db.add(
            User(
                full_name=data["full_name"],
                email=data["email"],
                password_hash=password_hash,
                role=data["role"].value,
                phone=data["phone"],
            )
        )


def main() -> None:
    db = SessionLocal()
    try:
        seed_rooms(db)
        db.flush()
        seed_equipment(db)
        seed_users(db)
        db.commit()
    finally:
        db.close()
    print("Готово.")


if __name__ == "__main__":
    main()
