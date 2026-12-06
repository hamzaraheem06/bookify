// The user's library: a header, stat tiles, and a varied grid of book covers.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Library as LibraryIcon } from 'lucide-react';
import { listBooks } from '../api';
import type { Book } from '../types';
import { BookCard } from '../components/BookCard';
import { isInProgress } from '../bookProgress';

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card px-5 py-4">
      <p className="eyebrow text-ink/40">{label}</p>
      <p className="mt-1.5 font-display text-3xl font-medium text-ink">{value}</p>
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

  useEffect(() => {
    listBooks()
      .then(setBooks)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load library'))
      .finally(() => setLoading(false));
  }, []);

  const ready = books.filter((b) => b.status === 'COMPLETED').length;
  const inProgress = books.filter((b) => b.status === 'REVIEW' || b.status === 'PROCESSING').length;
  const continueListening = books.filter(isInProgress);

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
        <div className="mb-10 grid gap-4 sm:grid-cols-3">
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
          {continueListening.length > 0 && (
            <section className="mb-10">
              <p className="eyebrow mb-4 text-ink/40">Continue listening</p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
                {continueListening.map((b) => (
                  <BookCard key={b.id} book={b} />
                ))}
              </div>
            </section>
          )}

          <p className="eyebrow mb-4 text-ink/40">All books</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {books.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </>
      )}
    </>
  );
}