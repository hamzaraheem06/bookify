// Small coloured label showing a book's processing status.
import type { BookStatus } from '../types';

const styles: Record<BookStatus, string> = {
  PROCESSING: 'bg-amber-100 text-amber-700',
  REVIEW: 'bg-ink/10 text-ink',
  GENERATING: 'bg-amber-100 text-amber-700',
  COMPLETED: 'bg-sage/20 text-sage',
  FAILED: 'bg-clay/20 text-clay',
};

const labels: Record<BookStatus, string> = {
  PROCESSING: 'Processing',
  REVIEW: 'Ready to review',
  GENERATING: 'Generating audio',
  COMPLETED: 'Ready to listen',
  FAILED: 'Failed',
};

export function StatusBadge({ status }: { status: BookStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
