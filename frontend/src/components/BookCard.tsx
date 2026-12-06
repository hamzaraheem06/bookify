// A single book tile used in the library and search results.
import { Link } from 'react-router-dom';
import type { Book } from '../types';
import { StatusBadge } from './StatusBadge';
import { Cover } from './Cover';

export function BookCard({ book }: { book: Book }) {
  return (
    <Link
      to={`/books/${book.id}`}
      className="group flex flex-col gap-3 transition hover:-translate-y-0.5"
    >
      <Cover book={book} />
      <div>
        <h3 className="font-display text-lg font-medium leading-snug text-ink line-clamp-2 group-hover:text-amber-700">
          {book.title}
        </h3>
        <p className="mt-0.5 text-sm text-ink/50">
          {book.chapters.length} chapter{book.chapters.length === 1 ? '' : 's'}
        </p>
        <div className="mt-2">
          <StatusBadge status={book.status} />
        </div>
      </div>
    </Link>
  );
}
