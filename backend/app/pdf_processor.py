"""Document processing: read a PDF and split it into chapters.

Text is read with pypdf. Chapters are found with simple heading rules
("Chapter 1", "1. Introduction", short Title Case lines); if a PDF has no
headings, its pages are grouped into evenly sized sections instead.
"""
import json
import math
import re
import struct
import wave
import io
from dataclasses import dataclass, field
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from gtts import gTTS
from mutagen.mp3 import MP3

from pypdf import PdfReader

from .config import settings


GTTS_VOICES = {
    "us": {"label": "English (US)", "lang": "en", "tld": "com"},
    "uk": {"label": "English (UK)", "lang": "en", "tld": "co.uk"},
    "in": {"label": "English (India)", "lang": "en", "tld": "co.in"},
    "au": {"label": "English (Australia)", "lang": "en", "tld": "com.au"},
    "ca": {"label": "English (Canada)", "lang": "en", "tld": "ca"},
    "fr": {"label": "French", "lang": "fr", "tld": "com"},
    "es": {"label": "Spanish", "lang": "es", "tld": "com"},
    "hi": {"label": "Hindi", "lang": "hi", "tld": "com"},
    "ur": {"label": "Urdu", "lang": "ur", "tld": "com"},
}

# A line that looks like the start of a chapter, e.g. "Chapter 1", "CHAPTER II",
# "1. Introduction", or a short all-caps heading.
CHAPTER_RE = re.compile(r"^\s*(chapter\s+\w+|\d+\s*[.)]\s+.+)", re.IGNORECASE)
MOCK_AUDIO_MAX_SECONDS = 10.0


@dataclass
class DetectedChapter:
    title: str
    content: str = ""


@dataclass
class ParsedPdf:
    title: str
    chapters: list[DetectedChapter] = field(default_factory=list)


def extract_pages(pdf_path: str) -> list[str]:
    """Return the text of each page of the PDF."""
    reader = PdfReader(pdf_path)
    return [(page.extract_text() or "") for page in reader.pages]


def _looks_like_heading(line: str) -> bool:
    line = line.strip()
    if not line or len(line) > 80:
        return False
    if CHAPTER_RE.match(line):
        return True
    # Short line in Title Case or UPPER CASE, with no sentence-ending period.
    words = line.split()
    if 1 <= len(words) <= 8 and not line.endswith(".") and line[0].isupper():
        return line.isupper() or line.istitle()
    return False


def detect_chapters(pages: list[str]) -> list[DetectedChapter]:
    """Split the full text into chapters using heading heuristics.

    If no headings are found, fall back to grouping pages into evenly sized
    sections so every book still produces reviewable chapters.
    """
    full_text = "\n".join(pages)
    lines = [ln for ln in full_text.splitlines()]

    chapters: list[DetectedChapter] = []
    current: DetectedChapter | None = None

    for line in lines:
        if _looks_like_heading(line):
            current = DetectedChapter(title=line.strip(), content="")
            chapters.append(current)
        elif current is not None:
            if line.strip():
                current.content += line.strip() + " "

    # Keep only chapters that actually have some text.
    chapters = [c for c in chapters if c.content.strip()]

    if chapters:
        return chapters

    # --- Fallback: no headings detected, split pages into ~5 sections ---
    non_empty = [p.strip() for p in pages if p.strip()]
    if not non_empty:
        return [DetectedChapter(title="Chapter 1", content="(No readable text found in this PDF.)")]

    section_count = min(5, len(non_empty))
    per_section = math.ceil(len(non_empty) / section_count)
    for index in range(section_count):
        chunk = non_empty[index * per_section : (index + 1) * per_section]
        if chunk:
            chapters.append(
                DetectedChapter(title=f"Section {index + 1}", content=" ".join(chunk))
            )
    return chapters


def parse_pdf(pdf_path: str, original_filename: str) -> ParsedPdf:
    """Read a PDF and return a title plus its detected chapters."""
    pages = extract_pages(pdf_path)
    title = original_filename.rsplit(".", 1)[0].replace("_", " ").strip() or "Untitled"
    return ParsedPdf(title=title, chapters=detect_chapters(pages))


def estimate_duration(text: str) -> float:
    """Rough spoken length: ~150 words per minute (used only as a fallback)."""
    words = max(1, len(text.split()))
    return float(max(1, round(words / 150 * 60)))


def measure_duration(audio_path: str | Path) -> float:
    """Return the duration of a generated WAV or MP3 file in seconds."""
    path = Path(audio_path)
    if path.suffix.lower() == ".wav":
        with wave.open(str(path), "rb") as audio:
            return audio.getnframes() / audio.getframerate()
    return float(MP3(str(path)).info.length)


def _mock_audio(text: str) -> tuple[bytes, float, str]:
    """Create an offline WAV tone whose length roughly matches spoken text."""
    duration = min(estimate_duration(text), MOCK_AUDIO_MAX_SECONDS)
    sample_rate = 8000
    cycle = b"".join(
        struct.pack("<h", int(1800 * math.sin(2 * math.pi * index / 20)))
        for index in range(20)
    )
    samples = sample_rate * int(duration)
    audio_buffer = io.BytesIO()
    with wave.open(audio_buffer, "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(sample_rate)
        audio.writeframes(cycle * (samples // 20) + cycle[: (samples % 20) * 2])
    return audio_buffer.getvalue(), duration, "wav"


def _gtts_audio(text: str, voice: str) -> tuple[bytes, float, str]:
    voice_settings = GTTS_VOICES[voice]
    audio_buffer = io.BytesIO()
    gTTS(
        text=text,
        lang=voice_settings["lang"],
        tld=voice_settings["tld"],
    ).write_to_fp(audio_buffer)
    audio_bytes = audio_buffer.getvalue()
    duration = float(MP3(io.BytesIO(audio_bytes)).info.length)
    return audio_bytes, duration, "mp3"


def _elevenlabs_audio(text: str) -> tuple[bytes, float, str]:
    if not settings.ELEVENLABS_API_KEY:
        raise ValueError("ELEVENLABS_API_KEY is required when TTS_PROVIDER=elevenlabs")
    endpoint = (
        "https://api.elevenlabs.io/v1/text-to-speech/"
        f"{settings.ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128"
    )
    request = Request(
        endpoint,
        data=json.dumps(
            {"text": text, "model_id": settings.ELEVENLABS_MODEL_ID}
        ).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "xi-api-key": settings.ELEVENLABS_API_KEY,
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=60) as response:
            audio_bytes = response.read()
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"ElevenLabs request failed ({exc.code}): {detail}") from exc
    except URLError as exc:
        raise RuntimeError(f"ElevenLabs request failed: {exc.reason}") from exc
    duration = float(MP3(io.BytesIO(audio_bytes)).info.length)
    return audio_bytes, duration, "mp3"


def synthesize_audio(text: str, voice: str = "us") -> tuple[bytes, float, str]:
    """Convert text to audio using the configured provider and selected voice."""
    if not text or not text.strip():
        raise ValueError("Text cannot be empty.")
    if voice not in GTTS_VOICES:
        raise ValueError(f"Unknown voice: {voice}")

    provider = settings.TTS_PROVIDER.lower()
    text_limit = settings.TTS_MAX_CHARS
    if provider in {"gtts", "elevenlabs"} and text_limit > 0:
        text = text[:text_limit]

    if provider == "mock":
        return _mock_audio(text)
    if provider == "gtts":
        return _gtts_audio(text, voice)
    if provider == "elevenlabs":
        return _elevenlabs_audio(text)
    raise ValueError(f"Unsupported TTS_PROVIDER: {settings.TTS_PROVIDER}")
