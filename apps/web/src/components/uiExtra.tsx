/**
 * Shared parts used only by pages that load on demand (dish, item, stall, plan,
 * account, admin and owner pages): ratings, the star input, the form status
 * line, the confirm dialog, form fields, the page intro and breadcrumbs.
 * Kept apart from ui.tsx so they stay out of the first download (Home and Food);
 * ui.tsx re-exports them, so imports from './ui' keep working.
 */
import { useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ChevronRight, Star, X } from 'lucide-react';
import { Link } from './AppLink';
import { formatRating, plural } from '../lib/format';
import { MOTION } from '../lib/motion';
import { useReturnFocus } from '../lib/returnFocus';

/* ------------------------------------------------------------------- stars */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-star-empty" fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} className="text-star" fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** "4.3 ★ (12 reviews)" or "No reviews yet" — never a zero-star product. */
export function RatingSummary({
  avg,
  count,
  scope,
  light = false,
}: {
  avg: number | null;
  count: number;
  scope?: string;
  light?: boolean;
}) {
  if (!count || avg === null) {
    return <span className={`text-sm ${light ? 'text-on-night/75' : 'text-muted'}`}>No reviews yet</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
      <Stars value={avg} />
      <span className={`tabular font-semibold ${light ? 'text-on-night' : 'text-fg'}`}>{formatRating(avg)}</span>
      <span className={light ? 'text-on-night/75' : 'text-muted'}>
        ({plural(count, 'review')}
        {scope ? ` · ${scope}` : ''})
      </span>
      <span className="sr-only">Average rating {formatRating(avg)} out of 5.</span>
    </span>
  );
}

/** Keyboard-operable 1–5 star radio group with a small tactile response. */
export function StarInput({
  value,
  onChange,
  disabled,
  error,
  name = 'rating',
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  error?: string;
  /** The radio group's name; give each form on a page its own. */
  name?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  const errorId = `${name}-error`;
  return (
    <fieldset disabled={disabled} aria-describedby={error ? errorId : undefined}>
      <legend className="field-label">Your rating</legend>
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="relative cursor-pointer" onMouseEnter={() => setHover(n)}>
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="peer sr-only"
            />
            <span className="sr-only">
              {n} {n === 1 ? 'star' : 'stars'} — {labels[n]}
            </span>
            <motion.span
              className="flex h-11 w-11 items-center justify-center rounded-lg peer-focus-visible:outline-3 peer-focus-visible:outline-accent"
              animate={{ scale: value === n ? [1, 1.22, 1] : 1 }}
              transition={MOTION.control}
              whileTap={{ scale: 0.88 }}
            >
              <Star
                size={30}
                strokeWidth={1.5}
                className={n <= shown ? 'text-star' : 'text-star-empty'}
                fill={n <= shown ? 'currentColor' : 'transparent'}
                style={{ transition: 'color 140ms, fill 140ms' }}
              />
            </motion.span>
          </label>
        ))}
        {/* The word for the stars slides in each time it changes. */}
        <span key={shown} className={`star-word ml-2 min-w-[6rem] text-sm font-semibold ${shown ? 'text-fg' : 'text-muted'}`} data-level={shown || undefined} aria-hidden="true">
          {shown ? labels[shown] : 'Choose 1–5'}
        </span>
      </div>
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Polite status line near a form; announced to screen readers. */
export function StatusMessage({ kind, children }: { kind: 'success' | 'error' | null; children?: ReactNode }) {
  return (
    <div aria-live="polite" className="min-h-0">
      {kind && children && (
        <p
          key={String(children)}
          role={kind === 'error' ? 'alert' : 'status'}
          className={`anim-fade-up mt-3 flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
            kind === 'success' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
          }`}
        >
          {kind === 'success' ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
          <span>{children}</span>
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ dialog */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  children,
  confirmLabel,
  onConfirm,
  busy,
  cancelLabel = 'Cancel',
  tone = 'danger',
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  cancelLabel?: string;
  /** "primary" for a confirmation that is not destructive. */
  tone?: 'danger' | 'primary';
}) {
  // Opened from state (no Dialog.Trigger), so remember what had focus and return it on close.
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/60" />
        <Dialog.Content
          onCloseAutoFocus={onCloseAutoFocus}
          className="dialog-center fixed top-1/2 left-1/2 z-50 w-[min(92vw,460px)] rounded-[20px] border border-line bg-surface p-6 shadow-2xl">
          <Dialog.Title className="text-2xl font-bold">{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="mt-2 text-muted">{children}</div>
          </Dialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <Dialog.Close className="btn btn-secondary">{cancelLabel}</Dialog.Close>
            <button className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
              {busy ? 'Working…' : confirmLabel}
            </button>
          </div>
          <Dialog.Close className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full hover:bg-raised" aria-label="Close">
            <X size={18} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ------------------------------------------------------------------- forms */
export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Small helper to prevent accidental double submits. */
export function useSubmitGuard() {
  const busy = useRef(false);
  return async (fn: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } finally {
      busy.current = false;
    }
  };
}

export function PageIntro({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="pt-10 pb-6 md:pt-14">
      {eyebrow && <p className="mb-2 text-sm font-semibold tracking-[0.12em] text-accent uppercase">{eyebrow}</p>}
      <h1 className="text-4xl md:text-5xl lg:text-[3.5rem]" tabIndex={-1} data-page-heading>
        {title}
      </h1>
      {children && <div className="mt-4 max-w-2xl text-lg text-muted">{children}</div>}
    </header>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="pt-6 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {item.to ? (
              <Link to={item.to} className="hover:text-fg hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-fg">
                {item.label}
              </span>
            )}
            {i < items.length - 1 && <ChevronRight size={14} aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
