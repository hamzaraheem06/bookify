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
  Moon,
  SlidersHorizontal,
} from 'lucide-react';
import type { Book, Chapter } from '../types';
import { audioSrc, saveProgress } from '../api';

const fmt = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Player({
  book,
  startChapterId,
  startPosition = 0,
  autoPlay = false,
}: {
  book: Book;
  startChapterId?: number | null;
  startPosition?: number;
  autoPlay?: boolean; // start playing straight away (e.g. a chapter was clicked)
}) {
  // Only chapters that actually have generated audio are playable.
  const playable: Chapter[] = book.chapters.filter((c) => c.audio_url);

  const firstIndex = Math.max(
    0,
    playable.findIndex((c) => c.id === startChapterId),
  );
  const [index, setIndex] = useState(firstIndex);
  const [playing, setPlaying] = useState(autoPlay);
  // On phones the sleep/speed/volume row is folded away to keep the player small.
  const [showOptions, setShowOptions] = useState(false);
  const [current, setCurrent] = useState(startPosition);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState('');
  // Speed and volume persist across books and sessions.
  const [speed, setSpeed] = useState(() => Number(localStorage.getItem('bookpilot_speed')) || 1);
  const [volume, setVolume] = useState(() => {
    const v = localStorage.getItem('bookpilot_volume');
    return v === null ? 1 : Number(v);
  });
  // Sleep timer: 0 = off, >0 = minutes, -1 = stop at end of current chapter.
  const [sleep, setSleep] = useState(0);

  const audioRef = useRef<HTMLAudioElement>(null);
  // play() is cancelled with an AbortError when a new chapter starts loading;
  // that is expected, so only a real failure (e.g. autoplay blocked) stops playback.
  const stopUnlessInterrupted = (e: unknown) => {
    if (e instanceof DOMException && e.name === 'AbortError') return;
    setPlaying(false);
    setPlaybackError(
      e instanceof Error ? `Playback failed: ${e.message}` : 'Audio could not be played. Try again.',
    );
  };
  // Ensures we seek to the saved resume position only once (the first load),
  // not every time a new chapter's audio loads.
  const seekApplied = useRef(false);
  const chapter = playable[index];

  // Load a new chapter when the index changes.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !chapter?.audio_url) return;
    setPlaybackError('');
    audio.src = audioSrc(chapter.audio_url);
    audio.load();
    if (playing) void audio.play().catch(stopUnlessInterrupted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Reflect play/pause state onto the audio element.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) void audio.play().catch(stopUnlessInterrupted);
    else audio.pause();
  }, [playing]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
    localStorage.setItem('bookpilot_speed', String(speed));
  }, [speed]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    localStorage.setItem('bookpilot_volume', String(volume));
  }, [volume]);

  // Sleep timer: pause after the chosen number of minutes.
  useEffect(() => {
    if (sleep > 0 && playing) {
      const t = setTimeout(() => {
        setPlaying(false);
        setSleep(0);
      }, sleep * 60 * 1000);
      return () => clearTimeout(t);
    }
  }, [sleep, playing]);

  // Keyboard shortcuts (ignored while typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      const audio = audioRef.current;
      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          setPlaying((p) => !p);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (audio) audio.currentTime = Math.max(0, audio.currentTime - 15);
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (audio) audio.currentTime = audio.currentTime + 30;
          break;
        case 'ArrowUp':
          e.preventDefault();
          setVolume((v) => Math.min(1, +(v + 0.1).toFixed(2)));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume((v) => Math.max(0, +(v - 0.1).toFixed(2)));
          break;
        case 'n':
          setIndex((i) => Math.min(playable.length - 1, i + 1));
          setCurrent(0);
          break;
        case 'p':
          setIndex((i) => Math.max(0, i - 1));
          setCurrent(0);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playable.length]);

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
    setPlaybackError('');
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
      className="card sticky bottom-3 z-10 mt-8 p-3 shadow-lg sm:bottom-4 sm:p-4"
      aria-label="Audiobook player"
    >
      <audio
        ref={audioRef}
        preload="auto"
        onError={() => {
          setPlaying(false);
          setPlaybackError('Audio could not be loaded. Try generating this chapter again.');
        }}
        onLoadedMetadata={(e) => {
          const audio = e.currentTarget;
          setPlaybackError('');
          setDuration(audio.duration || chapter.duration_seconds);
          // Resume: on the first load, jump to the saved position.
          if (!seekApplied.current && startPosition > 0) {
            audio.currentTime = Math.min(startPosition, audio.duration || startPosition);
            setCurrent(audio.currentTime);
          }
          seekApplied.current = true;
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onEnded={() => {
          // Record the chapter as finished.
          void saveProgress(book.id, chapter.id, duration || chapter.duration_seconds).catch(() => {});
          // Sleep timer set to "end of chapter": stop here.
          if (sleep === -1) {
            setPlaying(false);
            setSleep(0);
            return;
          }
          if (index < playable.length - 1) goTo(index + 1);
          else setPlaying(false);
        }}
      />

      {playbackError && (
        <p className="mb-3 rounded-lg bg-clay/10 px-3 py-2 text-sm text-clay" role="alert">
          {playbackError}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{chapter.title}</p>
            <p className="text-sm text-ink/50">
              Chapter {index + 1} of {playable.length}
            </p>
          </div>
          <button
            className="shrink-0 rounded-lg p-2 text-ink/50 hover:bg-ink/5 hover:text-ink sm:hidden"
            onClick={() => setShowOptions((v) => !v)}
            aria-label={showOptions ? 'Hide playback options' : 'Show playback options'}
            aria-expanded={showOptions}
          >
            <SlidersHorizontal size={18} />
          </button>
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
          onPointerUp={() => {
            // Save as soon as the user releases the seek bar, so progress and
            // "Continue listening" reflect the new position immediately.
            const t = audioRef.current?.currentTime ?? current;
            void saveProgress(book.id, chapter.id, t).catch(() => {});
          }}
          aria-label="Seek within chapter"
          className="h-1.5 flex-1 cursor-pointer accent-amber-600"
        />
        <span className="w-10 text-xs tabular-nums text-ink/50">
          {fmt(duration || chapter.duration_seconds)}
        </span>
      </div>

      {/* Sleep timer + speed + volume */}
      <div className={`${showOptions ? 'flex' : 'hidden'} mt-3 flex-wrap items-center justify-between gap-3 sm:flex sm:justify-end sm:gap-4`}>
        <label className="flex items-center gap-2 text-sm text-ink/60">
          <Moon size={16} aria-hidden="true" />
          <select
            className="rounded-md border border-ink/15 bg-surface px-2 py-1 text-ink"
            value={sleep}
            onChange={(e) => setSleep(Number(e.target.value))}
            aria-label="Sleep timer"
          >
            <option value={0}>Sleep: Off</option>
            <option value={5}>5 min</option>
            <option value={15}>15 min</option>
            <option value={30}>30 min</option>
            <option value={60}>60 min</option>
            <option value={-1}>End of chapter</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-ink/60">
          Speed
          <select
            className="rounded-md border border-ink/15 bg-surface px-2 py-1 text-ink"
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

      <p className="mt-3 hidden text-center text-[11px] text-ink/35 sm:block">
        Shortcuts: Space play/pause · ← 15s · → 30s · ↑↓ volume · N/P chapter
      </p>
    </section>
  );
}