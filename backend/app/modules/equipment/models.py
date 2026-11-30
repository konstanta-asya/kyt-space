import enum

from sqlalchemy import Column, ForeignKey, Integer, String

from app.core.db import Base


class EquipmentType(str, enum.Enum):
    STATIONARY = "stationary"
    PORTABLE = "portable"


class EquipmentStatus(str, enum.Enum):
    OK = "ok"
    REPAIR = "repair"
    # Списаної немає: списану апаратуру просто видаляють з бази


class Equipment(Base):
    __tablename__ = "equipment"

    id = Column(Integer, primary_key=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    name = Column(String(255), nullable=False)
    category = Column(String(50))  # Мікрофони, Шнури, Стійки, Апаратура, Інструменти, Аксесуари
    type = Column(String(20), nullable=False)
    status = Column(String(20), nullable=False, default=EquipmentStatus.OK.value)
    total_quantity = Column(Integer)
