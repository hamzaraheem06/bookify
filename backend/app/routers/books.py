"""Book routes: upload, list, search, view, review and delete.

Every route is scoped to the logged-in user, so people can only see and change
their own books (CRUD + database-backed search).
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..auth import get_current_user
from ..database import get_db
from ..models import Book, Chapter, User
from ..pdf_processor import parse_pdf
from ..schemas import BookOut, ChapterEditIn, ChapterOut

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
        chapters=chapters,
    )


def get_owned_book(book_id: int, user: User, db: Session) -> Book:
    """Fetch a book and make sure it belongs to the current user."""
    book = db.get(Book, book_id)
    if book is None or book.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Book not found")
    return book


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
    book = Book(owner_id=user.id, title=name.rsplit(".", 1)[0], status="PROCESSING", pdf_filename=name)
    db.add(book)
    db.commit()
    db.refresh(book)

    pdf_path = UPLOAD_DIR / f"{book.id}.pdf"
    pdf_path.write_bytes(data)

    # Read the PDF and detect chapters (document-processing step).
    try:
        parsed = parse_pdf(str(pdf_path), name)
        book.title = parsed.title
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
    except Exception as exc:  # noqa: BLE001 - surface any parse error to the user
        book.status = "FAILED"
        book.error_message = f"Could not read this PDF: {exc}"[:500]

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
    """Save the user's edited chapter list from the review screen."""
    book = get_owned_book(book_id, user, db)

    # Replace the existing chapters with the reviewed set (keeps it simple).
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
    db.commit()
    db.refresh(book)
    return serialize(book)


@router.delete("/{book_id}", status_code=204)
def delete_book(book_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    book = get_owned_book(book_id, user, db)
    # Remove files from disk, then the database rows.
    (UPLOAD_DIR / f"{book.id}.pdf").unlink(missing_ok=True)
    for chapter in book.chapters:
        if chapter.audio_filename:
            (AUDIO_DIR / chapter.audio_filename).unlink(missing_ok=True)
    db.delete(book)
    db.commit()
