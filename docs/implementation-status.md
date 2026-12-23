# Implementation status

Status at submission (December 2026).

| Area | Status |
| --- | --- |
| Accounts (register, login, profile, logout) | Done |
| PDF upload, text extraction, chapter detection | Done |
| Chapter review: edit, include/exclude, add, delete, reorder, merge, rename book | Done |
| Background audio generation with live progress | Done |
| Voices: 9 accents/languages, remembered per book | Done |
| Player: controls, speed, volume, sleep timer, shortcuts, download, resume | Done |
| Library: stats, continue listening, filter by status, sort | Done |
| Search: book titles and chapters within a book | Done |
| Reading mode (light/sepia/night) and app-wide dark mode | Done |
| Retry failed books (generate again or re-read the PDF) | Done |
| Responsive layout (phone, tablet, desktop) | Done and checked |
| Automated tests | 26 backend tests passing |
| Documentation | README + `docs/` |

## Known limits

- **Scanned PDFs** (images of pages) have no text layer, so BookPilot cannot read
  them; this would need OCR.
- **Background generation runs inside the API process.** It is enough for a class
  project; a production service would use a job queue so work survives restarts
  (today an interrupted book is marked failed and can be retried).
- **gTTS needs internet** and reads at most `TTS_MAX_CHARS` characters per chapter
  (3000 by default) to keep generation quick.
- The default `mock` voice is a placeholder tone for offline demos, not speech.
