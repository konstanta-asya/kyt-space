"""Адмінка суперадміна: ролі користувачів, кімнати, апаратура.

Роль superadmin через API не видається й не забирається — її ставлять напряму в БД
(див. README.md модуля), тож суперадмін не може випадково позбутися доступу чи роздати його.
"""

from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.admin.schemas import EquipmentIn, RoomIn
from app.modules.auth.models import Role, User
from app.modules.bookings.models import ACTIVE_STATUSES, Booking, BookingEquipment
from app.modules.equipment.models import Equipment
from app.modules.rooms.models import Room


class AdminError(Exception):
    """Базова помилка адмінки; текст іде в detail відповіді."""


class NotFound(AdminError):
    pass


class Forbidden(AdminError):
    pass


class InvalidData(AdminError):
    pass


class InUse(AdminError):
    pass


def _get(db: Session, model, obj_id: int, what: str):
    obj = db.get(model, obj_id)
    if obj is None:
        raise NotFound(f"{what} not found")
    return obj


def _delete(db: Session, obj, in_use_message: str) -> None:
    db.delete(obj)
    try:
        db.commit()
    except IntegrityError as err:  # на рядок посилаються бронювання / апаратура / блокування
        db.rollback()
        raise InUse(in_use_message) from err


# --- Користувачі


def list_users(db: Session) -> list[User]:
    # ponytail: без пагінації — користувачів сотні, не мільйони; додати limit/offset, коли стане повільно
    return db.query(User).order_by(User.id).all()


def set_role(db: Session, user_id: int, role: Role) -> User:
    user = _get(db, User, user_id, "User")
    if role == Role.SUPERADMIN or user.role == Role.SUPERADMIN.value:
        raise Forbidden("Superadmin role is managed directly in the database")
    user.role = role.value
    db.commit()
    db.refresh(user)
    return user


# --- Кімнати


def _check_hours(data: RoomIn) -> None:
    if data.open_from >= data.open_to:
        raise InvalidData("open_from must be before open_to")


def create_room(db: Session, data: RoomIn) -> Room:
    _check_hours(data)
    room = Room(**data.model_dump(mode="json"))  # json: enum -> рядок для ARRAY(String)
    db.add(room)
    db.commit()
    db.refresh(room)
    return room


def update_room(db: Session, room_id: int, data: RoomIn) -> Room:
    room = _get(db, Room, room_id, "Room")
    _check_hours(data)
    for key, value in data.model_dump(mode="json").items():
        setattr(room, key, value)
    db.commit()
    db.refresh(room)
    return room


def delete_room(db: Session, room_id: int) -> None:
    room = _get(db, Room, room_id, "Room")
    _delete(db, room, "Room has bookings, equipment or blocked slots")


# --- Апаратура


def list_equipment(db: Session) -> list[Equipment]:
    return db.query(Equipment).order_by(Equipment.room_id.nulls_first(), Equipment.category, Equipment.name).all()


def _check_room(db: Session, data: EquipmentIn) -> None:
    if data.room_id is not None and db.get(Room, data.room_id) is None:
        raise InvalidData("Room not found")


def create_equipment(db: Session, data: EquipmentIn) -> Equipment:
    _check_room(db, data)
    item = Equipment(**data.model_dump(mode="json"))
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def update_equipment(db: Session, equipment_id: int, data: EquipmentIn) -> Equipment:
    item = _get(db, Equipment, equipment_id, "Equipment")
    _check_room(db, data)
    for key, value in data.model_dump(mode="json").items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item


def delete_equipment(db: Session, equipment_id: int) -> None:
    """Списання = видалення. Рядки в минулих бронюваннях зникають (ON DELETE CASCADE),
    але з активних бронювань видаляти не даємо — спершу менеджер має їх змінити чи скасувати."""
    item = _get(db, Equipment, equipment_id, "Equipment")
    in_active = (
        db.query(BookingEquipment.booking_id)
        .join(Booking)
        .filter(
            BookingEquipment.equipment_id == equipment_id,
            Booking.status.in_(ACTIVE_STATUSES),
            Booking.end_time > datetime.now(UTC),
        )
        .first()
    )
    if in_active:
        raise InUse("Equipment is used in active bookings")
    _delete(db, item, "Equipment is used in bookings")
