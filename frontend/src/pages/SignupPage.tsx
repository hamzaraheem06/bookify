// Signup page: split layout matching the design, with confirm-password check.
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signup(email, password, name || 'BookPilot listener');
      navigate('/library');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-ink p-12 lg:flex">
        <Link to="/" className="font-display text-xl font-semibold text-cream">bookpilot</Link>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-500">
            Your library, your rules
          </p>
          <h2 className="mt-4 font-display text-5xl font-medium leading-tight text-cream">
            A new way<br />to turn pages.
          </h2>
          <p className="mt-5 max-w-sm text-cream/70">
            Build a listening library from the books and documents you already have.
          </p>
        </div>
        <span className="text-[11px] uppercase tracking-[0.14em] text-cream/40">
          Save your place · Choose your pace
        </span>
      </aside>

      <div className="grid place-items-center px-4 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="font-display text-xl font-semibold text-ink lg:hidden">bookpilot</Link>
          <p className="eyebrow mt-6">Get started</p>
          <h1 className="mt-2 font-display text-4xl font-medium text-ink">Create your account.</h1>
          <p className="mt-2 text-ink/60">A few details and your first audiobook is close.</p>

          <form className="mt-8 space-y-5" onSubmit={onSubmit}>
            <div>
              <label htmlFor="name" className="field-label">Full name</label>
              <input id="name" type="text" autoComplete="name" className="field-input"
                placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="email" className="field-label">Email address</label>
              <input id="email" type="email" autoComplete="email" className="field-input"
                placeholder="you@example.com" value={email}
                onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="password" className="field-label">Password</label>
              <input id="password" type="password" autoComplete="new-password" minLength={8}
                className="field-input" placeholder="Create a password (8+ characters)"
                value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="confirm" className="field-label">Confirm password</label>
              <input id="confirm" type="password" autoComplete="new-password" className="field-input"
                placeholder="Repeat your password" value={confirm}
                onChange={(e) => setConfirm(e.target.value)} required />
            </div>
            {error && <p className="text-sm text-clay" role="alert">{error}</p>}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? 'Creating…' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-sm text-ink/60">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-amber-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
