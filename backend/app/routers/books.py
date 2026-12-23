"""Book routes: upload, list, review, generate audio, listen, progress, search.

This is where most of BookPilot's dynamic features live. Every route is scoped to
the logged-in user, so people can only see and change their own books (CRUD +
database-backed search + per-user progress).
"""
import logging
import re
from datetime import datetime

import jwt
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import database
from ..config import settings
from ..auth import get_current_user
from ..database import get_db
from ..models import Book, Chapter, User
from ..pdf_processor import GTTS_VOICES, measure_duration, parse_pdf, synthesize_audio
from ..schemas import BookOut, BookUpdateIn, ChapterEditIn, ChapterOut, ProgressIn

logger = logging.getLogger("bookpilot.books")

router = APIRouter(prefix="/api/books", tags=["books"])

UPLOAD_DIR = settings.STORAGE_DIR / "uploads"
AUDIO_DIR = settings.STORAGE_DIR / "audio"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
AUDIO_DIR.mkdir(parents=True, exist_ok=True)


def serialize(book: Book) -> BookOut:
    """Convert a Book model into the response shape, building audio URLs."""
    chapters = [
        ChapterOut(
            id=c.id,
            order=c.order,
            title=c.title,
            content=c.content,
            included=c.included,
            audio_url=(
                f"/books/{book.id}/chapters/{c.id}/audio" if c.audio_filename else None
            ),
            duration_seconds=c.duration_seconds,
        )
        for c in book.chapters
    ]
    return BookOut(
        id=book.id,
        title=book.title,
        status=book.status,
        error_message=book.error_message,
        last_chapter_id=book.last_chapter_id,
        last_position_seconds=book.last_position_seconds,
        last_played_at=book.last_played_at,
        voice=book.voice or "us",
        progress_done=book.progress_done or 0,
        progress_total=book.progress_total or 0,
        created_at=book.created_at,
        chapters=chapters,
    )


def get_owned_book(book_id: int, user: User, db: Session) -> Book:
    """Fetch a book and make sure it belongs to the current user."""
    book = db.get(Book, book_id)
    if book is None or book.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Book not found")
    return book


def ensure_not_generating(book: Book) -> None:
    """Block changes while audio is being generated in the background."""
    if book.status == "GENERATING":
        raise HTTPException(
            status_code=409, detail="Audio is being generated for this book. Please wait."
        )


def remove_audio_files(chapters: list[Chapter]) -> None:
    """Delete the generated audio files of these chapters from disk."""
    for chapter in chapters:
        if chapter.audio_filename:
            (AUDIO_DIR / chapter.audio_filename).unlink(missing_ok=True)


def add_detected_chapters(book: Book, pdf_path: str, filename: str, db: Session) -> None:
    """Read the PDF and store its detected chapters (book status -> REVIEW).

    On a parse error the book is marked FAILED with a readable message instead.
    """
    try:
        parsed = parse_pdf(pdf_path, filename)
        for index, detected in enumerate(parsed.chapters, start=1):
            db.add(
                Chapter(
                    book_id=book.id,
                    order=index,
                    title=detected.title,
                    content=detected.content.strip(),
                    included=True,
                )
            )
        book.status = "REVIEW"
        book.error_message = None
    except Exception as exc:  # noqa: BLE001 - surface any parse error to the user
        book.status = "FAILED"
        book.error_message = f"Could not read this PDF: {exc}"[:500]


