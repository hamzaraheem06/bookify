"""Database setup using SQLAlchemy.

Defines the engine (the connection to the database), a session factory used by
each request, the declarative Base that all models inherit from, and a FastAPI
dependency (`get_db`) that hands a session to a route and closes it afterwards.
"""
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings

# SQLite needs a special flag to allow use across threads; other databases don't.
connect_args = (
    {"check_same_thread": False}
    if settings.DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """Parent class for every database model."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session for one request, then close it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
