// Left sidebar navigation for the logged-in app shell. Gives the app a proper
// desktop feel (full-width content beside a fixed nav) instead of a narrow,
// centered, mobile-looking layout.
import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { Library, Plus, Search, LogOut, Headphones, Settings, Sun, Moon } from 'lucide-react';
import { useAuth } from '../auth';

const links = [
  { to: '/library', label: 'My Library', icon: Library },
  { to: '/upload', label: 'Create', icon: Plus },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [dark, setDark] = useState(
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('bookpilot_theme', next ? 'dark' : 'light');
  };

  const initial = (user?.displayName || 'U').charAt(0).toUpperCase();

  return (
    <div className="flex h-full flex-col gap-6 p-5">
      {/* Wordmark */}
      <Link to="/library" onClick={onNavigate} className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-600 text-ink">
          <Headphones size={18} aria-hidden="true" />
        </span>
        <span className="leading-none">
          <span className="block font-display text-lg font-semibold text-ink">bookpilot</span>
          <span className="block text-[8px] font-semibold uppercase tracking-[0.16em] text-ink/40">
            Listen more
          </span>
        </span>
      </Link>

      {/* Nav */}
      <nav className="flex flex-col gap-1" aria-label="Main navigation">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            onClick={onNavigate}
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
          >
            <l.icon size={18} aria-hidden="true" />
            {l.label}
          </NavLink>
        ))}
      </nav>

      {/* User + logout pinned to bottom */}
      <div className="mt-auto border-t border-ink/10 pt-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-cream">
            {initial}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">
              {user?.displayName}
            </span>
            <span className="block truncate text-xs text-ink/50">{user?.email}</span>
          </span>
        </div>
        <button className="nav-link w-full" onClick={toggleTheme}>
          {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        <button className="nav-link w-full" onClick={handleLogout}>
          <LogOut size={18} aria-hidden="true" /> Log out
        </button>
      </div>
    </div>
  );
}