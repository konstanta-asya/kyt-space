from sqlalchemy import Boolean, Column, Integer, Numeric, String, Text, Time
from sqlalchemy.dialects.postgresql import ARRAY

from app.core.db import Base
from app.modules.auth.models import Role, has_role


class Room(Base):
    __tablename__ = "rooms"

    id = Column(Integer, primary_key=True)
    name = Column(String(255), nullable=False)
    description = Column(Text)
    capacity = Column(Integer)
    area = Column(Numeric)
    photo_url = Column(String(500))
    is_members_only = Column(Boolean, nullable=False, default=False)
    open_from = Column(Time, nullable=False, server_default="09:00")
    open_to = Column(Time, nullable=False, server_default="21:00")
    # Які типи бронювань дозволені (значення BookingType); перший — тип за замовчуванням.
    # Репетиційні — rehearsal, звукарська — rental/podcast, Лаунж і Переговорка — event.
    booking_types = Column(ARRAY(String(20)), nullable=False, server_default="{rehearsal}")

    def visible_to(self, user) -> bool:
        """Лаунж і Переговорку (is_members_only) бачать лише кутівці й вище; гостям і клієнтам їх не показуємо."""
        return not self.is_members_only or (user is not None and has_role(user.role, Role.KUTIVETS))
