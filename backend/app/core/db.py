from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

# pool_pre_ping: Neon (free) засинає після 5 хв простою і рве з'єднання — без перевірки
# перший запит після паузи падав з "SSL SYSCALL error: EOF detected"
engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Базовий клас для всіх моделей (моделі наслідуються від нього).
Base = declarative_base()


def get_db():
    """FastAPI-залежність: одна сесія БД на кожен запит."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
