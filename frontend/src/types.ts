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
