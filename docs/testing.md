# Testing

## Running the tests

```powershell
cd backend
.\.venv\Scripts\Activate.ps1      # cmd: .venv\Scripts\activate.bat
python -m pytest -q
```

Expected result: **26 passed**.

`tests/conftest.py` sets up every test with an in-memory SQLite database, a fresh
temporary storage folder and the offline `mock` voice, so the tests never touch
real data and never call an online text-to-speech service.

## What is covered

| Area | Tests (file) |
| --- | --- |
| Registration and login | register + login + `/me`, duplicate email, weak password, wrong password (`test_api.py`) |
| Access control | books need a login; users cannot see each other's books; search only returns your own books (`test_api.py`); audio is owner-only and checks the token (`test_features.py`) |
| PDF processing | headed chapters are detected; PDFs without headings fall back to sections (`test_api.py`); a real PDF upload is split into chapters; non-PDFs are rejected (`test_features.py`) |
| Chapter review | reorder + merge + delete in one save; at least one chapter required; rename a book (`test_features.py`) |
| Background generation | runs in the background and reports progress; excluded chapters get no audio; unknown voice / nothing included rejected; changes blocked while generating; interrupted runs marked failed (`test_features.py`) |
| Retry | finished book can be reopened for editing; a failed PDF can be read again (`test_features.py`) |
| Listening | progress is saved and must belong to the book; audio length is measured (`test_api.py`, `test_features.py`) |
| Clean-up | deleting a book removes its PDF and audio files (`test_features.py`) |
| Upgrades | an old database file gets the new columns (`test_features.py`) |

## Manual checks (done before submission)

- Full flow in the browser: sign up → upload → edit chapters (add, move, merge) →
  rename → generate with a chosen voice → watch progress → play, seek, change speed,
  sleep timer → resume after reload → search → filter and sort the library → delete.
- Layout at 375 px (phone), 768 px (tablet), 1024 px and 1280 px (desktop), in light
  and dark mode.
- `npm run build` (TypeScript type-check + production build) passes.
