// The user's library: a header, stat tiles, filters, and a grid of book covers.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Library as LibraryIcon } from 'lucide-react';
import { listBooks } from '../api';
import type { Book } from '../types';
import { BookCard } from '../components/BookCard';
import { isInProgress } from '../bookProgress';

// Filter chips: which statuses each one shows.
const FILTERS = [
  { id: 'all', label: 'All', statuses: null },
  { id: 'ready', label: 'Ready to listen', statuses: ['COMPLETED'] },
  { id: 'review', label: 'Needs review', statuses: ['REVIEW', 'PROCESSING'] },
  { id: 'generating', label: 'Generating', statuses: ['GENERATING'] },
  { id: 'failed', label: 'Failed', statuses: ['FAILED'] },
] as const;
type FilterId = (typeof FILTERS)[number]['id'];

const SORTS = [
  { id: 'recent', label: 'Recently added' },
  { id: 'played', label: 'Recently played' },
  { id: 'title', label: 'Title A–Z' },
] as const;
type SortId = (typeof SORTS)[number]['id'];

const time = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);

function sortBooks(books: Book[], sort: SortId): Book[] {
  const sorted = [...books];
  if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  else if (sort === 'played') sorted.sort((a, b) => time(b.last_played_at) - time(a.last_played_at) || time(b.created_at) - time(a.created_at));
  else sorted.sort((a, b) => time(b.created_at) - time(a.created_at));
  return sorted;
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card px-3 py-3 sm:px-5 sm:py-4">
      <p className="eyebrow text-[10px] text-ink/40 sm:text-[11px]">{label}</p>
      <p className="mt-1 font-display text-2xl font-medium text-ink sm:mt-1.5 sm:text-3xl">{value}</p>
    </div>
  );
}

function CoverSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-[3/4] animate-pulse rounded-2xl bg-ink/5" />
      <div className="h-4 w-3/4 animate-pulse rounded bg-ink/5" />
      <div className="h-3 w-1/3 animate-pulse rounded bg-ink/5" />
    </div>
  );
}

export function LibraryPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  // The chosen sort order is remembered between visits.
  const [sort, setSort] = useState<SortId>(
    () => (localStorage.getItem('bookpilot_library_sort') as SortId) || 'recent',
  );

  useEffect(() => {
    localStorage.setItem('bookpilot_library_sort', sort);
  }, [sort]);

  // Keep generation progress on the covers up to date.
  const anyGenerating = books.some((b) => b.status === 'GENERATING');
  useEffect(() => {
    if (!anyGenerating) return;
    const timer = setInterval(() => listBooks().then(setBooks).catch(() => {}), 3000);
    return () => clearInterval(timer);
  }, [anyGenerating]);

  useEffect(() => {
    listBooks()
      .then(setBooks)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load library'))
      .finally(() => setLoading(false));
  }, []);

  const ready = books.filter((b) => b.status === 'COMPLETED').length;
  const inProgress = books.filter((b) => ['REVIEW', 'PROCESSING', 'GENERATING'].includes(b.status)).length;
  const continueListening = sortBooks(books.filter(isInProgress), 'played');

  const countFor = (statuses: readonly string[] | null) =>
    statuses ? books.filter((b) => statuses.includes(b.status)).length : books.length;

  const shown = useMemo(() => {
    const statuses = FILTERS.find((f) => f.id === filter)?.statuses ?? null;
    const filtered = statuses ? books.filter((b) => (statuses as readonly string[]).includes(b.status)) : books;
    return sortBooks(filtered, sort);
  }, [books, filter, sort]);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-ink/40">Your collection</p>
          <h1 className="mt-1.5 font-display text-4xl font-medium text-ink lg:text-5xl">
            Your library, ready when you are.
          </h1>
          <p className="mt-2 text-ink/60">Pick up a story, or turn a new PDF into one.</p>
        </div>
        <Link to="/upload" className="btn-primary">
          <Plus size={16} /> New audiobook
        </Link>
      </div>

      {!loading && !error && books.length > 0 && (
        <div className="mb-10 grid grid-cols-3 gap-3 sm:gap-4">
          <StatTile label="Books in library" value={`${books.length}`} />
          <StatTile label="Ready to listen" value={`${ready}`} />
          <StatTile label="Being prepared" value={`${inProgress}`} />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <CoverSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <p className="text-clay">{error}</p>
      ) : books.length === 0 ? (
        <div className="card grid place-items-center gap-3 p-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-600">
            <LibraryIcon size={26} aria-hidden="true" />
          </span>
          <h2 className="font-display text-2xl font-medium text-ink">Your library is empty</h2>
          <p className="max-w-sm text-ink/60">
            Upload a PDF and BookPilot will turn it into a listening edition you can play anywhere.
          </p>
          <Link to="/upload" className="btn-primary mt-2">Upload your first PDF</Link>
        </div>
      ) : (
        <>
          {continueListening.length > 0 && filter === 'all' && (
            <section className="mb-10">
              <p className="eyebrow mb-4 text-ink/40">Continue listening</p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
                {continueListening.map((b) => (
                  <BookCard key={b.id} book={b} />
                ))}
              </div>
            </section>
          )}

          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter books by status">
              {FILTERS.map((f) => {
                const count = countFor(f.statuses);
                if (f.id !== 'all' && count === 0) return null;
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setFilter(f.id)}
                    aria-pressed={active}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                      active
                        ? 'border-ink bg-ink text-cream'
                        : 'border-ink/15 bg-surface text-ink/70 hover:border-ink/30 hover:text-ink'
                    }`}
                  >
                    {f.label} <span className={active ? 'text-cream/70' : 'text-ink/40'}>{count}</span>
                  </button>
                );
              })}
            </div>
            <label className="flex shrink-0 items-center gap-2 text-sm text-ink/60">
              Sort by
              <select
                className="rounded-xl border border-ink/15 bg-surface px-3 py-2 text-sm text-ink"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortId)}
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </label>
          </div>

          {shown.length === 0 ? (
            <p className="card p-8 text-center text-ink/60">
              No books here.{' '}
              <button className="font-medium text-amber-700 underline" onClick={() => setFilter('all')}>
                Show all books
              </button>
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
              {shown.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}