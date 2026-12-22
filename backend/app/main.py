"""BookPilot API entry point.

Creates the FastAPI app, enables CORS for the frontend, creates the database
tables on startup, and registers the auth and books routers.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, add_missing_columns, engine
from . import models  # noqa: F401 - ensures models are registered before create_all
from .pdf_processor import GTTS_VOICES
from .routers import auth, books

# Create tables if they do not exist yet (simple alternative to migrations), and
# add any columns that an older database file is missing.
Base.metadata.create_all(bind=engine)
add_missing_columns()

# A server restart stops any audio generation that was running; mark those
# books as failed so the user can retry instead of waiting forever.
books.recover_interrupted_generation()

app = FastAPI(title="BookPilot API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(books.router)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/voices")
def voices():
    """List the selectable narration voices (accents/languages)."""
    return [{"id": key, "label": v["label"]} for key, v in GTTS_VOICES.items()]
