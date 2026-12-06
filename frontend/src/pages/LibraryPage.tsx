// The user's library: stat tiles + a grid of their books (main logged-in home).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Library as LibraryIcon } from 'lucide-react';
import { listBooks } from '../api';
import type { Book } from '../types';
import { BookCard } from '../components/BookCard';

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card px-5 py-4">
      <p className="eyebrow text-ink/40">{label}</p>
      <p className="mt-1 font-display text-2xl font-medium text-ink">{value}</p>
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

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-ink/40">Your collection</p>
          <h1 className="mt-1 font-display text-4xl font-medium text-ink">
            Your library, ready when you are.
          </h1>
          <p className="mt-1 text-ink/60">Pick up a story or make something new from a PDF.</p>
        </div>
        <Link to="/upload" className="btn-primary">
          <Plus size={16} /> New audiobook
        </Link>
      </div>

      {!loading && !error && books.length > 0 && (
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <StatTile label="Books in your library" value={`${books.length}`} />
          <StatTile label="Ready to listen" value={`${ready}`} />
          <StatTile label="Voice & language" value="Avery · EN" />
        </div>
      )}

      {loading ? (
        <p className="text-ink/50">Loading your library…</p>
      ) : error ? (
        <p className="text-clay">{error}</p>
      ) : books.length === 0 ? (
        <div className="card grid place-items-center gap-3 p-14 text-center">
          <LibraryIcon size={32} className="text-ink/30" aria-hidden="true" />
          <h2 className="font-display text-2xl font-medium text-ink">Your library is empty</h2>
          <p className="max-w-sm text-ink/60">
            Upload a PDF and BookPilot will turn it into a listening edition.
          </p>
          <Link to="/upload" className="btn-primary mt-2">Upload a PDF</Link>
        </div>
      ) : (
        <>
          <p className="eyebrow mb-4 text-ink/40">Your books</p>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
            {books.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
