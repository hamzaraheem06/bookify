// Login page: split layout — dark editorial panel + cream form — per the design.
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate('/library');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Editorial panel */}
      <aside className="hidden flex-col justify-between bg-ink p-12 lg:flex">
        <Link to="/" className="font-display text-xl font-semibold text-cream">bookpilot</Link>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-500">
            A library that listens
          </p>
          <h2 className="mt-4 font-display text-5xl font-medium leading-tight text-cream">
            Come back<br />to your story.
          </h2>
          <p className="mt-5 max-w-sm text-cream/70">
            Your books are right where you left them. Pick up the thread whenever
            you're ready.
          </p>
        </div>
        <span className="text-[11px] uppercase tracking-[0.14em] text-cream/40">
          Listen at your own pace
        </span>
      </aside>

      {/* Form */}
      <div className="grid place-items-center px-4 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="font-display text-xl font-semibold text-ink lg:hidden">bookpilot</Link>
          <p className="eyebrow mt-6">Welcome back</p>
          <h1 className="mt-2 font-display text-4xl font-medium text-ink">Sign in to listen.</h1>
          <p className="mt-2 text-ink/60">Continue where your last chapter left off.</p>

          <form className="mt-8 space-y-5" onSubmit={onSubmit}>
            <div>
              <label htmlFor="email" className="field-label">Email address</label>
              <input id="email" type="email" autoComplete="email" className="field-input"
                placeholder="you@example.com" value={email}
                onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="password" className="field-label">Password</label>
              <input id="password" type="password" autoComplete="current-password" className="field-input"
                placeholder="••••••••" value={password}
                onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="text-sm text-clay" role="alert">{error}</p>}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-sm text-ink/60">
            New to BookPilot?{' '}
            <Link to="/signup" className="font-semibold text-amber-700 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
