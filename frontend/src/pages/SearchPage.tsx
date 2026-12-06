// Search the user's own books by title (database-backed search on the server).
import { FormEvent, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { searchBooks } from '../api';
import type { Book } from '../types';
import { BookCard } from '../components/BookCard';

export function SearchPage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Book[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      setResults(await searchBooks(query));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-ink">Search</h1>
      <p className="mt-1 text-sm text-ink/50">Find a book in your library by title.</p>

      <form className="mt-5 flex gap-2" onSubmit={onSubmit} role="search">
        <label htmlFor="q" className="sr-only">Search your books</label>
        <div className="relative flex-1">
          <SearchIcon
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40"
            aria-hidden="true"
          />
          <input
            id="q"
            type="search"
            className="field-input pl-10"
            placeholder="e.g. history, notes, novel…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button className="btn-primary" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error && <p className="mt-4 text-red-600">{error}</p>}

      {results && (
        <div className="mt-6">
          {results.length === 0 ? (
            <p className="text-ink/50">No books matched “{query}”.</p>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {results.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
