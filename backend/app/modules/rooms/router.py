from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.modules.auth.dependencies import get_optional_user
from app.modules.auth.models import User
from app.modules.equipment.models import Equipment, EquipmentStatus
from app.modules.equipment.schemas import EquipmentResponse
from app.modules.rooms.models import Room
from app.modules.rooms.schemas import RoomResponse

router = APIRouter()


def _get_visible_room(db: Session, room_id: int, user: User | None) -> Room:
    room = db.get(Room, room_id)
    if room is None or not room.visible_to(user):  # недоступна кімната = 404, не світимо, що вона є
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    return room


@router.get("", response_model=list[RoomResponse])
def list_rooms(user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    return [room for room in db.query(Room).order_by(Room.id) if room.visible_to(user)]


@router.get("/{room_id}", response_model=RoomResponse)
def get_room(room_id: int, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    return _get_visible_room(db, room_id, user)


@router.get("/{room_id}/equipment", response_model=list[EquipmentResponse])
def list_room_equipment(room_id: int, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    _get_visible_room(db, room_id, user)
    return (
        db.query(Equipment)
        .filter(Equipment.room_id == room_id, Equipment.status != EquipmentStatus.WRITTEN_OFF.value)
        .all()
    )
