"""Database models (tables).

BookPilot has three tables:
  - User     : a registered account
  - Book     : one uploaded PDF and its processing status
  - Chapter  : one detected chapter of a book, plus its generated audio

Statuses are kept as plain strings to stay easy to read and explain.
"""
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, Boolean, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

# Book lifecycle:
#   PROCESSING      -> PDF is being read and split into chapters
#   REVIEW          -> chapters detected, waiting for the user to review/edit
#   GENERATING      -> audio is being produced
#   COMPLETED       -> audio ready, book can be listened to
#   FAILED          -> something went wrong


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    display_name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    books: Mapped[list["Book"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )


class Book(Base):
    __tablename__ = "books"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(300), default="Untitled")
    status: Mapped[str] = mapped_column(String(30), default="PROCESSING")
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)
    pdf_filename: Mapped[str] = mapped_column(String(300))

    # Where the user last stopped listening (for "resume where you left off").
    last_chapter_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_position_seconds: Mapped[float] = mapped_column(Float, default=0)
    last_played_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Narration voice used for the latest generation (see GTTS_VOICES).
    voice: Mapped[str] = mapped_column(String(20), default="us")

    # Background generation progress: chapters finished out of chapters to do.
    progress_done: Mapped[int] = mapped_column(Integer, default=0)
    progress_total: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    owner: Mapped["User"] = relationship(back_populates="books")
    chapters: Mapped[list["Chapter"]] = relationship(
        back_populates="book",
        cascade="all, delete-orphan",
        order_by="Chapter.order",
    )


class Chapter(Base):
    __tablename__ = "chapters"

    id: Mapped[int] = mapped_column(primary_key=True)
    book_id: Mapped[int] = mapped_column(ForeignKey("books.id"), index=True)
    order: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(String(300))
    content: Mapped[str] = mapped_column(Text, default="")

    # Whether this chapter should be included when generating audio.
    included: Mapped[bool] = mapped_column(Boolean, default=True)

    # Filled in after audio generation.
    audio_filename: Mapped[str | None] = mapped_column(String(300), nullable=True)
    duration_seconds: Mapped[float] = mapped_column(Float, default=0)

    book: Mapped["Book"] = relationship(back_populates="chapters")
