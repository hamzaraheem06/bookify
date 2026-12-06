// Top navigation bar for logged-in pages. Responsive: links collapse into a
// toggle menu on small screens. Matches the BookPilot wordmark + tagline.
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../auth';

const links = [
  { to: '/library', label: 'My Library' },
  { to: '/upload', label: 'Create' },
  { to: '/search', label: 'Search' },
];

function Wordmark() {
  return (
    <Link to="/library" className="leading-none">
      <span className="font-display text-xl font-semibold text-ink">bookpilot</span>
      <span className="block text-[9px] font-semibold uppercase tracking-[0.16em] text-amber-700">
        Read less like a task. Listen more.
      </span>
    </Link>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const initial = (user?.displayName || 'U').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-20 border-b border-ink/10 bg-cream/90 backdrop-blur">
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3"
        aria-label="Main navigation"
      >
        <Wordmark />

        {/* Desktop links */}
        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'text-amber-700' : 'text-ink/70 hover:text-ink'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
          <span className="ml-3 grid h-8 w-8 place-items-center rounded-full bg-ink text-sm font-semibold text-cream">
            {initial}
          </span>
          <span className="hidden text-sm text-ink/70 lg:inline">{user?.displayName}</span>
          <button className="btn-secondary ml-2 px-3 py-2" onClick={handleLogout}>
            Log out
          </button>
        </div>

        {/* Mobile toggle */}
        <button
          className="rounded-lg p-2 text-ink hover:bg-ink/5 md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-ink/10 bg-cream px-4 py-2 md:hidden">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'text-amber-700' : 'text-ink/80 hover:bg-ink/5'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
          <button className="btn-secondary mt-2 w-full" onClick={handleLogout}>
            Log out
          </button>
        </div>
      )}
    </header>
  );
}