@router.post("", response_model=BookOut, status_code=201)
async def upload_book(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a PDF, then read it into reviewable chapters."""
    name = (file.filename or "book.pdf")
    if not name.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    data = await file.read()
    if len(data) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="That PDF is too large (25 MB max)")

    # Create the book row first so we have an id for the filename.
    # "My_Great_Book.pdf" -> "My Great Book" (the user can rename it later).
    title = name.rsplit(".", 1)[0].replace("_", " ").strip()[:300] or "Untitled"
    book = Book(owner_id=user.id, title=title, status="PROCESSING", pdf_filename=name)
    db.add(book)
    db.commit()
    db.refresh(book)

    pdf_path = UPLOAD_DIR / f"{book.id}.pdf"
    pdf_path.write_bytes(data)

    # Read the PDF and detect chapters (document-processing step).
    add_detected_chapters(book, str(pdf_path), name, db)

    db.commit()
    db.refresh(book)
    return serialize(book)


@router.get("", response_model=list[BookOut])
def list_books(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    books = db.scalars(
        select(Book).where(Book.owner_id == user.id).order_by(Book.created_at.desc())
    ).all()
    return [serialize(b) for b in books]


@router.get("/search", response_model=list[BookOut])
def search_books(
    q: str = Query(default=""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Database-backed search over the user's own book titles."""
    term = f"%{q.strip()}%"
    books = db.scalars(
        select(Book).where(Book.owner_id == user.id, Book.title.ilike(term))
    ).all()
    return [serialize(b) for b in books]


@router.get("/{book_id}", response_model=BookOut)
def get_book(book_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return serialize(get_owned_book(book_id, user, db))


@router.put("/{book_id}/chapters", response_model=BookOut)
def save_review(
    book_id: int,
    chapters: list[ChapterEditIn],
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save the user's edited chapter list from the review screen.

    The list is the whole new structure, so adding, deleting, reordering and
    merging chapters on the review screen all arrive here as one request.
    """
    book = get_owned_book(book_id, user, db)
    ensure_not_generating(book)
    if not chapters:
        raise HTTPException(status_code=400, detail="Keep at least one chapter")

    # Replace the existing chapters with the reviewed set (keeps it simple).
    # Their old audio no longer matches, so remove it from disk too.
    remove_audio_files(list(book.chapters))
    for existing in list(book.chapters):
        db.delete(existing)
    db.flush()

    for index, edited in enumerate(chapters, start=1):
        db.add(
            Chapter(
                book_id=book.id,
                order=index,
                title=edited.title or f"Chapter {index}",
                content=edited.content,
                included=edited.included,
            )
        )
    book.status = "REVIEW"
    book.last_chapter_id = None
    book.last_position_seconds = 0
    db.commit()
    db.refresh(book)
    return serialize(book)


@router.patch("/{book_id}", response_model=BookOut)
def rename_book(
    book_id: int,
    payload: BookUpdateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Rename a book."""
    book = get_owned_book(book_id, user, db)
    book.title = payload.title
    db.commit()
    db.refresh(book)
    return serialize(book)


@router.post("/{book_id}/reopen", response_model=BookOut)
def reopen_book(book_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Send a finished or failed book back to the review screen.

    Used for "Edit chapters" on a finished audiobook and for "Retry" on a failed
    one. If the PDF was never read successfully, it is read again.
    """
    book = get_owned_book(book_id, user, db)
    ensure_not_generating(book)
    if not book.chapters:
        add_detected_chapters(book, str(UPLOAD_DIR / f"{book.id}.pdf"), book.pdf_filename, db)
    else:
        book.status = "REVIEW"
        book.error_message = None
    db.commit()
    db.refresh(book)
    return serialize(book)


@router.post("/{book_id}/generate", response_model=BookOut, status_code=202)
def generate_audio(
    book_id: int,
    background_tasks: BackgroundTasks,
    voice: str = Query(default="us"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Start generating narration for every included chapter in the chosen voice.

    The work runs in the background so the request returns at once. The page
    then polls the book and shows progress ("12 of 26 chapters").
    """
    book = get_owned_book(book_id, user, db)
    ensure_not_generating(book)
    if voice not in GTTS_VOICES:
        raise HTTPException(status_code=400, detail="Unknown voice")
    to_generate = [c for c in book.chapters if c.included]
    if not to_generate:
        raise HTTPException(status_code=400, detail="Include at least one chapter first")

    book.status = "GENERATING"
    book.voice = voice
    book.error_message = None
    book.progress_done = 0
    book.progress_total = len(to_generate)
    db.commit()
    db.refresh(book)

    background_tasks.add_task(run_generation, book.id, voice)
    return serialize(book)


def run_generation(book_id: int, voice: str) -> None:
    """Background job: create audio chapter by chapter, saving progress as it goes.

    It opens its own database session because the request's session is closed
    once the response has been sent.
    """
    db = database.SessionLocal()
    try:
        book = db.get(Book, book_id)
        if book is None:
            return
        try:
            for chapter in book.chapters:
                if not chapter.included:
                    # Excluded chapters should not keep stale audio around.
                    remove_audio_files([chapter])
                    chapter.audio_filename = None
                    chapter.duration_seconds = 0
                    continue
                audio_bytes, duration, ext = synthesize_audio(chapter.content or chapter.title, voice)
                remove_audio_files([chapter])
                filename = f"{book.id}_{chapter.id}.{ext}"
                (AUDIO_DIR / filename).write_bytes(audio_bytes)
                chapter.audio_filename = filename
                # Prefer the real measured length so the list matches the player.
                measured = measure_duration(AUDIO_DIR / filename)
                chapter.duration_seconds = measured if measured else duration
                book.progress_done += 1
                db.commit()  # save each chapter so the page can show progress
            book.status = "COMPLETED"
            book.error_message = None
        except Exception as exc:  # noqa: BLE001
            logger.exception("Audio generation failed for book %s", book_id)
            book.status = "FAILED"
            book.error_message = f"Audio generation failed: {exc}"[:500]
        db.commit()
    finally:
        db.close()


def recover_interrupted_generation() -> None:
    """Mark books left in GENERATING (e.g. after a server restart) as failed."""
    db = database.SessionLocal()
    try:
        stuck = db.scalars(select(Book).where(Book.status == "GENERATING")).all()
        for book in stuck:
            book.status = "FAILED"
            book.error_message = "Audio generation was interrupted. Please try again."
        if stuck:
            db.commit()
    finally:
        db.close()


@router.delete("/{book_id}", status_code=204)
def delete_book(book_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    book = get_owned_book(book_id, user, db)
    ensure_not_generating(book)
    # Remove files from disk, then the database rows.
    (UPLOAD_DIR / f"{book.id}.pdf").unlink(missing_ok=True)
    remove_audio_files(list(book.chapters))
    db.delete(book)
    db.commit()


@router.put("/{book_id}/progress", response_model=BookOut)
def save_progress(
    book_id: int,
    payload: ProgressIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remember where the user stopped listening."""
    book = get_owned_book(book_id, user, db)
    if not any(c.id == payload.chapter_id for c in book.chapters):
        raise HTTPException(status_code=404, detail="Chapter not found in this book")
    book.last_chapter_id = payload.chapter_id
    book.last_position_seconds = max(0.0, payload.position_seconds)
    book.last_played_at = datetime.utcnow()
    db.commit()
    db.refresh(book)
    return serialize(book)


@router.get("/{book_id}/chapters/{chapter_id}/audio")
def get_audio(
    book_id: int,
    chapter_id: int,
    token: str = Query(default=""),
    download: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    """Stream a chapter's audio file.

    The HTML <audio> element cannot send an Authorization header, so the token is
    passed as a query parameter and verified here, keeping audio owner-scoped.
    """
    try:
        user_id = int(jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired session")

    book = db.get(Book, book_id)
    if book is None or book.owner_id != user_id:
        raise HTTPException(status_code=404, detail="Book not found")

    chapter = db.get(Chapter, chapter_id)
    if chapter is None or chapter.book_id != book_id or not chapter.audio_filename:
        raise HTTPException(status_code=404, detail="Audio not found")

    path = AUDIO_DIR / chapter.audio_filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="Audio file missing")
    is_mp3 = chapter.audio_filename.endswith(".mp3")
    media_type = "audio/mpeg" if is_mp3 else "audio/wav"

    # When downloading, send it as an attachment with a friendly filename.
    filename = None
    if download:
        ext = "mp3" if is_mp3 else "wav"
        safe = re.sub(r"[^\w\- ]", "", f"{book.title} - {chapter.title}")[:80].strip()
        filename = f"{safe or 'chapter'}.{ext}"

    return FileResponse(path, media_type=media_type, filename=filename)