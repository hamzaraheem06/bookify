"""Database setup using SQLAlchemy.

Defines the engine (the connection to the database), a session factory used by
each request, the declarative Base that all models inherit from, and a FastAPI
dependency (`get_db`) that hands a session to a route and closes it afterwards.
"""
from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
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


def add_missing_columns() -> None:
    """Add columns that newer versions of the models define but an existing
    database file does not have yet.

    `create_all` only creates missing *tables*, so without this an older
    bookpilot.db would crash after a model gains a column. This is a tiny
    stand-in for a migration tool, enough for this project's simple tables.
    """
    inspector = inspect(engine)
    with engine.begin() as conn:
        for table in Base.metadata.sorted_tables:
            if not inspector.has_table(table.name):
                continue
            existing = {col["name"] for col in inspector.get_columns(table.name)}
            for column in table.columns:
                if column.name in existing:
                    continue
                col_type = column.type.compile(dialect=engine.dialect)
                default = column.default.arg if column.default is not None else None
                sql = f'ALTER TABLE {table.name} ADD COLUMN "{column.name}" {col_type}'
                if isinstance(default, (int, float, str)) and not callable(default):
                    value = f"'{default}'" if isinstance(default, str) else str(default)
                    sql += f" DEFAULT {value}"
                conn.execute(text(sql))


def get_db() -> Generator[Session, None, None]:
    """Yield a database session for one request, then close it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
