import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from './AppLink';
import { AlertTriangle, ChevronLeft, ChevronRight, Clock, RotateCw, SearchX } from 'lucide-react';
import { noteFor } from '../content/marketNotes';
import { describeDays, hoursState } from '../lib/hours';
import { formatTime } from '../lib/format';
import type { ApiError } from '../lib/api';

// Parts only the on-demand pages use live in uiExtra.tsx, so they stay out of the first download.
export { Breadcrumbs, ConfirmDialog, Field, PageIntro, RatingSummary, StarInput, Stars, StatusMessage, useSubmitGuard } from './uiExtra';

/* ------------------------------------------------------------------ motion */
// Timing lives in lib/motion.ts; EASE is re-exported for existing imports.
export { EASE } from '../lib/motion';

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
      <rect width="64" height="64" rx="18" fill="#963926" />
      <path d="M32 9v6" stroke="#FFF8EE" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 22h24a4 4 0 0 1 0 8H20a4 4 0 0 1 0-8z" fill="#D9A04C" />
      <path d="M12 34h40c0 11-9 19-20 19S12 45 12 34z" fill="#FFF8EE" />
      <path d="M24 40h16" stroke="#963926" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className="h-9 w-9 shrink-0" />
      {/* Two lines on very narrow phones so the header buttons always fit. */}
      <span
        className={`font-display text-[1.08rem] leading-[1.05] font-semibold tracking-[-0.01em] min-[420px]:text-[1.22rem] min-[420px]:leading-none ${light ? 'text-on-night' : 'text-fg'}`}
      >
        <span className="block min-[420px]:inline">Taichung </span>
        <span className={light ? 'text-night-accent' : 'text-accent'}>Night Bites</span>
      </span>
    </span>
  );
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
  const dot = state === 'open' ? 'bg-accent' : state === 'closed' ? 'bg-muted' : 'bg-line-strong';
  return (
    <div className={`text-sm ${light ? 'text-on-night/85' : 'text-muted'}`}>
      <p className={`flex items-center gap-1.5 font-medium ${light ? 'text-on-night' : 'text-fg'}`}>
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
          <span className={`chip ${light ? 'bg-on-night/15 text-on-night' : ''}`} title="Hours have not been verified against a current source">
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
      <AlertTriangle className="mx-auto mb-3 text-accent" size={32} aria-hidden="true" />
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
    <div className="rounded-[20px] border border-dashed border-line bg-raised/60 px-6 py-10 text-center">
      <SearchX className="mx-auto mb-3 text-muted" size={30} aria-hidden="true" />
      <h3 className="text-xl">{title}</h3>
      {children && <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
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
