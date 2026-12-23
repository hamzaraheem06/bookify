"""Document processing: read a PDF and split it into chapters.

Text is read with pypdf. Chapters are found with simple heading rules
("Chapter 1", "1. Introduction", short Title Case lines); if a PDF has no
headings, its pages are grouped into evenly sized sections instead.
"""
import math
import re
from dataclasses import dataclass, field
import io
from gtts import gTTS
from mutagen.mp3 import MP3

from pypdf import PdfReader

# A line that looks like the start of a chapter, e.g. "Chapter 1", "CHAPTER II",
# "1. Introduction", or a short all-caps heading.
CHAPTER_RE = re.compile(r"^\s*(chapter\s+\w+|\d+\s*[.)]\s+.+)", re.IGNORECASE)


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

def synthesize_audio(text: str) -> tuple[bytes, float, str]:
    """Convert text into speech and return audio bytes, duration, and extension."""

    if not text or not text.strip():
        raise ValueError("Text cannot be empty.")

    audio_buffer = io.BytesIO()

    tts = gTTS(text=text, lang="en")
    tts.write_to_fp(audio_buffer)

    audio_buffer.seek(0)
    audio_bytes = audio_buffer.read()

    audio_buffer.seek(0)
    duration = float(MP3(audio_buffer).info.length)

    return audio_bytes, duration, "mp3"