// App shell for logged-in pages: a fixed sidebar on desktop, a slide-in drawer
// on mobile, and a full-width content area. This replaces the old narrow,
// centered layout that felt like a mobile view on desktop.
import { useState, type ReactNode } from 'react';
import { Menu, X, Headphones } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Sidebar } from './Sidebar';

export function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/10 bg-surface/60 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-ink/10 bg-surface/70 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/library" className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-600 text-ink">
            <Headphones size={16} aria-hidden="true" />
          </span>
          bookpilot
        </Link>
        <button
          className="rounded-lg p-2 text-ink hover:bg-ink/5"
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Menu />
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="drawer-backdrop absolute inset-0 bg-ink/40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="drawer-panel absolute left-0 top-0 h-full w-72 bg-cream shadow-xl">
            <button
              className="absolute right-3 top-3 rounded-lg p-2 text-ink hover:bg-ink/5"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
            >
              <X />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      {/* Content */}
      <main className="flex-1">
        <div className="mx-auto w-full max-w-5xl px-5 py-8 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}