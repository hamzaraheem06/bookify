"""Request and response shapes (Pydantic models).

These define exactly what data the API accepts and returns, and give us free
server-side validation (e.g. a password must be at least 8 characters).
"""
import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# ----- Authentication -----
class RegisterIn(BaseModel):
    email: str
    password: str
    display_name: str = "BookPilot listener"

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Please enter a valid email address")
        return v

    @field_validator("password")
    @classmethod
    def strong_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class LoginIn(BaseModel):
    email: str
    password: str


class UpdateMeIn(BaseModel):
    display_name: str

    @field_validator("display_name")
    @classmethod
    def valid_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name cannot be empty")
        return v[:120]


class AuthOut(BaseModel):
    token: str
    user_id: int
    email: str
    display_name: str


# ----- Books and chapters -----
class ChapterOut(BaseModel):
    id: int
    order: int
    title: str
    content: str
    included: bool
    audio_url: str | None
    duration_seconds: float

    model_config = ConfigDict(from_attributes=True)


class BookOut(BaseModel):
    id: int
    title: str
    status: str
    error_message: str | None
    last_chapter_id: int | None
    last_position_seconds: float
    last_played_at: datetime | None = None
    voice: str = "us"
    progress_done: int = 0
    progress_total: int = 0
    created_at: datetime | None = None
    chapters: list[ChapterOut] = []

    model_config = ConfigDict(from_attributes=True)


class ChapterEditIn(BaseModel):
    """One chapter as sent back from the review screen."""
    title: str = Field(default="", max_length=300)
    content: str = ""
    included: bool = True


class BookUpdateIn(BaseModel):
    """Rename a book."""
    title: str

    @field_validator("title")
    @classmethod
    def valid_title(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Title cannot be empty")
        if len(v) > 300:
            raise ValueError("Title must be 300 characters or fewer")
        return v


class ProgressIn(BaseModel):
    chapter_id: int
    position_seconds: float