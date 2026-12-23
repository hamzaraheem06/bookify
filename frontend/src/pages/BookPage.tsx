// Book detail page. What it shows depends on the book's status:
//   REVIEW      -> chapter editor (add, delete, reorder, merge) + Generate
//   GENERATING  -> live progress while audio is made in the background
//   COMPLETED   -> cover, chapter list and the audiobook player
//   FAILED      -> the error and a way to retry
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Check, Download, Pencil, Play, RotateCcw, Save, Search, Trash2, Wand2, X } from 'lucide-react';
import {
  audioSrc,
  deleteBook,
  generateAudio,
  getBook,
  getDefaultVoice,
  getVoices,
  renameBook,
  reopenBook,
  saveReview,
} from '../api';
import type { Book, Voice } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { Player } from '../components/Player';
import { Cover } from '../components/Cover';
import { ChapterEditor } from '../components/ChapterEditor';
import { GenerationProgress } from '../components/GenerationProgress';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { toDraft, type DraftChapter } from '../chapterDraft';

// Format seconds as m:ss (e.g. 8:42).
const fmtDuration = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// How often to check on a book while its audio is being generated.
const POLL_MS = 1500;

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

// What gets sent to the server (the editor's `key` is only for React).
const toPayload = (draft: DraftChapter[]) =>
  draft.map(({ title, content, included }) => ({ title, content, included }));

