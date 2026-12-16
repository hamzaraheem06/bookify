"""BookPilot API entry point.

Creates the FastAPI app, enables CORS for the frontend, creates the database
tables on startup, and registers the feature routers.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, engine
from . import models  # noqa: F401 - ensures models are registered before create_all
from .routers import auth, books

# Create tables if they do not exist yet (simple alternative to migrations).
Base.metadata.create_all(bind=engine)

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
