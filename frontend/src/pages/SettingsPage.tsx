// Account settings: rename display name (saved to the server) and choose a
// default narration voice (stored locally, pre-selected when generating).
import { FormEvent, useEffect, useState } from 'react';
import { getDefaultVoice, getVoices, setDefaultVoice } from '../api';
import type { Voice } from '../types';
import { useAuth } from '../auth';

export function SettingsPage() {
  const { user, updateName } = useAuth();
  const [name, setName] = useState(user?.displayName ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState('');

  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoice] = useState(getDefaultVoice());
  const [voiceMsg, setVoiceMsg] = useState('');

  useEffect(() => {
    getVoices().then(setVoices).catch(() => {});
  }, []);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    setSavingName(true);
    setNameMsg('');
    try {
      await updateName(name);
      setNameMsg('Saved');
    } catch (err) {
      setNameMsg(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSavingName(false);
    }
  }

  const saveVoice = (v: string) => {
    setVoice(v);
    setDefaultVoice(v);
    setVoiceMsg('Saved');
    setTimeout(() => setVoiceMsg(''), 1500);
  };

  return (
    <div className="mx-auto max-w-xl">
      <p className="eyebrow text-ink/40">Account</p>
      <h1 className="mt-1 font-display text-4xl font-medium text-ink">Settings</h1>
      <p className="mt-1 text-ink/60">Manage your profile and listening preferences.</p>

      {/* Profile */}
      <form className="card mt-8 p-6" onSubmit={saveName}>
        <h2 className="font-display text-xl font-medium text-ink">Profile</h2>
        <div className="mt-4">
          <label htmlFor="name" className="field-label">Display name</label>
          <input
            id="name"
            className="field-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="mt-4">
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" className="field-input bg-cream/60" value={user?.email ?? ''} disabled />
          <p className="mt-1 text-xs text-ink/45">Your email can't be changed.</p>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <button className="btn-primary" disabled={savingName}>
            {savingName ? 'Saving…' : 'Save profile'}
          </button>
          {nameMsg && <span className="text-sm text-ink/60">{nameMsg}</span>}
        </div>
      </form>

      {/* Preferences */}
      <div className="card mt-6 p-6">
        <h2 className="font-display text-xl font-medium text-ink">Listening</h2>
        <div className="mt-4">
          <label htmlFor="voice" className="field-label">Default narration voice</label>
          <select
            id="voice"
            className="field-input"
            value={voice}
            onChange={(e) => saveVoice(e.target.value)}
          >
            {voices.length === 0 && <option value={voice}>Default</option>}
            {voices.map((v) => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink/45">
            Pre-selected when you generate a new audiobook. {voiceMsg}
          </p>
        </div>
      </div>
    </div>
  );
}