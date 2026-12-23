// A single book tile used in the library and search results, with a listening
// progress bar when the book has been started.
import { Link } from 'react-router-dom';
import type { Book } from '../types';
import { StatusBadge } from './StatusBadge';
import { Cover } from './Cover';
import { listenProgress } from '../bookProgress';

export function BookCard({ book }: { book: Book }) {
  const pct = listenProgress(book);

  return (
    <Link
      to={`/books/${book.id}`}
      className="group flex flex-col gap-3 transition duration-300 ease-out hover:-translate-y-1 hover:drop-shadow-md"
    >
      <Cover book={book} />
      <div>
        <h3 className="font-display text-lg font-medium leading-snug text-ink line-clamp-2 group-hover:text-amber-700">
          {book.title}
        </h3>
        <p className="mt-0.5 text-sm text-ink/50">
          {book.chapters.length} chapter{book.chapters.length === 1 ? '' : 's'}
        </p>

        {book.status === 'GENERATING' && book.progress_total > 0 ? (
          <div className="mt-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-amber-600/70"
                style={{ width: `${Math.round((book.progress_done / book.progress_total) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-ink/45">
              Generating · {book.progress_done}/{book.progress_total}
            </p>
          </div>
        ) : pct > 0 ? (
          <div className="mt-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-amber-600"
                style={{ width: `${Math.round(pct * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-ink/45">{Math.round(pct * 100)}% listened</p>
          </div>
        ) : (
          <div className="mt-2">
            <StatusBadge status={book.status} />
          </div>
        )}
      </div>
    </Link>
  );
}