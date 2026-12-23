// Tiny API helper. Every call goes through here so authentication and error
// handling live in one place.
import type { AuthResult, Book, Voice } from './types';

// Default to a relative /api path, which the Vite dev server proxies to the
// backend (same-origin, no CORS). Set VITE_API_URL to override in production.
export const API_URL = import.meta.env.VITE_API_URL || '/api';

const TOKEN_KEY = 'bookpilot_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  // Only set JSON content-type when we are not sending a file (FormData).
  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = typeof data.detail === 'string' ? data.detail : message;
    } catch {
      /* ignore non-JSON errors */
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ----- Auth -----
export const register = (email: string, password: string, display_name: string) =>
  request<AuthResult>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, display_name }),
  });

export const login = (email: string, password: string) =>
  request<AuthResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

export const me = () => request<AuthResult>('/auth/me');

export const updateMe = (display_name: string) =>
  request<AuthResult>('/auth/me', {
    method: 'PUT',
    body: JSON.stringify({ display_name }),
  });

// Default narration voice (a UI preference stored locally).
export const getDefaultVoice = () => localStorage.getItem('bookpilot_voice') || 'us';
export const setDefaultVoice = (v: string) => localStorage.setItem('bookpilot_voice', v);

// ----- Books -----
export const listBooks = () => request<Book[]>('/books');
export const searchBooks = (q: string) =>
  request<Book[]>(`/books/search?q=${encodeURIComponent(q)}`);
export const getBook = (id: number) => request<Book>(`/books/${id}`);

export const uploadBook = (file: File) => {
  const form = new FormData();
  form.append('file', file);
  return request<Book>('/books', { method: 'POST', body: form });
};

export const saveReview = (
  id: number,
  chapters: { title: string; content: string; included: boolean }[],
) => request<Book>(`/books/${id}/chapters`, { method: 'PUT', body: JSON.stringify(chapters) });

export const renameBook = (id: number, title: string) =>
  request<Book>(`/books/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) });

// Send a finished or failed book back to the review screen ("Edit chapters" / "Retry").
export const reopenBook = (id: number) =>
  request<Book>(`/books/${id}/reopen`, { method: 'POST' });

export const getVoices = () => request<Voice[]>('/voices');

// Starts generation in the background; poll getBook() to follow its progress.
export const generateAudio = (id: number, voice = 'us') =>
  request<Book>(`/books/${id}/generate?voice=${encodeURIComponent(voice)}`, { method: 'POST' });

export const deleteBook = (id: number) =>
  request<void>(`/books/${id}`, { method: 'DELETE' });

export const saveProgress = (id: number, chapter_id: number, position_seconds: number) =>
  request<Book>(`/books/${id}/progress`, {
    method: 'PUT',
    body: JSON.stringify({ chapter_id, position_seconds }),
  });

// Full URL for a chapter's audio file (token in query so <audio> can load it).
export const audioSrc = (audioUrl: string) =>
  `${API_URL}${audioUrl}?token=${getToken() ?? ''}`;