# BookPilot documentation

## Current documentation (matches the code)

| Document | What it covers |
| --- | --- |
| [architecture.md](architecture.md) | How the app is built: frontend, API, database, background generation |
| [api-reference.md](api-reference.md) | Every API endpoint, its input and its responses |
| [testing.md](testing.md) | What the automated tests cover and how to run them |
| [user-guide.md](user-guide.md) | How to use BookPilot, page by page |
| [implementation-status.md](implementation-status.md) | What is finished, what was checked, known limits |

## Original design plan (documents 00–12)

Files `00-idea-recap-and-vision.md` to `12-research-notes-and-sources.md` are the
**original V1 plan** written at the start of the project. That plan used a separate
worker process, Alembic migrations and chunk/job tables. During implementation the
team simplified the design to a single FastAPI app with background tasks and three
tables (see `architecture.md` for the reasons). The plan is kept for reference; where
it disagrees with the documents above, the documents above are correct.
