# API reference

Base URL: `http://localhost:8000`. Interactive version: http://localhost:8000/docs

All `/api/books` routes need `Authorization: Bearer <token>` (from register or login)
and only ever return the caller's own books. Another user's book returns **404**.

## Authentication

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | `{email, password, display_name}` | 201 `{token, user_id, email, display_name}` | 409 email taken, 422 invalid email / password under 8 chars |
| POST | `/api/auth/login` | `{email, password}` | 200 same as above | 401 wrong email or password |
| GET | `/api/auth/me` | none | 200 same as above | 401 missing/expired token |
| PUT | `/api/auth/me` | `{display_name}` | 200 same as above | 422 empty name |

## Books

| Method | Path | Body / query | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/api/books` | multipart `file` (PDF, max 25 MB) | 201 book (status `REVIEW`, or `FAILED` if unreadable) | 400 not a PDF, 413 too large |
| GET | `/api/books` | none | 200 list of books, newest first | |
| GET | `/api/books/search` | `?q=text` | 200 books whose title contains `q` | |
| GET | `/api/books/{id}` | none | 200 book | 404 |
| PATCH | `/api/books/{id}` | `{title}` | 200 book | 422 empty or over 300 chars |
| PUT | `/api/books/{id}/chapters` | `[{title, content, included}, ...]` (the full new list) | 200 book (status `REVIEW`) | 400 empty list, 409 generating |
| POST | `/api/books/{id}/reopen` | none | 200 book back in `REVIEW` (re-reads the PDF if it has no chapters) | 409 generating |
| POST | `/api/books/{id}/generate` | `?voice=us` | **202** book in `GENERATING`; audio is made in the background | 400 unknown voice / no included chapter, 409 already generating |
| PUT | `/api/books/{id}/progress` | `{chapter_id, position_seconds}` | 200 book | 404 chapter not in this book |
| GET | `/api/books/{id}/chapters/{chapter_id}/audio` | `?token=<jwt>&download=1` | 200 audio file (mp3 or wav) | 401 bad token, 404 |
| DELETE | `/api/books/{id}` | none | 204, PDF and audio files removed | 409 generating |

### Book object

```json
{
  "id": 1, "title": "My Novel", "status": "COMPLETED", "error_message": null,
  "voice": "uk", "progress_done": 3, "progress_total": 3,
  "last_chapter_id": 2, "last_position_seconds": 42.5,
  "last_played_at": "2026-12-18T10:30:00", "created_at": "2026-12-18T10:00:00",
  "chapters": [
    {"id": 1, "order": 1, "title": "Chapter 1", "content": "...", "included": true,
     "audio_url": "/books/1/chapters/1/audio", "duration_seconds": 12.4}
  ]
}
```

`status` is one of `PROCESSING`, `REVIEW`, `GENERATING`, `COMPLETED`, `FAILED`.

## Other

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/health` | `{"status": "ok"}` |
| GET | `/api/voices` | `[{id, label}, ...]` for the voice picker |
