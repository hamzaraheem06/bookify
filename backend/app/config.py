"""Application configuration.

All settings are read from environment variables (loaded from the .env file by
run scripts), with sensible defaults so the app runs with zero setup on SQLite.
Keeping this in one small module makes it easy to explain where every setting
comes from.
"""
import os
from pathlib import Path

# Load variables from a .env file if python-dotenv is available. This is optional:
# if the package is missing we just rely on the real environment variables.
try:
    from dotenv import load_dotenv

    load_dotenv()
except Exception:
    pass

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings:
    # Database connection string. SQLite by default (a single local file).
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./bookpilot.db")

    # Secret key used to sign JSON Web Tokens for login sessions.
    JWT_SECRET: str = os.getenv("JWT_SECRET", "change-me-to-a-long-random-string")
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))  # 24 hours

    # Folder where uploaded PDFs and generated audio files live.
    STORAGE_DIR: Path = Path(os.getenv("STORAGE_DIR", str(BASE_DIR / "storage")))

    # Largest PDF we accept, in bytes (25 MB default).
    MAX_UPLOAD_BYTES: int = int(os.getenv("MAX_UPLOAD_BYTES", str(25 * 1024 * 1024)))

    # Text-to-speech provider:
    #   "mock"       — offline placeholder tone, no setup (default)
    #   "gtts"       — free Google TTS, real voice, no key (needs internet + gtts)
    #   "elevenlabs" — highest quality, needs an API key and has a small free quota
    TTS_PROVIDER: str = os.getenv("TTS_PROVIDER", "mock")
    GTTS_LANG: str = os.getenv("GTTS_LANG", "en")
    ELEVENLABS_API_KEY: str = os.getenv("ELEVENLABS_API_KEY", "")
    ELEVENLABS_VOICE_ID: str = os.getenv("ELEVENLABS_VOICE_ID", "JBFqnCBsd6RMkjVDRZzb")
    ELEVENLABS_MODEL_ID: str = os.getenv("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2")
    # Cap characters sent per chapter to protect your TTS credits (0 = no cap).
    TTS_MAX_CHARS: int = int(os.getenv("TTS_MAX_CHARS", "3000"))

    # Which website origins may call this API (CORS).
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]


settings = Settings()

# Make sure the storage folder exists at startup.
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
