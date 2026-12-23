# BookPilot

BookPilot is a web application that turns PDF books into audiobooks. A user signs
up, uploads a PDF, reviews and edits the chapters BookPilot detects, generates
narration in the voice they choose, and listens in a built-in player that
remembers where they stopped.

Course project for **Web Engineering**.

## Team

| Member | Area |
| --- | --- |
| Hamza Raheem | Backend (API, database, authentication, background generation) |
| Muhammad Uzair | Frontend (React UI, pages, player, chapter editor, library) |
| Ahmad Mahad | Document processing, text-to-speech, testing, documentation |

## Features

- **Accounts:** sign up, log in, edit your display name (PBKDF2-hashed passwords, JWT sessions).
- **Upload:** drag-and-drop a PDF (25 MB max); the server extracts the text and detects chapters.
- **Chapter review:** edit titles and text, include or exclude chapters, **add, delete,
  reorder and merge** chapters, and **rename the book**, all before generating audio.
- **Background narration:** audio is generated in the background with a **live progress
  bar** ("Narrating chapter 12 of 26"); you can leave the page while it runs. A server
  restart marks unfinished books as failed so they can be retried.
- **Voices:** 9 accents and languages (English US/UK/India/Australia/Canada, French,
  Spanish, Hindi, Urdu). Each book remembers the voice it was narrated in.
- **Player:** play/pause, seek, ±15/30 s skip, previous/next chapter, speed, volume,
  sleep timer, keyboard shortcuts, per-chapter download, and **resume where you left off**.
  On phones the player folds its extra options away to stay small.
- **Library:** stats, "Continue listening", **filter by status** (ready, needs review,
  generating, failed) and **sort** by recently added, recently played or title.
- **Search:** search your book titles (server side) and the chapters inside a book.
- **Reading mode** with light, sepia and night themes; **dark mode** for the whole app.
- **Retry:** a failed book can be generated again, or its PDF read again.
- **Private by design:** every book, chapter, audio file and progress record is
  scoped to its owner; other users get "not found".
- **Responsive:** sidebar on desktop, menu and compact player on phones.

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router
- **Backend:** FastAPI (Python 3.11), SQLAlchemy 2, JWT auth, FastAPI background tasks
- **Database:** SQLite by default (zero setup); PostgreSQL supported via `DATABASE_URL`
- **Document processing:** `pypdf` for text extraction, heading rules for chapter detection
- **Text-to-speech:** offline placeholder tone (default), free Google TTS (`gtts`), or ElevenLabs

## Project structure

```
backend/
  app/
    main.py            app setup, CORS, routers, startup checks
    config.py          settings from environment / .env
    database.py        SQLAlchemy engine, session, adding new columns to old databases
    models.py          User, Book, Chapter tables
    schemas.py         request/response validation
    auth.py            password hashing + JWT
    pdf_processor.py   PDF text extraction, chapter detection, text-to-speech
    routers/
      auth.py          register, login, me, update profile
      books.py         upload, list, search, rename, review, reopen, generate,
                       progress, audio streaming, delete
  tests/               pytest suite (26 tests)
frontend/
  src/
    api.ts             API client
    auth.tsx           login state (React context)
    App.tsx            routes
    components/        Navbar, Sidebar, Player, ChapterEditor, GenerationProgress, ...
    pages/             Landing, Login, Signup, Library, Upload, Search, Book, Reader, Settings
docs/                  architecture, API reference, testing, user guide
```

## Setup

You need **Python 3.11** and **Node.js 20+**.

### 1. Backend

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1          # cmd: .venv\Scripts\activate.bat   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
Copy-Item .env.example .env            # optional; the defaults work as-is
uvicorn app.main:app --reload
```

The API runs at http://localhost:8000. Interactive docs: http://localhost:8000/docs

To use PostgreSQL instead of SQLite, start it with `docker compose up -d db` and
set `DATABASE_URL` in `.env` to the PostgreSQL URL shown in `.env.example`
(also `pip install "psycopg[binary]"`).

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, create an account, and upload a PDF. The Vite dev
server forwards `/api` requests to the backend on port 8000.

## Testing

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m pytest -q
```

The tests use an in-memory database, a temporary storage folder and the offline
voice, so they never touch your data or the internet. See `docs/testing.md`.

## Configuration notes

- `TTS_PROVIDER` chooses how narration is produced:
  - `mock` (default): offline placeholder tone, no setup.
  - `gtts`: **free** real voice via Google TTS (needs internet, no API key). The voice
    (accent/language) is chosen per book.
  - `elevenlabs`: highest quality; set `ELEVENLABS_API_KEY` (small free quota).
  `TTS_MAX_CHARS` caps characters sent per chapter (0 = no limit). If a provider is
  unavailable or errors, generation is marked failed with an error so it can be retried.
- Upgrading from an older `bookpilot.db` needs no action: missing columns are added
  on startup.
- Secrets (the real `.env`) and the `storage/` folder are git-ignored and must
  never be committed.
