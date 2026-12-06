// A generated book cover. Each book gets a distinct look (gradient, accent, and
// a large faded initial) derived from its id, so a library of books looks varied
// and intentional rather than identical tiles.
import type { Book } from '../types';

type Palette = {
  bg: string; // tailwind gradient classes
  text: string;
  sub: string;
  ghost: string; // large faded letter colour
  rule: string;
};

// Fixed colours (not theme tokens) so covers read correctly in light AND dark.
const palettes: Palette[] = [
  { bg: 'from-[#1f2a3c] to-[#2d3e57]', text: 'text-[#f6f0e4]', sub: 'text-[#f6f0e4]/60', ghost: 'text-white/10', rule: 'bg-amber-500' },
  { bg: 'from-sage to-[#6f7e6b]', text: 'text-[#1f2a3c]', sub: 'text-[#1f2a3c]/55', ghost: 'text-black/10', rule: 'bg-[#1f2a3c]/40' },
  { bg: 'from-clay to-[#a86a5c]', text: 'text-[#f6f0e4]', sub: 'text-[#f6f0e4]/65', ghost: 'text-white/12', rule: 'bg-[#f6f0e4]/60' },
  { bg: 'from-amber-600 to-[#b8701f]', text: 'text-[#1f2a3c]', sub: 'text-[#1f2a3c]/60', ghost: 'text-black/10', rule: 'bg-[#1f2a3c]/50' },
  { bg: 'from-[#3a4a63] to-[#1f2a3c]', text: 'text-[#f6f0e4]', sub: 'text-[#f6f0e4]/60', ghost: 'text-white/10', rule: 'bg-amber-500' },
  { bg: 'from-[#e9ddc6] to-[#d8c7a6]', text: 'text-[#1f2a3c]', sub: 'text-[#1f2a3c]/50', ghost: 'text-black/8', rule: 'bg-amber-600' },
];

export function Cover({
  book,
  size = 'md',
}: {
  book: Pick<Book, 'id' | 'title'>;
  size?: 'md' | 'lg';
}) {
  const p = palettes[book.id % palettes.length];
  const initial = (book.title.trim()[0] || 'B').toUpperCase();
  const titleSize = size === 'lg' ? 'text-3xl' : 'text-lg';
  const ghostSize = size === 'lg' ? 'text-[11rem]' : 'text-[7rem]';

  return (
    <div
      className={`relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br ${p.bg} p-5 shadow-sm`}
      role="img"
      aria-label={`Cover of ${book.title}`}
    >
      {/* Large faded initial as a background flourish */}
      <span
        className={`pointer-events-none absolute -bottom-6 -right-2 font-display font-semibold leading-none ${ghostSize} ${p.ghost}`}
        aria-hidden="true"
      >
        {initial}
      </span>

      <div className="relative flex items-center justify-between">
        <span className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${p.sub}`}>
          BookPilot
        </span>
        <span className={`h-1 w-8 rounded-full ${p.rule}`} aria-hidden="true" />
      </div>

      <h3 className={`relative font-display ${titleSize} font-medium leading-tight ${p.text} line-clamp-4`}>
        {book.title}
      </h3>
    </div>
  );
}