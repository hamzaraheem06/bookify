// Book detail page. Three modes depending on status: REVIEW, COMPLETED, FAILED.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Download, Play, Save, Search, Trash2, Wand2 } from 'lucide-react';
import { audioSrc, deleteBook, generateAudio, getBook, getDefaultVoice, getVoices, saveReview } from '../api';
import type { Book, Voice } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { Player } from '../components/Player';
import { Cover } from '../components/Cover';

type DraftChapter = { title: string; content: string; included: boolean };

// Format seconds as m:ss (e.g. 8:42), matching the Figma design.
const fmtDuration = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function BookPage() {
  const { id } = useParams();
  const bookId = Number(id);
  const navigate = useNavigate();

  const [book, setBook] = useState<Book | null>(null);
  const [draft, setDraft] = useState<DraftChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [chapterQuery, setChapterQuery] = useState('');
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoice] = useState(getDefaultVoice());

  useEffect(() => {
    getVoices().then(setVoices).catch(() => {});
  }, []);

  const load = () =>
    getBook(bookId)
      .then((b) => {
        setBook(b);
        setDraft(b.chapters.map((c) => ({ title: c.title, content: c.content, included: c.included })));
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load book'))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  if (loading) return <p className="text-ink/50">Loading…</p>;
  if (error || !book) return <p className="text-clay">{error || 'Book not found'}</p>;

  const updateDraft = (i: number, patch: Partial<DraftChapter>) =>
    setDraft((d) => d.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  const handleSaveReview = async () => {
    setBusy(true); setError('');
    try {
      setBook(await saveReview(book.id, draft));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save review');
    } finally { setBusy(false); }
  };

  const handleGenerate = async () => {
    setBusy(true); setError('');
    try {
      await saveReview(book.id, draft);
      setBook(await generateAudio(book.id, voice));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not generate audio');
    } finally { setBusy(false); }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this book and its audio? This cannot be undone.')) return;
    await deleteBook(book.id);
    navigate('/library');
  };

  const isCompleted = book.status === 'COMPLETED';

  return (
    <>
      <Link to="/library" className="text-sm text-ink/50 hover:underline">← Back to library</Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-ink/40">Your audiobook</p>
          <h1 className="mt-1 font-display text-4xl font-medium text-ink">{book.title}</h1>
          <div className="mt-2"><StatusBadge status={book.status} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {voices.length > 0 &&
            ['REVIEW', 'FAILED', 'COMPLETED'].includes(book.status) && (
              <select
                className="rounded-lg border border-ink/15 bg-surface px-3 py-2.5 text-sm text-ink"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                aria-label="Narration voice"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            )}
          {(book.status === 'REVIEW' || book.status === 'FAILED') && (
            <button className="btn-primary" onClick={handleGenerate} disabled={busy}>
              <Wand2 size={16} /> {busy ? 'Generating…' : 'Generate audiobook'}
            </button>
          )}
          {book.status === 'COMPLETED' && (
            <button className="btn-secondary" onClick={handleGenerate} disabled={busy}>
              <Wand2 size={16} /> {busy ? 'Regenerating…' : 'Regenerate'}
            </button>
          )}
          {(book.status === 'REVIEW' || book.status === 'COMPLETED') && (
            <Link to={`/books/${book.id}/read`} className="btn-secondary">
              <BookOpen size={16} /> Read
            </Link>
          )}
          <button className="btn-secondary" onClick={handleDelete} aria-label="Delete book">
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </div>

      {error && <p className="mt-4 text-clay" role="alert">{error}</p>}
      {book.status === 'FAILED' && book.error_message && (
        <p className="mt-4 rounded-lg bg-clay/10 p-3 text-sm text-clay">{book.error_message}</p>
      )}

      {/* REVIEW: editable chapter list */}
      {book.status === 'REVIEW' && (
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="eyebrow text-ink/40">{draft.length} chapters found</p>
              <h2 className="mt-1 font-display text-2xl font-medium text-ink">Chapter structure</h2>
            </div>
            <button className="btn-secondary" onClick={handleSaveReview} disabled={busy}>
              <Save size={16} /> Save changes
            </button>
          </div>
          <div className="space-y-4">
            {draft.map((c, i) => (
              <div key={i} className="card p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cream text-sm font-semibold text-ink">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="flex-1">
                    <label htmlFor={`title-${i}`} className="field-label">Chapter title</label>
                    <input id={`title-${i}`} className="field-input" value={c.title}
                      onChange={(e) => updateDraft(i, { title: e.target.value })} />
                  </div>
                </div>
                <label htmlFor={`content-${i}`} className="field-label mt-3">Text</label>
                <textarea id={`content-${i}`} className="field-input min-h-24" value={c.content}
                  onChange={(e) => updateDraft(i, { content: e.target.value })} />
                <label className="mt-3 flex items-center gap-2 text-sm text-ink/70">
                  <input type="checkbox" className="h-4 w-4 accent-amber-600" checked={c.included}
                    onChange={(e) => updateDraft(i, { included: e.target.checked })} />
                  Include this chapter in the audiobook
                </label>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* COMPLETED: cover + metadata + chapter list + player */}
      {isCompleted && (
        <section className="mt-8">
          <div className="grid gap-8 md:grid-cols-[220px_1fr]">
            <div className="max-w-[220px]">
              <Cover book={book} size="lg" />
            </div>
            <div>
              <p className="eyebrow text-amber-700">Ready to play</p>
              <h2 className="mt-1 font-display text-2xl font-medium text-ink">{book.title}</h2>
              <p className="mt-1 text-ink/60">
                {book.chapters.length} chapters · English (US) · Avery voice
              </p>

              <h3 className="mt-6 font-display text-xl font-medium text-ink">Chapters</h3>

              {book.chapters.length > 3 && (
                <div className="relative mt-3">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    className="field-input pl-9"
                    placeholder="Search chapters by title or text…"
                    value={chapterQuery}
                    onChange={(e) => setChapterQuery(e.target.value)}
                    aria-label="Search chapters"
                  />
                </div>
              )}

              <ul className="mt-3 divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-surface">
                {book.chapters
                  .map((c, i) => ({ c, i }))
                  .filter(({ c }) => {
                    const q = chapterQuery.trim().toLowerCase();
                    return (
                      !q ||
                      c.title.toLowerCase().includes(q) ||
                      c.content.toLowerCase().includes(q)
                    );
                  })
                  .map(({ c, i }) => (
                  <li key={c.id} className="flex items-center">
                    <button
                      className="flex flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-cream/60 disabled:opacity-50"
                      onClick={() => setSelectedChapterId(c.id)}
                      disabled={!c.audio_url}
                    >
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-50 text-sm font-semibold text-amber-700">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="flex-1">
                        <span className="block font-medium text-ink">{c.title}</span>
                        <span className="block text-xs text-ink/50">
                          {c.audio_url ? fmtDuration(c.duration_seconds) : 'No audio'}
                        </span>
                      </span>
                      {c.audio_url && <Play size={16} className="text-amber-600" aria-hidden="true" />}
                    </button>
                    {c.audio_url && (
                      <a
                        href={`${audioSrc(c.audio_url)}&download=1`}
                        download
                        className="shrink-0 px-4 py-3 text-ink/40 hover:text-amber-700"
                        aria-label={`Download ${c.title}`}
                        title="Download audio"
                      >
                        <Download size={16} />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
              {chapterQuery.trim() &&
                !book.chapters.some(
                  (c) =>
                    c.title.toLowerCase().includes(chapterQuery.trim().toLowerCase()) ||
                    c.content.toLowerCase().includes(chapterQuery.trim().toLowerCase()),
                ) && (
                  <p className="mt-3 text-sm text-ink/50">No chapters match “{chapterQuery}”.</p>
                )}
            </div>
          </div>

          <Player
            key={selectedChapterId ?? book.last_chapter_id ?? 'first'}
            book={book}
            startChapterId={selectedChapterId ?? book.last_chapter_id}
            startPosition={selectedChapterId ? 0 : book.last_position_seconds}
          />
        </section>
      )}

      {(book.status === 'PROCESSING' || book.status === 'GENERATING') && (
        <p className="mt-6 text-ink/60">
          BookPilot is working on this book…{' '}
          <button className="underline" onClick={load}>refresh</button>
        </p>
      )}
    </>
  );
}