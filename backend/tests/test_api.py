"""API and processing tests for BookPilot."""
import io
import wave

from app.models import Book
from app.pdf_processor import detect_chapters, synthesize_audio


def register(client, email="a@test.com", password="password123", name="Alpha"):
    return client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "display_name": name},
    )


# ---------- Authentication ----------
def test_register_and_login(client):
    res = register(client)
    assert res.status_code == 201
    token = res.json()["token"]
    assert token

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "a@test.com"

    login = client.post("/api/auth/login", json={"email": "a@test.com", "password": "password123"})
    assert login.status_code == 200


def test_duplicate_email_rejected(client):
    register(client)
    again = register(client)
    assert again.status_code == 409


def test_weak_password_rejected(client):
    res = client.post(
        "/api/auth/register",
        json={"email": "b@test.com", "password": "short", "display_name": "B"},
    )
    assert res.status_code == 422  # validation error


def test_wrong_password_rejected(client):
    register(client)
    res = client.post("/api/auth/login", json={"email": "a@test.com", "password": "wrongpass"})
    assert res.status_code == 401


# ---------- Authorization / ownership ----------
def test_books_require_authentication(client):
    assert client.get("/api/books").status_code == 401


def test_users_cannot_see_each_others_books(client, db):
    token_a = register(client, email="a@test.com").json()["token"]
    token_b = register(client, email="b@test.com", name="Beta").json()["token"]

    # Give user A a book directly in the database.
    user_a_id = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {token_a}"}
    ).json()["user_id"]
    book = Book(owner_id=user_a_id, title="A secret book", status="REVIEW", pdf_filename="x.pdf")
    db.add(book)
    db.commit()
    db.refresh(book)

    # Owner can read it; the other user gets 404.
    assert client.get(
        f"/api/books/{book.id}", headers={"Authorization": f"Bearer {token_a}"}
    ).status_code == 200
    assert client.get(
        f"/api/books/{book.id}", headers={"Authorization": f"Bearer {token_b}"}
    ).status_code == 404


def test_search_only_returns_own_books(client, db):
    token_a = register(client, email="a@test.com").json()["token"]
    token_b = register(client, email="b@test.com", name="Beta").json()["token"]
    user_a_id = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {token_a}"}
    ).json()["user_id"]
    db.add(Book(owner_id=user_a_id, title="Dune", status="REVIEW", pdf_filename="d.pdf"))
    db.commit()

    a_results = client.get(
        "/api/books/search?q=dune", headers={"Authorization": f"Bearer {token_a}"}
    )
    b_results = client.get(
        "/api/books/search?q=dune", headers={"Authorization": f"Bearer {token_b}"}
    )
    assert len(a_results.json()) == 1
    assert len(b_results.json()) == 0


# ---------- Document processing ----------
def test_detects_headed_chapters():
    pages = ["Chapter 1\nAlpha content here.", "Chapter 2\nBeta content here."]
    chapters = detect_chapters(pages)
    assert len(chapters) == 2
    assert chapters[0].title == "Chapter 1"


def test_falls_back_when_no_headings():
    chapters = detect_chapters(["plain text " * 20, "more text " * 20])
    assert len(chapters) >= 1


def test_audio_duration_matches_wav_length():
    audio, duration, ext = synthesize_audio("word " * 200)
    assert len(audio) > 44  # more than just a WAV header
    assert 1 <= duration <= 10
    assert ext == "wav"
    with wave.open(io.BytesIO(audio), "rb") as wav:
        assert wav.getnframes() / wav.getframerate() == duration


def test_voice_list_matches_supported_voice_ids(client):
    response = client.get("/api/voices")
    assert response.status_code == 200
    assert {voice["id"] for voice in response.json()} == {
        "us", "uk", "in", "au", "ca", "fr", "es", "hi", "ur"
    }
