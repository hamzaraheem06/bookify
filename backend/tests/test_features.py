"""Tests for uploading, reviewing, generating and listening to books."""
import io
import wave

from sqlalchemy import create_engine, inspect, text

from app import database
from app.models import Book
from app.routers.books import AUDIO_DIR, UPLOAD_DIR


def make_pdf(pages: list[str]) -> bytes:
    """Build a tiny valid PDF with one line of text per page (no extra libraries)."""
    objects = ["<< /Type /Catalog /Pages 2 0 R >>"]
    kids = " ".join(f"{4 + i * 2} 0 R" for i in range(len(pages)))
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>")
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    for i, page_text in enumerate(pages):
        lines = page_text.split("\n")
        ops = "BT /F1 12 Tf 72 720 Td 14 TL " + " ".join(f"({ln}) Tj T*" for ln in lines) + " ET"
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 3 0 R >> >> /Contents {5 + i * 2} 0 R >>"
        )
        objects.append(f"<< /Length {len(ops)} >>\nstream\n{ops}\nendstream")
    out = "%PDF-1.4\n"
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{number} 0 obj\n{body}\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    out += "".join(f"{o:010d} 00000 n \n" for o in offsets)
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF"
    return out.encode("latin-1")


SAMPLE_PDF = make_pdf(
    [
        "Chapter 1\nThe journey begins on a quiet morning.",
        "Chapter 2\nA storm arrives over the hills.",
        "Chapter 3\nEveryone finds their way home.",
    ]
)


def login(client, email="reader@test.com"):
    res = client.post(
        "/api/auth/register",
        json={"email": email, "password": "password123", "display_name": "Reader"},
    )
    return {"Authorization": f"Bearer {res.json()['token']}"}


def upload(client, headers, name="My_Novel.pdf", data=SAMPLE_PDF):
    return client.post("/api/books", headers=headers, files={"file": (name, data, "application/pdf")})


# ---------- Upload and review ----------
def test_upload_detects_chapters(client):
    headers = login(client)
    res = upload(client, headers)
    assert res.status_code == 201
    book = res.json()
    assert book["title"] == "My Novel"
    assert book["status"] == "REVIEW"
    assert [c["title"] for c in book["chapters"]] == ["Chapter 1", "Chapter 2", "Chapter 3"]


def test_upload_rejects_non_pdf(client):
    headers = login(client)
    res = client.post("/api/books", headers=headers, files={"file": ("notes.txt", b"hi", "text/plain")})
    assert res.status_code == 400


def test_review_can_reorder_merge_and_delete_chapters(client):
    headers = login(client)
    book = upload(client, headers).json()
    c1, c2, c3 = book["chapters"]
    # New structure: chapter 3 first, then chapters 1+2 merged into one.
    edited = [
        {"title": c3["title"], "content": c3["content"], "included": True},
        {"title": "Part One", "content": c1["content"] + " " + c2["content"], "included": True},
    ]
    res = client.put(f"/api/books/{book['id']}/chapters", headers=headers, json=edited)
    assert res.status_code == 200
    assert [c["title"] for c in res.json()["chapters"]] == ["Chapter 3", "Part One"]


def test_review_needs_at_least_one_chapter(client):
    headers = login(client)
    book = upload(client, headers).json()
    res = client.put(f"/api/books/{book['id']}/chapters", headers=headers, json=[])
    assert res.status_code == 400


def test_rename_book(client):
    headers = login(client)
    book = upload(client, headers).json()
    res = client.patch(f"/api/books/{book['id']}", headers=headers, json={"title": "  Better Name "})
    assert res.status_code == 200
    assert res.json()["title"] == "Better Name"
    empty = client.patch(f"/api/books/{book['id']}", headers=headers, json={"title": "   "})
    assert empty.status_code == 422


# ---------- Background audio generation ----------
def test_generation_runs_in_background_and_reports_progress(client):
    headers = login(client)
    book = upload(client, headers).json()
    res = client.post(f"/api/books/{book['id']}/generate?voice=uk", headers=headers)
    assert res.status_code == 202
    # The test client runs background tasks right after the response, so the
    # book is finished by the time we read it again.
    done = client.get(f"/api/books/{book['id']}", headers=headers).json()
    assert done["status"] == "COMPLETED"
    assert done["voice"] == "uk"
    assert done["progress_done"] == done["progress_total"] == 3
    assert all(c["audio_url"] for c in done["chapters"])
    audio_response = client.get(
        f"/api{done['chapters'][0]['audio_url']}",
        params={"token": headers["Authorization"].split()[1]},
    )
    assert audio_response.status_code == 200
    assert audio_response.headers["content-type"].startswith("audio/wav")
    with wave.open(io.BytesIO(audio_response.content), "rb") as audio:
        assert audio.getnframes() > 0
        assert any(audio.readframes(audio.getnframes()))


