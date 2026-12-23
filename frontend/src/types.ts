// Shapes returned by the BookPilot API. These mirror the backend schemas.

export type Chapter = {
  id: number;
  order: number;
  title: string;
  content: string;
  included: boolean;
  audio_url: string | null; // relative path, or null if no audio yet
  duration_seconds: number;
};

export type BookStatus =
  | 'PROCESSING'
  | 'REVIEW'
  | 'GENERATING'
  | 'COMPLETED'
  | 'FAILED';

export type Book = {
  id: number;
  title: string;
  status: BookStatus;
  error_message: string | null;
  last_chapter_id: number | null;
  last_position_seconds: number;
  last_played_at: string | null; // ISO date of the last saved listening position
  voice: string; // narration voice id used for the latest generation
  progress_done: number; // chapters generated so far (while GENERATING)
  progress_total: number; // chapters to generate in this run
  created_at: string | null;
  chapters: Chapter[];
};

export type AuthResult = {
  token: string;
  user_id: number;
  email: string;
  display_name: string;
};

export type Voice = {
  id: string;
  label: string;
};
