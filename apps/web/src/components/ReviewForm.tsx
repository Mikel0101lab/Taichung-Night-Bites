import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { ConfirmDialog, StarInput, StatusMessage, useSubmitGuard } from './ui';
import { ApiError, api } from '../lib/api';
import { prefersReducedMotion } from '../lib/motion';
import type { Review } from '../lib/types';

export type ReviewOutcome = 'created' | 'updated' | 'deleted' | 'duplicate';

/** What each outcome tells the visitor (the item page shows it inline, Account as a toast). */
export const REVIEW_MESSAGES: Record<ReviewOutcome, string> = {
  created: 'Thanks! Your review was saved.',
  updated: 'Your review was updated.',
  deleted: 'Your review was deleted.',
  duplicate: 'You already reviewed this item — showing your existing review.',
};

const MAX_COMMENT = 1000;
/** How long the button shows "✓ Saved" before the form is swapped away. */
const SAVED_PAUSE_MS = 520;

/**
 * Write, edit or delete your review of one listing (Update 3). The item
 * page shows it in place; the Account page opens it in a side panel, so
 * editing never leaves the page you are on.
 *
 * After a save the button turns into "✓ Saved" for a moment, then
 * `onDone` gets the outcome and the saved review (so the page can show it
 * before its data reloads). Reduced motion: no pause.
 */
export function ReviewForm({
  menuItemId,
  existing,
  onDone,
  title,
  cancel,
  autoFocus = false,
  onDirtyChange,
  className = '',
}: {
  menuItemId: number;
  existing: Review | null;
  onDone: (outcome: ReviewOutcome, review: Review | null) => void;
  /** A heading inside the form (the side panel has its own). */
  title?: ReactNode;
  /** A Cancel control, if the form can be left without saving. */
  cancel?: ReactNode;
  /** Put focus on the chosen star when the form appears (opened by a click). */
  autoFocus?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  className?: string;
}) {
  const uid = useId();
  const root = useRef<HTMLFormElement>(null);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const guard = useSubmitGuard();
  const pause = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pause.current), []);

  const dirty = rating !== (existing?.rating ?? 0) || comment !== (existing?.comment ?? '');
  useEffect(() => onDirtyChange?.(dirty && !saved), [dirty, saved, onDirtyChange]);

  useEffect(() => {
    if (!autoFocus) return;
    const stars = [...(root.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? [])];
    (stars.find((s) => s.checked) ?? stars[0])?.focus({ preventScroll: true });
  }, [autoFocus]);

  /** Show "✓ Saved" briefly, then hand over (the form stays disabled meanwhile). */
  const finish = (outcome: ReviewOutcome, review: Review | null) => {
    if (prefersReducedMotion()) {
      onDone(outcome, review);
      return;
    }
    setSaved(true);
    pause.current = window.setTimeout(() => onDone(outcome, review), SAVED_PAUSE_MS);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!rating) {
      setRatingError('Choose 1 to 5 stars.');
      return;
    }
    void guard(async () => {
      setBusy(true);
      setError(null);
      setRatingError(undefined);
      try {
        if (existing) {
          const res = await api<{ review: Review }>(`/reviews/${existing.review_id}`, { method: 'PUT', body: { rating, comment } });
          finish('updated', res.review);
        } else {
          const res = await api<{ review: Review }>(`/menu-items/${menuItemId}/reviews`, { method: 'POST', body: { rating, comment } });
          finish('created', res.review);
        }
      } catch (err) {
        const e = err as ApiError;
        if (e.code === 'duplicate') {
          onDone('duplicate', null);
          return;
        }
        setError(e.message);
        if (e.fields?.rating) setRatingError(e.fields.rating[0]);
        setBusy(false);
      }
    });
  };

  const remove = () =>
    guard(async () => {
      if (!existing) return;
      setBusy(true);
      try {
        await api(`/reviews/${existing.review_id}`, { method: 'DELETE' });
        setConfirmDelete(false);
        onDone('deleted', null);
      } catch (err) {
        setError((err as ApiError).message);
        setConfirmDelete(false);
        setBusy(false);
      }
    });

  const left = MAX_COMMENT - comment.length;
  const counterTone = left <= 0 ? 'text-danger' : left <= 100 ? 'text-warning' : 'text-muted';

  return (
    <form ref={root} onSubmit={submit} className={`review-form ${className}`} noValidate aria-busy={busy}>
      {title && <h3 className="mb-4 text-2xl">{title}</h3>}
      <StarInput name={`${uid}-rating`} value={rating} onChange={setRating} disabled={busy} error={ratingError} />
      <div className="mt-4">
        <label htmlFor={`${uid}-comment`} className="field-label">
          Comment <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id={`${uid}-comment`}
          className="input min-h-28"
          maxLength={MAX_COMMENT}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={busy}
          aria-describedby={`${uid}-count`}
          placeholder="What stood out? Portion, flavor, wait time…"
        />
        <div className="mt-1.5 flex items-center gap-3">
          <span className="review-meter" aria-hidden="true">
            <span className="review-meter-fill" style={{ transform: `scaleX(${Math.min(1, comment.length / MAX_COMMENT)})` }} data-tone={left <= 100 ? 'warn' : undefined} />
          </span>
          <p id={`${uid}-count`} className={`tabular shrink-0 text-xs transition-colors ${counterTone}`}>
            {comment.length}/{MAX_COMMENT}
            <span className="sr-only"> characters used</span>
          </p>
        </div>
      </div>
      <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className={`btn btn-primary ${saved ? 'btn-saved' : ''}`} type="submit" disabled={busy}>
          {saved ? (
            <span className="anim-pop inline-flex items-center gap-1.5">
              <Check size={18} strokeWidth={2.5} aria-hidden="true" /> Saved
            </span>
          ) : busy ? (
            'Saving…'
          ) : existing ? (
            'Save changes'
          ) : (
            'Post review'
          )}
        </button>
        {cancel}
        {existing && (
          <button type="button" className="btn btn-secondary btn-danger-quiet ml-auto" onClick={() => setConfirmDelete(true)} disabled={busy}>
            <Trash2 size={16} aria-hidden="true" /> Delete
          </button>
        )}
      </div>
      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete your review?" confirmLabel="Delete review" onConfirm={remove} busy={busy}>
        This permanently removes your rating and comment for this menu item.
      </ConfirmDialog>
    </form>
  );
}
