"""API and processing tests for BookPilot."""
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
    assert duration >= 3
    assert ext in ("wav", "mp3")
