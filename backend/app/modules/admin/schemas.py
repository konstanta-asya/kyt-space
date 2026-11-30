from datetime import time

from pydantic import BaseModel, Field, field_validator

from app.modules.auth.models import Role
from app.modules.bookings.models import BookingType
from app.modules.equipment.models import EquipmentStatus, EquipmentType


class RoleUpdate(BaseModel):
    role: Role


class RoomIn(BaseModel):
    """Повний опис кімнати (PUT замінює всі поля)."""

    name: str = Field(min_length=1, max_length=255)
    description: str | None = None
    capacity: int | None = Field(default=None, ge=0)
    area: float | None = Field(default=None, ge=0)
    photo_url: str | None = Field(default=None, max_length=500)
    is_members_only: bool = False
    open_from: time = time(9, 0)
    open_to: time = time(21, 0)
    booking_types: list[BookingType] = Field(min_length=1)  # перший — тип за замовчуванням

    @field_validator("open_from", "open_to")
    @classmethod
    def on_grid(cls, value: time) -> time:
        # сітка слотів 30 хв — інакше get_slots дасть криві слоти
        if value.minute % 30 or value.second or value.microsecond:
            raise ValueError("Time must be on the 30-minute grid (:00 or :30)")
        return value

    @field_validator("booking_types")
    @classmethod
    def unique_types(cls, value: list[BookingType]) -> list[BookingType]:
        return list(dict.fromkeys(value))


class EquipmentIn(BaseModel):
    """Повний опис позиції апаратури (PUT замінює всі поля)."""

    name: str = Field(min_length=1, max_length=255)
    room_id: int | None = None  # стаціонарне — у кімнаті, переносне — на складі (None)
    category: str | None = Field(default=None, max_length=50)
    type: EquipmentType
    status: EquipmentStatus = EquipmentStatus.OK
    total_quantity: int | None = Field(default=None, ge=0)
