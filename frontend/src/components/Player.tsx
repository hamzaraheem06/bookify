// Audiobook player: plays a book's chapters with play/pause, seek, speed,
// volume, previous/next, skip, and saves listening progress to the server.
import { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Volume2,
} from 'lucide-react';
import type { Book, Chapter } from '../types';
import { audioSrc, saveProgress } from '../api';

const fmt = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Player({
  book,
  startChapterId,
  startPosition = 0,
}: {
  book: Book;
  startChapterId?: number | null;
  startPosition?: number;
}) {
  // Only chapters that actually have generated audio are playable.
  const playable: Chapter[] = book.chapters.filter((c) => c.audio_url);

  const firstIndex = Math.max(
    0,
    playable.findIndex((c) => c.id === startChapterId),
  );
  const [index, setIndex] = useState(firstIndex);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(startPosition);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(1);

  const audioRef = useRef<HTMLAudioElement>(null);
  // Ensures we seek to the saved resume position only once (the first load),
  // not every time a new chapter's audio loads.
  const seekApplied = useRef(false);
  const chapter = playable[index];

  // Load a new chapter when the index changes.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !chapter?.audio_url) return;
    audio.src = audioSrc(chapter.audio_url);
    audio.load();
    if (playing) void audio.play().catch(() => setPlaying(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Reflect play/pause state onto the audio element.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) void audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }, [playing]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Save progress every 10 seconds while playing, and whenever we pause.
  useEffect(() => {
    if (!chapter) return;
    const id = setInterval(() => {
      if (playing) void saveProgress(book.id, chapter.id, current).catch(() => {});
    }, 10000);
    return () => clearInterval(id);
  }, [playing, current, chapter, book.id]);

  if (!chapter) return null;

  const goTo = (i: number) => {
    if (i >= 0 && i < playable.length) {
      setIndex(i);
      setCurrent(0);
    }
  };

  const togglePlay = () => {
    const next = !playing;
    setPlaying(next);
    if (!next) void saveProgress(book.id, chapter.id, current).catch(() => {});
  };

  const skip = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(duration, audio.currentTime + delta));
  };

  return (
    <section
      className="card sticky bottom-4 mt-8 p-4"
      aria-label="Audiobook player"
    >
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          const audio = e.currentTarget;
          setDuration(audio.duration || chapter.duration_seconds);
          // Resume: on the first load, jump to the saved position.
          if (!seekApplied.current && startPosition > 0) {
            audio.currentTime = Math.min(startPosition, audio.duration || startPosition);
            setCurrent(audio.currentTime);
          }
          seekApplied.current = true;
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onEnded={() => (index < playable.length - 1 ? goTo(index + 1) : setPlaying(false))}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{chapter.title}</p>
          <p className="text-sm text-ink/50">
            Chapter {index + 1} of {playable.length}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2">
          <button className="btn-secondary px-2" onClick={() => goTo(index - 1)} aria-label="Previous chapter" disabled={index === 0}>
            <SkipBack size={18} />
          </button>
          <button className="btn-secondary px-2" onClick={() => skip(-15)} aria-label="Rewind 15 seconds">
            <RotateCcw size={16} />
          </button>
          <button className="grid h-12 w-12 place-items-center rounded-full bg-amber-600 text-ink transition hover:bg-amber-700" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className="btn-secondary px-2" onClick={() => skip(30)} aria-label="Forward 30 seconds">
            <RotateCw size={16} />
          </button>
          <button className="btn-secondary px-2" onClick={() => goTo(index + 1)} aria-label="Next chapter" disabled={index === playable.length - 1}>
            <SkipForward size={18} />
          </button>
        </div>
      </div>

      {/* Seek bar */}
      <div className="mt-3 flex items-center gap-3">
        <span className="w-10 text-right text-xs tabular-nums text-ink/50">{fmt(current)}</span>
        <input
          type="range"
          min={0}
          max={duration || chapter.duration_seconds}
          value={Math.min(current, duration || chapter.duration_seconds)}
          onChange={(e) => {
            const t = Number(e.target.value);
            if (audioRef.current) audioRef.current.currentTime = t;
            setCurrent(t);
          }}
          aria-label="Seek within chapter"
          className="h-1.5 flex-1 cursor-pointer accent-amber-600"
        />
        <span className="w-10 text-xs tabular-nums text-ink/50">
          {fmt(duration || chapter.duration_seconds)}
        </span>
      </div>

      {/* Speed + volume */}
      <div className="mt-3 flex items-center justify-end gap-4">
        <label className="flex items-center gap-2 text-sm text-ink/60">
          Speed
          <select
            className="rounded-md border border-ink/15 px-2 py-1"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Playback speed"
          >
            {[0.75, 1, 1.25, 1.5, 2].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-ink/60">
          <Volume2 size={16} aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="w-24 cursor-pointer accent-amber-600"
          />
        </label>
      </div>
    </section>
  );
}