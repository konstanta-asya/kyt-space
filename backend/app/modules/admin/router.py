from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.modules.admin import service
from app.modules.admin.schemas import EquipmentIn, RoleUpdate, RoomIn
from app.modules.auth.dependencies import require_role
from app.modules.auth.models import Role
from app.modules.auth.schemas import UserResponse
from app.modules.equipment.schemas import EquipmentResponse
from app.modules.rooms.schemas import RoomResponse

# Уся адмінка — лише для суперадміна
router = APIRouter(dependencies=[Depends(require_role(Role.SUPERADMIN))])

_STATUS_CODES = {
    service.NotFound: status.HTTP_404_NOT_FOUND,
    service.Forbidden: status.HTTP_403_FORBIDDEN,
    service.InvalidData: status.HTTP_400_BAD_REQUEST,
    service.InUse: status.HTTP_409_CONFLICT,
}


def _call(fn, *args):
    try:
        return fn(*args)
    except service.AdminError as err:
        raise HTTPException(status_code=_STATUS_CODES[type(err)], detail=str(err)) from err


# --- Користувачі


@router.get("/users", response_model=list[UserResponse])
def list_users(db: Session = Depends(get_db)):
    return service.list_users(db)


@router.patch("/users/{user_id}", response_model=UserResponse)
def set_role(user_id: int, data: RoleUpdate, db: Session = Depends(get_db)):
    return _call(service.set_role, db, user_id, data.role)


# --- Кімнати (список — звичайний GET /rooms: суперадмін бачить усі)


@router.post("/rooms", response_model=RoomResponse, status_code=status.HTTP_201_CREATED)
def create_room(data: RoomIn, db: Session = Depends(get_db)):
    return _call(service.create_room, db, data)


@router.put("/rooms/{room_id}", response_model=RoomResponse)
def update_room(room_id: int, data: RoomIn, db: Session = Depends(get_db)):
    return _call(service.update_room, db, room_id, data)


@router.delete("/rooms/{room_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_room(room_id: int, db: Session = Depends(get_db)):
    _call(service.delete_room, db, room_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Апаратура


@router.get("/equipment", response_model=list[EquipmentResponse])
def list_equipment(db: Session = Depends(get_db)):
    return service.list_equipment(db)


@router.post("/equipment", response_model=EquipmentResponse, status_code=status.HTTP_201_CREATED)
def create_equipment(data: EquipmentIn, db: Session = Depends(get_db)):
    return _call(service.create_equipment, db, data)


@router.put("/equipment/{equipment_id}", response_model=EquipmentResponse)
def update_equipment(equipment_id: int, data: EquipmentIn, db: Session = Depends(get_db)):
    return _call(service.update_equipment, db, equipment_id, data)


@router.delete("/equipment/{equipment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_equipment(equipment_id: int, db: Session = Depends(get_db)):
    _call(service.delete_equipment, db, equipment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
