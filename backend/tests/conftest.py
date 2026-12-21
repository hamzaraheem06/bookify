"""Shared test setup.

Runs every test against a fresh in-memory SQLite database so tests never touch
the real data. Provides a FastAPI test client and a direct database session.
"""
import os
import tempfile

# Force safe test settings before the app (and its .env file) is loaded:
# an in-memory database, the offline mock voice, and a throwaway storage folder,
# so tests never touch real data or call an online text-to-speech service.
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWT_SECRET"] = "test-secret"
os.environ["TTS_PROVIDER"] = "mock"
os.environ["STORAGE_DIR"] = tempfile.mkdtemp(prefix="bookpilot-test-")

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# Patch the engine to a shared in-memory database before the app is imported.
import app.database as database

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
database.engine = engine
database.SessionLocal = TestingSessionLocal

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

Base.metadata.create_all(bind=engine)


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = _override_get_db


@pytest.fixture(autouse=True)
def clean_tables():
    """Reset all tables before each test for isolation."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
