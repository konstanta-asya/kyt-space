from fastapi import APIRouter, Depends
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.modules.auth.dependencies import get_optional_user
from app.modules.auth.models import User
from app.modules.equipment.models import Equipment, EquipmentStatus
from app.modules.equipment.schemas import EquipmentResponse
from app.modules.rooms.models import Room

router = APIRouter()


@router.get("", response_model=list[EquipmentResponse])
def list_equipment(
    room_id: int | None = None, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)
):
    # Апаратуру кімнат лише для кутівців (Лаунж, Переговорка) не показуємо тим, хто цих кімнат не бачить
    hidden = [room.id for room in db.query(Room) if not room.visible_to(user)]
    query = db.query(Equipment).filter(
        Equipment.status != EquipmentStatus.WRITTEN_OFF.value,  # списаної фізично вже немає
        or_(Equipment.room_id.is_(None), Equipment.room_id.not_in(hidden)),
    )
    if room_id is not None:
        query = query.filter(Equipment.room_id == room_id)
    return query.all()
