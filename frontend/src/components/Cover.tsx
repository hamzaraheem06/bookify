// A generated book cover in the BookPilot palette (navy / sage / clay / cream).
// Covers show the title in the display serif, matching the Figma design.
import type { Book } from '../types';

const palettes = [
  { bg: 'bg-ink', text: 'text-cream', sub: 'text-cream/70' },
  { bg: 'bg-sage', text: 'text-ink', sub: 'text-ink/60' },
  { bg: 'bg-clay', text: 'text-ink', sub: 'text-ink/70' },
  { bg: 'bg-cream border border-ink/10', text: 'text-ink', sub: 'text-ink/50' },
];

export function Cover({
  book,
  size = 'md',
}: {
  book: Pick<Book, 'id' | 'title'>;
  size?: 'md' | 'lg';
}) {
  const p = palettes[book.id % palettes.length];
  const pad = size === 'lg' ? 'p-6' : 'p-4';
  const title = size === 'lg' ? 'text-3xl' : 'text-xl';

  return (
    <div
      className={`flex aspect-[3/4] flex-col justify-between rounded-xl ${p.bg} ${pad} shadow-sm`}
      role="img"
      aria-label={`Cover of ${book.title}`}
    >
      <span className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${p.sub}`}>
        BookPilot
      </span>
      <span className={`font-display ${title} font-medium leading-tight ${p.text} line-clamp-4`}>
        {book.title}
      </span>
    </div>
  );
}
