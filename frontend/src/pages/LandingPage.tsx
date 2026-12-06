// Public home page in the BookPilot visual identity.
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';

const features = ['Private uploads', 'Chapter control', 'Listen anywhere'];

export function LandingPage() {
  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <div className="leading-none">
          <span className="font-display text-xl font-semibold text-ink">bookpilot</span>
          <span className="block text-[9px] font-semibold uppercase tracking-[0.16em] text-amber-700">
            Read less like a task. Listen more.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/login" className="btn-secondary px-4 py-2">Log in</Link>
          <Link to="/signup" className="btn-primary px-4 py-2">Get started</Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 lg:grid-cols-2 lg:py-20">
        <div>
          <p className="eyebrow">Your next chapter, hands-free</p>
          <h1 className="mt-4 font-display text-5xl font-medium leading-[1.05] text-ink sm:text-6xl">
            Books worth reading.<br />Stories worth hearing.
          </h1>
          <p className="mt-5 max-w-md text-lg text-ink/70">
            Turn the PDFs you already love into beautifully narrated audiobooks.
            Your library, reimagined for listening.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/signup" className="btn-primary">Create an audiobook</Link>
            <Link to="/login" className="btn-secondary">Explore library</Link>
          </div>
          <div className="mt-10">
            <p className="eyebrow text-ink/40">PDF in · Chapters out · Your pace</p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-ink/70">
              {features.map((f) => (
                <span key={f} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" /> {f}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Preview card */}
        <div className="rounded-3xl bg-ink p-6 sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cream/50">
            A little preview
          </p>
          <div className="mt-4 flex aspect-[4/3] flex-col justify-between rounded-2xl bg-cream p-6">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/50">
              The art of slow living
            </span>
            <span className="font-display text-3xl font-medium leading-tight text-ink">
              Make room<br />for wonder.
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-700">
              Sample narration · 02:18
            </span>
          </div>
          <div className="mt-5 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-amber-600 text-ink">
              <Play size={18} fill="currentColor" aria-hidden="true" />
            </span>
            <div className="flex flex-1 items-center gap-1" aria-hidden="true">
              {[8, 16, 24, 14, 28, 18, 10, 22, 14, 26, 12, 20, 8, 16, 24, 12].map((h, i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-cream/40"
                  style={{ height: `${h}px` }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink/10 py-8 text-center text-sm text-ink/50">
        BookPilot · Listen at your own pace.
      </footer>
    </div>
  );
}
