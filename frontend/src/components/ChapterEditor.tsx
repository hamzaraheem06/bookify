// Review screen editor: edit, include/exclude, add, delete, reorder and merge
// chapters before generating audio. It only changes the local draft; the page
// saves the whole list with one request.
import type { ReactNode } from 'react';
import { useState } from 'react';
import { ArrowDown, ArrowUp, Combine, Plus, Trash2 } from 'lucide-react';
import { newKey, type DraftChapter } from '../chapterDraft';
import { ConfirmDialog } from './ConfirmDialog';

const wordCount = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-lg border border-ink/10 text-ink/60 transition hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30 ${
        danger ? 'hover:border-clay/40 hover:text-clay' : ''
      }`}
    >
      {children}
    </button>
  );
}

export function ChapterEditor({
  draft,
  onChange,
}: {
  draft: DraftChapter[];
  onChange: (next: DraftChapter[]) => void;
}) {
  const [chapterToDelete, setChapterToDelete] = useState<number | null>(null);

  const update = (i: number, patch: Partial<DraftChapter>) =>
    onChange(draft.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  const move = (i: number, delta: number) => {
    const j = i + delta;
    if (j < 0 || j >= draft.length) return;
    const next = [...draft];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  // Merge chapter i with the one after it: keep the first title, join the text.
  const mergeWithNext = (i: number) => {
    if (i >= draft.length - 1) return;
    const a = draft[i];
    const b = draft[i + 1];
    const merged = {
      ...a,
      content: [a.content.trim(), b.content.trim()].filter(Boolean).join('\n\n'),
      included: a.included || b.included,
    };
    onChange([...draft.slice(0, i), merged, ...draft.slice(i + 2)]);
  };

  const remove = (i: number) => {
    if (draft.length <= 1) return;
    setChapterToDelete(i);
  };

  const insertAfter = (i: number) => {
    const blank = { key: newKey(), title: `New chapter`, content: '', included: true };
    onChange([...draft.slice(0, i + 1), blank, ...draft.slice(i + 1)]);
  };

  const includedCount = draft.filter((c) => c.included).length;
  const chapterPendingDelete = chapterToDelete === null ? null : draft[chapterToDelete];
  const deleteDescription = chapterPendingDelete
    ? chapterPendingDelete.content.trim()
      ? `“${chapterPendingDelete.title || 'Untitled chapter'}” and its text will be removed from this review.`
      : `“${chapterPendingDelete.title || 'Untitled chapter'}” will be removed from this review.`
    : '';

  return (
    <div>
      <ConfirmDialog
        open={chapterToDelete !== null}
        title="Delete this chapter?"
        description={deleteDescription}
        confirmLabel="Delete chapter"
        danger
        onCancel={() => setChapterToDelete(null)}
        onConfirm={() => {
          if (chapterToDelete !== null) {
            onChange(draft.filter((_, idx) => idx !== chapterToDelete));
          }
          setChapterToDelete(null);
        }}
      />
      <p className="mb-4 text-sm text-ink/60">
        {includedCount} of {draft.length} chapter{draft.length === 1 ? '' : 's'} will be narrated.
        Use the buttons on each chapter to reorder, merge, delete or add chapters.
      </p>

      <ol className="space-y-4">
        {draft.map((c, i) => (
          <li key={c.key} className={`card p-4 transition ${c.included ? '' : 'opacity-60'}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <span className="hidden h-8 w-8 shrink-0 place-items-center self-center rounded-full bg-cream text-sm font-semibold text-ink sm:grid">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <label htmlFor={`title-${c.key}`} className="field-label">
                  <span className="sm:hidden">{String(i + 1).padStart(2, '0')} · </span>Chapter title
                </label>
                <input
                  id={`title-${c.key}`}
                  className="field-input"
                  value={c.title}
                  maxLength={300}
                  onChange={(e) => update(i, { title: e.target.value })}
                />
              </div>
              <div className="flex shrink-0 gap-1.5" role="group" aria-label={`Actions for chapter ${i + 1}`}>
                <IconButton label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
                  <ArrowUp size={16} />
                </IconButton>
                <IconButton label="Move down" onClick={() => move(i, 1)} disabled={i === draft.length - 1}>
                  <ArrowDown size={16} />
                </IconButton>
                <IconButton label="Merge with next chapter" onClick={() => mergeWithNext(i)} disabled={i === draft.length - 1}>
                  <Combine size={16} />
                </IconButton>
                <IconButton label="Delete chapter" onClick={() => remove(i)} disabled={draft.length <= 1} danger>
                  <Trash2 size={16} />
                </IconButton>
              </div>
            </div>

            <label htmlFor={`content-${c.key}`} className="field-label mt-3">
              Text <span className="font-normal normal-case tracking-normal text-ink/40">· {wordCount(c.content)} words</span>
            </label>
            <textarea
              id={`content-${c.key}`}
              className="field-input min-h-28"
              value={c.content}
              onChange={(e) => update(i, { content: e.target.value })}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm text-ink/70">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-amber-600"
                  checked={c.included}
                  onChange={(e) => update(i, { included: e.target.checked })}
                />
                Include this chapter in the audiobook
              </label>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-amber-700 hover:bg-amber-50"
                onClick={() => insertAfter(i)}
              >
                <Plus size={14} /> Add chapter below
              </button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