export function BookPage() {
  const { id } = useParams();
  const bookId = Number(id);
  const navigate = useNavigate();

  const [book, setBook] = useState<Book | null>(null);
  const [draft, setDraft] = useState<DraftChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [chapterQuery, setChapterQuery] = useState('');
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoice] = useState(getDefaultVoice());
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [confirmation, setConfirmation] = useState<'reopen' | 'delete' | null>(null);

  // Replace the book and reset the editor's draft to match it.
  const showBook = (b: Book) => {
    setBook(b);
    setDraft(toDraft(b.chapters));
  };

  useEffect(() => {
    getVoices().then(setVoices).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    getBook(bookId)
      .then((b) => {
        showBook(b);
        // Books that were narrated before keep their voice; new ones use the default.
        if (b.progress_total > 0) setVoice(b.voice);
      })
      .catch((e) => setError(errorText(e, 'Could not load book')))
      .finally(() => setLoading(false));
  }, [bookId]);

  // While audio is generating, check on the book until it finishes.
  const status = book?.status;
  useEffect(() => {
    if (status !== 'GENERATING') return;
    const timer = setInterval(() => {
      getBook(bookId)
        .then((b) => {
          if (b.status === 'GENERATING') setBook(b);
          else {
            showBook(b);
            if (b.status === 'COMPLETED') setNotice('Your audiobook is ready. Press play below.');
          }
        })
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [status, bookId]);

  // Unsaved edits on the review screen?
  const dirty = useMemo(
    () =>
      !!book &&
      JSON.stringify(toPayload(draft)) !==
        JSON.stringify(book.chapters.map(({ title, content, included }) => ({ title, content, included }))),
    [book, draft],
  );

  // Warn before closing the tab with unsaved chapter edits.
  useEffect(() => {
    if (!dirty || book?.status !== 'REVIEW') return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty, book?.status]);

  if (loading) return <p className="text-ink/50">Loading…</p>;
  if (!book) return <p className="text-clay">{error || 'Book not found'}</p>;

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (e) {
      setError(errorText(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveReview = () =>
    run(async () => {
      showBook(await saveReview(book.id, toPayload(draft)));
      setNotice('Chapters saved.');
    }, 'Could not save chapters');

  const handleGenerate = () =>
    run(async () => {
      if (book.status === 'REVIEW') await saveReview(book.id, toPayload(draft));
      setBook(await generateAudio(book.id, voice));
    }, 'Could not start audio generation');

  // "Edit chapters" on a finished book, or "Retry" on a failed one.
  const handleReopen = () => {
    if (book.status === 'COMPLETED') {
      setConfirmation('reopen');
      return;
    }
    void run(async () => showBook(await reopenBook(book.id)), 'Could not reopen this book');
  };

  const handleDelete = () => setConfirmation('delete');

  const confirmDelete = () => {
    setConfirmation(null);
    void run(async () => {
      await deleteBook(book.id);
      navigate('/library');
    }, 'Could not delete this book');
  };

  const confirmReopen = () => {
    setConfirmation(null);
    void run(async () => showBook(await reopenBook(book.id)), 'Could not reopen this book');
  };

  const startRename = () => {
    setTitleDraft(book.title);
    setEditingTitle(true);
  };
  const saveRename = () =>
    run(async () => {
      const updated = await renameBook(book.id, titleDraft);
      setBook((b) => (b ? { ...b, title: updated.title } : b));
      setEditingTitle(false);
    }, 'Could not rename this book');

  const isCompleted = book.status === 'COMPLETED';
  const isGenerating = book.status === 'GENERATING';
  const voiceLabel = voices.find((v) => v.id === book.voice)?.label;
  const playableCount = book.chapters.filter((c) => c.audio_url).length;
  const query = chapterQuery.trim().toLowerCase();
  const visibleChapters = book.chapters
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => !query || c.title.toLowerCase().includes(query) || c.content.toLowerCase().includes(query));

  return (
    <>
      <ConfirmDialog
        open={confirmation === 'delete'}
        title="Delete this audiobook?"
        description="The book, uploaded PDF, chapters, and generated audio will be permanently deleted."
        confirmLabel="Delete audiobook"
        danger
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmDelete}
      />
      <ConfirmDialog
        open={confirmation === 'reopen'}
        title="Edit completed chapters?"
        description="The current audio will be replaced when you generate the audiobook again."
        confirmLabel="Edit chapters"
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmReopen}
      />
      <Link to="/library" className="text-sm text-ink/50 hover:underline">← Back to library</Link>

      <div className="mt-3 flex flex-col gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-ink/40">Your audiobook</p>
          {editingTitle ? (
            <form
              className="mt-2 flex max-w-xl items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void saveRename();
              }}
            >
              <input
                className="field-input font-display text-xl"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                maxLength={300}
                aria-label="Book title"
                autoFocus
              />
              <button type="submit" className="btn-primary px-3" disabled={busy || !titleDraft.trim()} aria-label="Save title">
                <Check size={16} />
              </button>
              <button type="button" className="btn-secondary px-3" onClick={() => setEditingTitle(false)} aria-label="Cancel renaming">
                <X size={16} />
              </button>
            </form>
          ) : (
            <div className="mt-1 flex items-start gap-2">
              <h1 className="break-words font-display text-3xl font-medium text-ink sm:text-4xl">{book.title}</h1>
              <button
                className="mt-1.5 shrink-0 rounded-lg p-1.5 text-ink/40 hover:bg-ink/5 hover:text-ink"
                onClick={startRename}
                aria-label="Rename book"
                title="Rename"
              >
                <Pencil size={16} />
              </button>
            </div>
          )}
          <div className="mt-2"><StatusBadge status={book.status} /></div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {voices.length > 0 && ['REVIEW', 'FAILED', 'COMPLETED'].includes(book.status) && book.chapters.length > 0 && (
            <select
              className="rounded-xl border border-ink/15 bg-surface px-3 py-2.5 text-sm text-ink"
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              aria-label="Narration voice"
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>{v.label}</option>
              ))}
            </select>
          )}
          {book.status === 'REVIEW' && (
            <button className="btn-primary" onClick={handleGenerate} disabled={busy}>
              <Wand2 size={16} /> Generate audiobook
            </button>
          )}
          {book.status === 'FAILED' && book.chapters.length > 0 && (
            <button className="btn-primary" onClick={handleGenerate} disabled={busy}>
              <RotateCcw size={16} /> Try again
            </button>
          )}
          {book.status === 'FAILED' && book.chapters.length === 0 && (
            <button className="btn-primary" onClick={handleReopen} disabled={busy}>
              <RotateCcw size={16} /> Read PDF again
            </button>
          )}
          {isCompleted && (
            <>
              <button className="btn-secondary" onClick={handleGenerate} disabled={busy}>
                <Wand2 size={16} /> Regenerate
              </button>
              <button className="btn-secondary" onClick={handleReopen} disabled={busy}>
                <Pencil size={16} /> Edit chapters
              </button>
            </>
          )}
          {book.chapters.length > 0 && !isGenerating && (
            <Link to={`/books/${book.id}/read`} className="btn-secondary">
              <BookOpen size={16} /> Read
            </Link>
          )}
          {!isGenerating && (
            <button className="btn-secondary" onClick={handleDelete} disabled={busy} aria-label="Delete book">
              <Trash2 size={16} /> Delete
            </button>
          )}
        </div>
      </div>

      {error && <p className="mt-4 rounded-lg bg-clay/10 p-3 text-sm text-clay" role="alert">{error}</p>}
      {notice && !error && <p className="mt-4 rounded-lg bg-sage/15 p-3 text-sm text-ink/80" role="status">{notice}</p>}
      {book.status === 'FAILED' && book.error_message && (
        <p className="mt-4 rounded-lg bg-clay/10 p-3 text-sm text-clay">{book.error_message}</p>
      )}

      {isGenerating && <GenerationProgress done={book.progress_done} total={book.progress_total} />}

      {/* REVIEW: editable chapter list */}
      {book.status === 'REVIEW' && (
        <section className="mt-8">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow text-ink/40">{draft.length} chapter{draft.length === 1 ? '' : 's'}</p>
              <h2 className="mt-1 font-display text-2xl font-medium text-ink">Review the chapters</h2>
            </div>
            <div className="flex items-center gap-3">
              {dirty && <span className="text-sm text-amber-700">Unsaved changes</span>}
              <button className="btn-secondary" onClick={handleSaveReview} disabled={busy || !dirty}>
                <Save size={16} /> Save changes
              </button>
            </div>
          </div>
          <ChapterEditor draft={draft} onChange={setDraft} />
          <div className="mt-6 flex justify-end">
            <button className="btn-primary" onClick={handleGenerate} disabled={busy}>
              <Wand2 size={16} /> Generate audiobook
            </button>
          </div>
        </section>
      )}

      {/* COMPLETED: cover + metadata + chapter list + player */}
      {isCompleted && (
        <section className="mt-8">
          <div className="grid gap-8 md:grid-cols-[220px_1fr]">
            <div className="mx-auto w-full max-w-[180px] md:mx-0 md:max-w-[220px]">
              <Cover book={book} size="lg" />
            </div>
            <div className="min-w-0">
              <p className="eyebrow text-amber-700">Ready to play</p>
              <h2 className="mt-1 font-display text-2xl font-medium text-ink">{book.title}</h2>
              <p className="mt-1 text-ink/60">
                {playableCount} chapter{playableCount === 1 ? '' : 's'}
                {voiceLabel ? ` · ${voiceLabel}` : ''}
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
                {visibleChapters.map(({ c, i }) => (
                  <li key={c.id} className="flex items-center">
                    <button
                      className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-cream/60 disabled:opacity-50"
                      onClick={() => setSelectedChapterId(c.id)}
                      disabled={!c.audio_url}
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-50 text-sm font-semibold text-amber-700">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{c.title}</span>
                        <span className="block text-xs text-ink/50">
                          {c.audio_url ? fmtDuration(c.duration_seconds) : 'Not narrated'}
                        </span>
                      </span>
                      {c.audio_url && <Play size={16} className="shrink-0 text-amber-600" aria-hidden="true" />}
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
              {query && visibleChapters.length === 0 && (
                <p className="mt-3 text-sm text-ink/50">No chapters match “{chapterQuery}”.</p>
              )}
            </div>
          </div>

          <Player
            key={selectedChapterId ?? book.last_chapter_id ?? 'first'}
            book={book}
            startChapterId={selectedChapterId ?? book.last_chapter_id}
            startPosition={selectedChapterId ? 0 : book.last_position_seconds}
            autoPlay={selectedChapterId !== null}
          />
        </section>
      )}

      {book.status === 'PROCESSING' && (
        <p className="mt-6 text-ink/60">BookPilot is reading this PDF…</p>
      )}
    </>
  );
}
