// Progress card shown while audio is being generated in the background.
import { Loader2 } from 'lucide-react';

export function GenerationProgress({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <section className="card mt-8 p-6" aria-live="polite">
      <div className="flex items-center gap-3">
        <Loader2 size={20} className="animate-spin text-amber-600" aria-hidden="true" />
        <div>
          <h2 className="font-display text-xl font-medium text-ink">Generating your audiobook</h2>
          <p className="text-sm text-ink/60">
            {total > 0
              ? `Narrating chapter ${Math.min(done + 1, total)} of ${total}…`
              : 'Getting started…'}{' '}
            You can leave this page; it keeps going in the background.
          </p>
        </div>
      </div>
      <div
        className="mt-5 h-2 w-full overflow-hidden rounded-full bg-ink/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Generation progress"
      >
        <div className="h-full rounded-full bg-amber-600 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-right text-xs tabular-nums text-ink/50">
        {done} / {total} chapters · {pct}%
      </p>
    </section>
  );
}
