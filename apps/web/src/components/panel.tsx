/**
 * Shared building blocks for the Stall Owner and Admin areas (Update 3).
 * The Account page uses the edit sheet and row motion too (editing your
 * reviews), so this module ships with the main bundle.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ApiError } from '../lib/api';
import { DUR, prefersReducedMotion } from '../lib/motion';
import { Sheet } from './controls/Sheet';
import { useToast } from './Toast';
import { ConfirmDialog, Skeleton, StatusMessage, useSubmitGuard } from './ui';

export type Status = { kind: 'success' | 'error'; text: string } | null;
export type FieldErrors = Record<string, string[] | undefined>;

export const fieldError = (f: FieldErrors, k: string) => f[k]?.[0];

/** A sheet's toast waits until the sheet has closed: while it is open, screen readers cannot reach the toast area. */
const AFTER_SHEET_MS = Math.round(DUR.sheet * 1000) + 80;

/**
 * Runs one save at a time and keeps its result. `how` says where success is
 * shown: "inline" next to the form, or "toast" when the form closes or the
 * page changes (a sheet, or "create" that opens the new record). Errors
 * always stay inline, next to the fields they are about.
 */
export function useAction() {
  const toast = useToast();
  const [status, setStatus] = useState<Status>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard();
  const run = <T,>(fn: () => Promise<T>, success: string, after?: (result: T) => void, how: 'inline' | 'toast' = 'inline') =>
    guard(async () => {
      setBusy(true);
      setStatus(null);
      setFieldErrors({});
      try {
        const result = await fn();
        if (how === 'toast') window.setTimeout(() => toast(success), AFTER_SHEET_MS);
        else setStatus({ kind: 'success', text: success });
        after?.(result);
      } catch (e) {
        const err = e as ApiError;
        setFieldErrors(err.fields ?? {});
        setStatus({ kind: 'error', text: err.message });
      } finally {
        setBusy(false);
      }
    });
  const reset = useCallback(() => {
    setStatus(null);
    setFieldErrors({});
  }, []);
  return { status, setStatus, fieldErrors, busy, run, reset };
}

/**
 * Actions on single rows (role, deactivate, publish…): only the row being
 * changed is busy, so the rest of the list stays usable.
 */
export function useRowBusy() {
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const running = useRef(new Set<string>());
  const isBusy = (id: number | string) => busy.has(String(id));
  const track = useCallback(async (id: number | string, fn: () => Promise<unknown>) => {
    const key = String(id);
    if (running.current.has(key)) return;
    running.current.add(key);
    setBusy((s) => new Set(s).add(key));
    try {
      await fn();
    } finally {
      running.current.delete(key);
      setBusy((s) => {
        const next = new Set(s);
        next.delete(key);
        return next;
      });
    }
  }, []);
  return { isBusy, track };
}

/**
 * Row feedback for tables and lists: a row that appears after a save (a new
 * record) or that you just edited glows briefly; a deleted row tints and
 * fades before the list reloads. Changing `scope` (a filter) resets what
 * counts as new, so filtered-in rows never glow.
 */
export function useRowMotion(ids: Array<number | string> | undefined, scope = '') {
  const known = useRef<{ scope: string; ids: Set<string> } | null>(null);
  const [glow, setGlow] = useState<Set<string>>(() => new Set());
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const flash = useCallback((id: number | string) => {
    const key = String(id);
    setGlow((s) => new Set(s).add(key));
    timers.current.push(
      window.setTimeout(() => {
        setGlow((s) => {
          const next = new Set(s);
          next.delete(key);
          return next;
        });
      }, 1700),
    );
  }, []);

  const key = ids?.map(String).join(',');
  useEffect(() => {
    if (key === undefined) return;
    const now = new Set(key ? key.split(',') : []);
    const before = known.current;
    if (before && before.scope === scope) for (const id of now) if (!before.ids.has(id)) flash(id);
    known.current = { scope, ids: now };
    // Rows that have left the list need no "leaving" mark any more.
    setLeaving((s) => {
      if (![...s].some((id) => !now.has(id))) return s;
      return new Set([...s].filter((id) => now.has(id)));
    });
  }, [key, scope, flash]);

  /** Tint and fade a row out, then run `then` (usually the list reload). */
  const leave = useCallback((id: number | string, then: () => void) => {
    setLeaving((s) => new Set(s).add(String(id)));
    timers.current.push(window.setTimeout(then, prefersReducedMotion() ? 0 : 280));
  }, []);

  const rowClass = (id: number | string) => (leaving.has(String(id)) ? 'row-leaving' : glow.has(String(id)) ? 'row-new' : '');
  return { rowClass, flash, leave };
}

