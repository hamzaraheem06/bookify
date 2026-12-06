// Computes how far a user has listened through a book (0–1), using the saved
// last chapter + position and the chapters' durations.
import type { Book } from './types';

export function listenProgress(book: Book): number {
  const chapters = book.chapters.filter((c) => c.audio_url);
  const total = chapters.reduce((sum, c) => sum + c.duration_seconds, 0);
  if (total <= 0 || book.last_chapter_id == null) return 0;

  const idx = chapters.findIndex((c) => c.id === book.last_chapter_id);
  if (idx < 0) return 0;

  const before = chapters.slice(0, idx).reduce((sum, c) => sum + c.duration_seconds, 0);
  const pct = (before + (book.last_position_seconds || 0)) / total;
  return Math.max(0, Math.min(1, pct));
}

// True when a book has been started but not (almost) finished.
export function isInProgress(book: Book): boolean {
  const p = listenProgress(book);
  return p > 0 && p < 0.98;
}