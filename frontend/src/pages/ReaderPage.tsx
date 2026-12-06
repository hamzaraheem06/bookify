// Distraction-free reading view for a book's text, with cozy reading themes
// (Light / Sepia / Night) and adjustable font size. Independent of the app's
// own light/dark theme so reading stays comfortable either way.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowLeft, Minus, Plus } from 'lucide-react';
import { getBook } from '../api';
import type { Book } from '../types';

type ReaderTheme = { bg: string; fg: string; muted: string; panel: string; border: string };

const THEMES: Record<string, ReaderTheme> = {
  light: { bg: '#faf7ef', fg: '#2b2a26', muted: '#8a8578', panel: '#fffdf8', border: '#e7e0d2' },
  sepia: { bg: '#f3e7cf', fg: '#5b4636', muted: '#9c855f', panel: '#f8efdc', border: '#e3d3b0' },
  night: { bg: '#141a22', fg: '#c9d1d9', muted: '#6b7682', panel: '#1b222c', border: '#2a333f' },
};

export function ReaderPage() {
  const { id } = useParams();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState('');
  const [idx, setIdx] = useState(0);
  const [themeKey, setThemeKey] = useState(
    () => localStorage.getItem('bookpilot_reader_theme') || 'light',
  );
  const [size, setSize] = useState(() => Number(localStorage.getItem('bookpilot_reader_size')) || 19);

  useEffect(() => {
    getBook(Number(id))
      .then(setBook)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load book'));
  }, [id]);

  useEffect(() => localStorage.setItem('bookpilot_reader_theme', themeKey), [themeKey]);
  useEffect(() => localStorage.setItem('bookpilot_reader_size', String(size)), [size]);

  // Keyboard: left/right arrows change chapter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIdx((i) => Math.min((book?.chapters.length ?? 1) - 1, i + 1));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [book]);

  const t = THEMES[themeKey] ?? THEMES.light;

  if (error) return <div style={{ padding: 40, color: '#b00' }}>{error}</div>;
  if (!book) return <div style={{ padding: 40, color: t.muted, background: t.bg, minHeight: '100vh' }}>Loading…</div>;

  const chapter = book.chapters[idx];

  return (
    <div style={{ background: t.bg, color: t.fg, minHeight: '100vh' }}>
      {/* Top bar */}
      <header
        style={{ background: t.panel, borderBottom: `1px solid ${t.border}` }}
        className="sticky top-0 z-10"
      >
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Link
            to={`/books/${id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium"
            style={{ color: t.muted }}
          >
            <ArrowLeft size={16} /> Back to book
          </Link>

          <div className="flex items-center gap-4">
            {/* Theme picker */}
            <div className="flex items-center gap-1.5">
              {([
                ['light', '#faf7ef'],
                ['sepia', '#f3e7cf'],
                ['night', '#141a22'],
              ] as const).map(([key, swatch]) => (
                <button
                  key={key}
                  onClick={() => setThemeKey(key)}
                  aria-label={`${key} theme`}
                  title={key[0].toUpperCase() + key.slice(1)}
                  className="h-6 w-6 rounded-full"
                  style={{
                    background: swatch,
                    border: themeKey === key ? '2px solid #E08A2C' : `1px solid ${t.border}`,
                  }}
                />
              ))}
            </div>

            {/* Font size */}
            <div className="flex items-center gap-1" style={{ color: t.fg }}>
              <button
                onClick={() => setSize((s) => Math.max(15, s - 1))}
                aria-label="Smaller text"
                className="grid h-7 w-7 place-items-center rounded-md"
                style={{ border: `1px solid ${t.border}` }}
              >
                <Minus size={14} />
              </button>
              <button
                onClick={() => setSize((s) => Math.min(28, s + 1))}
                aria-label="Larger text"
                className="grid h-7 w-7 place-items-center rounded-md"
                style={{ border: `1px solid ${t.border}` }}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Reading column */}
      <main className="mx-auto max-w-3xl px-6 py-10 pb-28">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: t.muted }}
        >
          {book.title} · Chapter {idx + 1} of {book.chapters.length}
        </p>
        <h1 className="mt-2 font-display text-3xl font-medium leading-tight sm:text-4xl">
          {chapter.title}
        </h1>

        <div
          className="mt-8 whitespace-pre-wrap"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: `${size}px`, lineHeight: 1.85 }}
        >
          {chapter.content?.trim() || 'This chapter has no readable text.'}
        </div>

        {/* Chapter navigation */}
        <div className="mt-12 flex items-center justify-between border-t pt-6" style={{ borderColor: t.border }}>
          <button
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            disabled={idx === 0}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-30"
            style={{ border: `1px solid ${t.border}` }}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <span className="text-sm" style={{ color: t.muted }}>
            {idx + 1} / {book.chapters.length}
          </span>
          <button
            onClick={() => setIdx((i) => Math.min(book.chapters.length - 1, i + 1))}
            disabled={idx === book.chapters.length - 1}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-30"
            style={{ border: `1px solid ${t.border}` }}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      </main>
    </div>
  );
}