/** A toast shown once a sheet or dialog has closed (see AFTER_SHEET_MS). */
export function useLaterToast() {
  const toast = useToast();
  return useCallback((message: string, kind: 'success' | 'error' = 'success') => window.setTimeout(() => toast(message, kind), AFTER_SHEET_MS), [toast]);
}

/** The last value that was set: a closing sheet keeps showing its content while it slides away. */
export function useSticky<T>(value: T | null | undefined): T | null {
  const last = useRef<T | null>(null);
  if (value != null) last.current = value;
  return value ?? last.current;
}

/** The index of a row for the staggered entrance (`--i`). */
export const rowIndex = (i: number) => ({ '--i': i }) as CSSProperties;

/**
 * Every Stall Owner and Admin section: the heading is shown at once, outside
 * any loading state, so switching tabs never flashes an empty page.
 */
export function PanelSection({ title, description, action, children }: { title: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl md:text-4xl" tabIndex={-1} data-page-heading>
            {title}
          </h1>
          {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** A table-shaped placeholder that takes the space the real table will. */
export function TableSkeleton({ rows = 6, filters = false }: { rows?: number; filters?: boolean }) {
  return (
    <div role="status" aria-label="Loading">
      {filters && <Skeleton className="mb-4 h-11 w-72 max-w-full rounded-full" />}
      <div className="overflow-hidden rounded-[16px] border border-line bg-surface">
        <div className="h-11 border-b border-line bg-raised/60" />
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-b-0">
            <Skeleton className="h-4 w-8" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Card-list placeholder (menu items, reviews). */
export function CardListSkeleton({ count = 3, height = 'h-32' }: { count?: number; height?: string }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={`${height} rounded-[16px]`} />
      ))}
    </div>
  );
}

/** Overview tiles placeholder. */
export function TilesSkeleton({ count, className }: { count: number; className: string }) {
  return (
    <ul className={className} role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <Skeleton className="h-[92px] rounded-[16px]" />
        </li>
      ))}
    </ul>
  );
}

/** A small placeholder pill for a name that is still loading (instead of "#12"). */
export function NamePending() {
  return <span className="skeleton inline-block h-4 w-20 rounded-full align-middle" aria-label="Loading" role="img" />;
}

/** A number that counts up to its value (dashboards): shared with the snack plan. */
export { CountUp } from './controls/CountUp';

/**
 * Editing in a side sheet (Update 3): the list underneath never moves.
 * Closing with unsaved changes asks first. Put the form's own errors inside
 * (`status`); success is shown as a toast after the sheet closes.
 */
export function EditSheet({
  open,
  title,
  description,
  dirty = false,
  onClose,
  status,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  dirty?: boolean;
  onClose: () => void;
  status?: Status;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (next) return;
          if (dirty) setConfirm(true);
          else onClose();
        }}
        title={title}
        description={description}
        wide={wide}
        footer={footer}
      >
        {children}
        {status?.kind === 'error' && <StatusMessage kind="error">{status.text}</StatusMessage>}
      </Sheet>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Discard your changes?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setConfirm(false);
          onClose();
        }}
      >
        What you changed here has not been saved yet.
      </ConfirmDialog>
    </>
  );
}

/** Save and Cancel for a sheet's footer (render it inside the sheet); Save submits the form by its id. */
export function SheetActions({ formId, busy, label, busyLabel = 'Saving…' }: { formId: string; busy: boolean; label: string; busyLabel?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {/* Closing goes through the sheet, so unsaved changes are checked. */}
      <Dialog.Close className="btn btn-quiet">Cancel</Dialog.Close>
      <button type="submit" form={formId} className="btn btn-primary" disabled={busy}>
        {busy ? busyLabel : label}
      </button>
    </div>
  );
}