def test_excluded_chapters_get_no_audio(client):
    headers = login(client)
    book = upload(client, headers).json()
    chapters = [{"title": c["title"], "content": c["content"], "included": i == 0}
                for i, c in enumerate(book["chapters"])]
    client.put(f"/api/books/{book['id']}/chapters", headers=headers, json=chapters)
    client.post(f"/api/books/{book['id']}/generate", headers=headers)
    done = client.get(f"/api/books/{book['id']}", headers=headers).json()
    assert done["progress_total"] == 1
    assert [bool(c["audio_url"]) for c in done["chapters"]] == [True, False, False]


def test_generate_validates_input(client):
    headers = login(client)
    book = upload(client, headers).json()
    assert client.post(f"/api/books/{book['id']}/generate?voice=klingon", headers=headers).status_code == 400
    none_included = [{"title": c["title"], "content": c["content"], "included": False}
                     for c in book["chapters"]]
    client.put(f"/api/books/{book['id']}/chapters", headers=headers, json=none_included)
    assert client.post(f"/api/books/{book['id']}/generate", headers=headers).status_code == 400


def test_changes_blocked_while_generating(client, db):
    headers = login(client)
    book = upload(client, headers).json()
    db.get(Book, book["id"]).status = "GENERATING"
    db.commit()
    assert client.post(f"/api/books/{book['id']}/generate", headers=headers).status_code == 409
    assert client.delete(f"/api/books/{book['id']}", headers=headers).status_code == 409


def test_interrupted_generation_is_marked_failed(client, db):
    from app.routers.books import recover_interrupted_generation

    headers = login(client)
    book = upload(client, headers).json()
    db.get(Book, book["id"]).status = "GENERATING"
    db.commit()
    recover_interrupted_generation()
    after = client.get(f"/api/books/{book['id']}", headers=headers).json()
    assert after["status"] == "FAILED"
    assert "interrupted" in after["error_message"]


def test_reopen_sends_book_back_to_review(client):
    headers = login(client)
    book = upload(client, headers).json()
    client.post(f"/api/books/{book['id']}/generate", headers=headers)
    res = client.post(f"/api/books/{book['id']}/reopen", headers=headers)
    assert res.status_code == 200
    assert res.json()["status"] == "REVIEW"


def test_retry_rereads_a_pdf_that_failed(client):
    headers = login(client)
    book = upload(client, headers, data=b"%PDF-1.4 broken").json()
    assert book["status"] == "FAILED"
    # Replace the stored file with a readable PDF, then retry.
    (UPLOAD_DIR / f"{book['id']}.pdf").write_bytes(SAMPLE_PDF)
    res = client.post(f"/api/books/{book['id']}/reopen", headers=headers)
    assert res.json()["status"] == "REVIEW"
    assert len(res.json()["chapters"]) == 3


# ---------- Listening ----------
def test_audio_is_owner_only(client):
    owner = login(client, "owner@test.com")
    other = login(client, "other@test.com")
    book = upload(client, owner).json()
    client.post(f"/api/books/{book['id']}/generate", headers=owner)
    chapter = client.get(f"/api/books/{book['id']}", headers=owner).json()["chapters"][0]
    owner_token = owner["Authorization"].split()[1]
    other_token = other["Authorization"].split()[1]
    url = f"/api{chapter['audio_url']}"
    assert client.get(url, params={"token": owner_token}).status_code == 200
    assert client.get(url, params={"token": other_token}).status_code == 404
    assert client.get(url, params={"token": "not-a-token"}).status_code == 401


def test_progress_is_saved_and_checked(client):
    headers = login(client)
    book = upload(client, headers).json()
    chapter_id = book["chapters"][1]["id"]
    res = client.put(f"/api/books/{book['id']}/progress", headers=headers,
                     json={"chapter_id": chapter_id, "position_seconds": 42.5})
    assert res.status_code == 200
    assert res.json()["last_chapter_id"] == chapter_id
    assert res.json()["last_played_at"] is not None
    wrong = client.put(f"/api/books/{book['id']}/progress", headers=headers,
                       json={"chapter_id": 999999, "position_seconds": 1})
    assert wrong.status_code == 404


def test_delete_removes_pdf_and_audio_files(client):
    headers = login(client)
    book = upload(client, headers).json()
    client.post(f"/api/books/{book['id']}/generate", headers=headers)
    audio_files = list(AUDIO_DIR.glob(f"{book['id']}_*"))
    assert audio_files
    assert client.delete(f"/api/books/{book['id']}", headers=headers).status_code == 204
    assert not (UPLOAD_DIR / f"{book['id']}.pdf").exists()
    assert not any(f.exists() for f in audio_files)


# ---------- Database upgrades ----------
def test_old_database_gets_new_columns(monkeypatch, tmp_path):
    old = create_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with old.begin() as conn:
        conn.execute(text(
            "CREATE TABLE books (id INTEGER PRIMARY KEY, owner_id INTEGER, title VARCHAR(300), "
            "status VARCHAR(30), error_message VARCHAR(500), pdf_filename VARCHAR(300), "
            "last_chapter_id INTEGER, last_position_seconds FLOAT, created_at DATETIME)"
        ))
    monkeypatch.setattr(database, "engine", old)
    database.add_missing_columns()
    columns = {c["name"] for c in inspect(old).get_columns("books")}
    assert {"voice", "progress_done", "progress_total", "last_played_at"} <= columns
