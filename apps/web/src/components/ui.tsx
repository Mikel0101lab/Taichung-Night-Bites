import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Clock, RotateCw, SearchX, Star, X } from 'lucide-react';
import { FoodArt } from './Art';
import { dishAsset } from '../content/assets';
import { noteFor } from '../content/marketNotes';
import { describeDays, hoursState } from '../lib/hours';
import { formatRating, formatTime, plural } from '../lib/format';
import type { ApiError } from '../lib/api';

/* ------------------------------------------------------------------ motion */
export const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Reveal once per page visit: short fade + 16px rise when the block
 * scrolls into view. Content is never left hidden: elements already on
 * screen are shown at once, and a timeout shows everything after 1.2s
 * even if the observer never fires.
 */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'pending' | 'shown'>('idle');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setState('shown');
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) return setState('shown'); // already visible: no hiding
    setState('pending');
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState('shown');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    const fallback = window.setTimeout(() => setState('shown'), 1200);
    return () => {
      io.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);
  const cls = state === 'pending' ? 'reveal-pending' : state === 'shown' ? 'reveal-shown' : '';
  return (
    <div ref={ref} className={`${cls} ${className}`} style={delay ? { transitionDelay: `${delay * 1000}ms` } : undefined}>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------- logo */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#171411" />
      <path d="M32 9v6" stroke="#FF6B35" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 22h24a4 4 0 0 1 0 8H20a4 4 0 0 1 0-8z" fill="#FF6B35" />
      <path d="M12 34h40c0 11-9 19-20 19S12 45 12 34z" fill="#FFF8EF" />
      <path d="M24 40h16" stroke="#A52D0D" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className="h-9 w-9 shrink-0" />
      <span className={`font-display text-[1.2rem] leading-none font-semibold ${light ? 'text-paper' : 'text-ink'}`}>
        Taichung <span className={light ? 'text-lantern' : 'text-ember'}>Night Bites</span>
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------- stars */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-[#d9c9b4]" fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} className="text-[#d9822b]" fill="currentColor" strokeWidth={0} />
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
    return <span className={`text-sm ${light ? 'text-paper/75' : 'text-muted'}`}>No reviews yet</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
      <Stars value={avg} />
      <span className={`tabular font-semibold ${light ? 'text-paper' : 'text-ink'}`}>{formatRating(avg)}</span>
      <span className={light ? 'text-paper/75' : 'text-muted'}>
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
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  error?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  return (
    <fieldset disabled={disabled} aria-describedby={error ? 'rating-error' : undefined}>
      <legend className="field-label">Your rating</legend>
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="relative cursor-pointer" onMouseEnter={() => setHover(n)}>
            <input
              type="radio"
              name="rating"
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="peer sr-only"
            />
            <span className="sr-only">
              {n} {n === 1 ? 'star' : 'stars'} — {labels[n]}
            </span>
            <motion.span
              className="flex h-11 w-11 items-center justify-center rounded-lg peer-focus-visible:outline-3 peer-focus-visible:outline-ember"
              animate={{ scale: value === n ? [1, 1.22, 1] : 1 }}
              transition={{ duration: 0.16, ease: EASE }}
              whileTap={{ scale: 0.88 }}
            >
              <Star
                size={30}
                strokeWidth={1.5}
                className={n <= shown ? 'text-[#d9822b]' : 'text-[#cdbba6]'}
                fill={n <= shown ? 'currentColor' : 'transparent'}
                style={{ transition: 'color 140ms, fill 140ms' }}
              />
            </motion.span>
          </label>
        ))}
        <span className="ml-2 min-w-[6rem] text-sm font-medium text-muted" aria-hidden="true">
          {shown ? labels[shown] : 'Choose 1–5'}
        </span>
      </div>
      {error && (
        <p id="rating-error" className="field-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/* ------------------------------------------------------------------- media */
export function DishMedia({
  dishId,
  dishName,
  category,
  className = '',
  priority = false,
}: {
  dishId: number;
  dishName: string;
  category: string;
  className?: string;
  priority?: boolean;
}) {
  const asset = dishAsset(dishId, dishName);
  if (asset.photo) {
    return (
      <img
        src={asset.photo}
        alt={asset.alt}
        width={asset.width}
        height={asset.height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  return <FoodArt seed={dishId} category={category} className={`h-full w-full ${className}`} />;
}

/* ------------------------------------------------------------------- hours */
export function MarketHours({
  market,
  compact = false,
  light = false,
}: {
  market: { market_id: number; open_time: string | null; close_time: string | null; open_days: string | null };
  compact?: boolean;
  light?: boolean;
}) {
  const note = noteFor(market.market_id);
  const state = hoursState(market.open_time, market.close_time, market.open_days);
  const hours =
    market.open_time && market.close_time
      ? `${formatTime(market.open_time)} – ${formatTime(market.close_time)}`
      : 'Hours unknown';
  const statusText = state === 'open' ? 'Within listed hours' : state === 'closed' ? 'Outside listed hours' : 'Status unknown';
  const dot = state === 'open' ? 'bg-jade' : state === 'closed' ? 'bg-muted' : 'bg-[#b8a58f]';
  return (
    <div className={`text-sm ${light ? 'text-paper/85' : 'text-muted'}`}>
      <p className={`flex items-center gap-1.5 font-medium ${light ? 'text-paper' : 'text-ink'}`}>
        <Clock size={15} aria-hidden="true" />
        <span className="tabular">{hours}</span>
        {!compact && <span className="font-normal">· {describeDays(market.open_days)}</span>}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
          {statusText} (Taipei time)
        </span>
        {!note.verified && (
          <span className={`chip ${light ? 'bg-paper/15 text-paper' : ''}`} title="Hours have not been verified against a current source">
            Unverified
          </span>
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ states */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading results">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <Skeleton className="aspect-[4/3] rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="container-page py-12" role="status" aria-label="Loading page">
      <Skeleton className="mb-4 h-5 w-40" />
      <Skeleton className="mb-8 h-12 w-2/3" />
      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <Skeleton className="aspect-[4/3]" />
        <div className="space-y-4">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'We could not load this' }: { error: ApiError | Error; onRetry?: () => void; title?: string }) {
  const status = (error as ApiError).status;
  return (
    <div role="alert" className="card mx-auto my-8 max-w-xl p-8 text-center">
      <AlertTriangle className="mx-auto mb-3 text-ember" size={32} aria-hidden="true" />
      <h2 className="text-2xl">{status === 404 ? 'Not found' : title}</h2>
      <p className="mt-2 text-muted">{error.message}</p>
      <div className="mt-5 flex justify-center gap-3">
        {onRetry && status !== 404 && (
          <button className="btn btn-primary" onClick={onRetry}>
            <RotateCw size={16} aria-hidden="true" /> Try again
          </button>
        )}
        <Link to="/explore" className="btn btn-secondary">
          Explore food
        </Link>
      </div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[20px] border border-dashed border-line bg-cream/60 px-6 py-10 text-center">
      <SearchX className="mx-auto mb-3 text-muted" size={30} aria-hidden="true" />
      <h3 className="text-xl">{title}</h3>
      {children && <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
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
            kind === 'success' ? 'bg-[#e6f2ec] text-jade' : 'bg-[#fdecea] text-[#9b1c1c]'
          }`}
        >
          {kind === 'success' ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
          <span>{children}</span>
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- pagination */
export function Pagination({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3">
      <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" /> Previous
      </button>
      <span className="tabular text-sm text-muted">
        Page {page} of {pages}
      </span>
      <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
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
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
}) {
  // Opened from state (no Dialog.Trigger), so remember what had focus and return it on close.
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) returnFocus.current = document.activeElement as HTMLElement | null;
  }, [open]);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-ink/50" />
        <Dialog.Content
          onCloseAutoFocus={(e) => {
            if (returnFocus.current?.isConnected) {
              e.preventDefault();
              returnFocus.current.focus();
            }
          }}
          className="dialog-center on-light fixed top-1/2 left-1/2 z-50 w-[min(92vw,460px)] rounded-[20px] bg-surface p-6 shadow-2xl">
          <Dialog.Title className="font-display text-2xl">{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="mt-2 text-muted">{children}</div>
          </Dialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <Dialog.Close className="btn btn-secondary">Cancel</Dialog.Close>
            <button className="btn btn-danger" onClick={onConfirm} disabled={busy}>
              {busy ? 'Working…' : confirmLabel}
            </button>
          </div>
          <Dialog.Close className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper-deep" aria-label="Close">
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
      {eyebrow && <p className="mb-2 text-sm font-semibold tracking-[0.14em] text-ember uppercase">{eyebrow}</p>}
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
              <Link to={item.to} className="hover:text-ink hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-ink">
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
