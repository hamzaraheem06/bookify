# Architecture

BookPilot is a single-page React app talking to a FastAPI JSON API. The API stores
data with SQLAlchemy (SQLite by default, PostgreSQL optional) and keeps uploaded
PDFs and generated audio as files in `backend/storage/`.

```
Browser (React + Vite, port 5173)
   │  /api/...  (JSON, JWT in the Authorization header)
   ▼
FastAPI app (port 8000)
   ├─ routers/auth.py     register, login, profile
   ├─ routers/books.py    books, chapters, generation, progress, audio
   ├─ pdf_processor.py    pypdf text extraction, chapter detection, text-to-speech
   └─ background task     generates audio chapter by chapter
   │
   ├─ SQLAlchemy ──► bookpilot.db (users, books, chapters)
   └─ files ───────► storage/uploads/{book}.pdf, storage/audio/{book}_{chapter}.mp3|wav
```

## Data model

| Table | Key columns |
| --- | --- |
| `users` | email (unique), password_hash (PBKDF2-SHA256 + salt), display_name |
| `books` | owner_id → users, title, status, error_message, pdf_filename, voice, progress_done, progress_total, last_chapter_id, last_position_seconds, last_played_at, created_at |
| `chapters` | book_id → books, order, title, content, included, audio_filename, duration_seconds |

Deleting a user deletes their books; deleting a book deletes its chapters and files.

## Book lifecycle

```
upload ──► PROCESSING ──► REVIEW ──generate──► GENERATING ──► COMPLETED
               │              ▲                     │              │
               └──► FAILED ◄──┼─────────────────────┘              │
                      │       └──── reopen ("Edit chapters") ◄─────┘
                      └──── reopen ("Read PDF again") / generate ("Try again")
```

## Key design decisions

- **One app instead of API + worker.** The original plan had a separate worker
  process and a job table. FastAPI's `BackgroundTasks` gives the same user experience
  (the request returns at once, the page shows progress) with one process to run.
  Progress is stored on the book (`progress_done` / `progress_total`) after every
  chapter, and the page polls `GET /api/books/{id}` every 1.5 seconds.
- **Interrupted work is recovered.** On startup, books still marked `GENERATING`
  are set to `FAILED` with a clear message, so they never stay stuck.
- **Review sends the whole chapter list.** Adding, deleting, reordering and merging
  are done in the browser; saving replaces the book's chapters in one request.
  Old audio for replaced chapters is deleted from disk.
- **No migration tool.** `create_all` makes missing tables and `add_missing_columns()`
  adds new columns to an existing database file, which is enough for three tables.
- **Ownership checks everywhere.** Every book route loads the book through
  `get_owned_book`, which returns 404 (not 403) for other users' books so ids
  cannot be probed. Audio URLs carry the JWT as a query parameter because the HTML
  `<audio>` element cannot send headers; the server verifies it the same way.
- **Text-to-speech providers are swappable.** `synthesize_audio()` picks mock, gTTS
  or ElevenLabs from `TTS_PROVIDER` and falls back to the offline tone on any error.
