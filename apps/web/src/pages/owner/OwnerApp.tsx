/**
 * Stall Owner area (/owner). Loaded as a separate chunk. (Internal role: 'owner'.)
 *
 * Every action is checked again by the server (requireOwner plus an
 * ownership check on each stall, listing, and photo). This UI only makes
 * those rules easy to follow; it is not the security boundary.
 */
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  ClipboardList,
  ImagePlus,
  PencilLine,
  Plus,
  RefreshCw,
  Send,
  Store,
  Trash2,
  Undo2,
} from 'lucide-react';
import { PhotoComingSoon } from '../../components/Photo';
import { ConfirmDialog, EmptyState, ErrorState, Field, Skeleton, Stars, StatusMessage, useSubmitGuard } from '../../components/ui';
import { mediaUrl } from '../../content/assets';
import { ApiError, api, uploadWithProgress } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { CATEGORIES, type Category, type Market } from '../../lib/types';
import { categoryLabel, formatDate, formatNT, formatRating, plural } from '../../lib/format';

/* ------------------------------------------------------------------ types */
type StallStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'suspended';
type ItemStatus = 'draft' | 'published' | 'archived';

interface OwnerStall {
  stall_id: number;
  stall_name: string;
  status: StallStatus;
  location_note: string | null;
  decision_reason: string | null;
  decided_at: string | null;
  submitted_at: string | null;
  market_id: number;
  market_name: string;
  listing_count: number;
}

interface StallDetail {
  stall_id: number;
  market_id: number;
  market_name: string;
  stall_name: string;
  location_note: string | null;
  description: string | null;
  public_phone: string | null;
  public_email: string | null;
  applicant_name: string | null;
  applicant_phone: string | null;
  status: StallStatus;
  decision_reason: string | null;
  submitted_at: string | null;
  decided_at: string | null;
}

interface HistoryRow {
  history_id: number;
  from_status: StallStatus | null;
  to_status: StallStatus;
  reason: string | null;
  created_at: string;
  actor: string;
  actor_role: string;
}

interface OwnerItem {
  menu_item_id: number;
  stall_id: number;
  price_ntd: number;
  status: ItemStatus;
  is_available: number | boolean;
  display_name: string | null;
  description: string | null;
  illustration_key: string | null;
  updated_at: string | null;
  item_name: string;
  dish_id: number;
  dish_name: string;
  category: Category;
  dish_description: string | null;
  avg_rating: number | null;
  review_count: number;
  cover_key: string | null;
  image_count: number;
  stall_name?: string;
  stall_status?: StallStatus;
}

interface OwnerImage {
  image_id: number;
  storage_key: string;
  alt_text: string | null;
  width: number;
  height: number;
  byte_size?: number;
}

/* ---------------------------------------------------------------- helpers */
const STALL_STATUS: Record<StallStatus, { label: string; chip: string; note: string }> = {
  draft: { label: 'Draft', chip: '', note: 'Not sent yet. Finish the details and submit it for review.' },
  pending: { label: 'Under review', chip: 'chip-warning', note: 'An administrator is reviewing this application.' },
  approved: { label: 'Approved', chip: 'chip-accent', note: 'Live on the site. You can manage its menu and photos.' },
  rejected: { label: 'Changes needed', chip: 'chip-danger', note: 'Update the application using the reviewer’s note, then resubmit.' },
  suspended: { label: 'Suspended', chip: 'chip-danger', note: 'Hidden from the public. Menu changes are paused.' },
};

const ITEM_STATUS: Record<ItemStatus, { label: string; chip: string }> = {
  published: { label: 'Published', chip: 'chip-accent' },
  draft: { label: 'Draft', chip: '' },
  archived: { label: 'Archived', chip: '' },
};

function StallChip({ status }: { status: StallStatus }) {
  const s = STALL_STATUS[status];
  return <span className={`chip ${s.chip}`}>{s.label}</span>;
}

type Status = { kind: 'success' | 'error'; text: string } | null;

function useAction() {
  const [status, setStatus] = useState<Status>(null);
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard();
  const run = (fn: () => Promise<unknown>, success: string, after?: (result: any) => void) =>
    guard(async () => {
      setBusy(true);
      setStatus(null);
      setFields({});
      try {
        const result = await fn();
        setStatus({ kind: 'success', text: success });
        after?.(result);
      } catch (e) {
        const err = e as ApiError;
        setFields(err.fields ?? {});
        setStatus({ kind: 'error', text: err.message });
      } finally {
        setBusy(false);
      }
    });
  return { status, setStatus, fields, busy, run };
}

const fieldError = (f: Record<string, string[] | undefined>, k: string) => f[k]?.[0];

function Section({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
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

function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="mt-6 h-48" />
    </div>
  );
}

/** Approved stalls, with the selected one kept in ?stall=. */
function useApprovedStalls() {
  const stalls = useApi<{ stalls: OwnerStall[] }>('/owner/stalls');
  const [sp, setSp] = useSearchParams();
  const approved = (stalls.data?.stalls ?? []).filter((s) => s.status === 'approved' || s.status === 'suspended');
  const wanted = Number(sp.get('stall'));
  const selected = approved.find((s) => s.stall_id === wanted) ?? approved[0];
  const select = (id: number) => {
    const next = new URLSearchParams(sp);
    next.set('stall', String(id));
    setSp(next, { replace: true });
  };
  return { stalls, approved, selected, select };
}

function StallPicker({ approved, selected, onSelect }: { approved: OwnerStall[]; selected?: OwnerStall; onSelect: (id: number) => void }) {
  if (approved.length <= 1) return null;
  return (
    <label className="mb-5 flex max-w-sm flex-col gap-1">
      <span className="field-label">Stall</span>
      <select className="input" value={selected?.stall_id ?? ''} onChange={(e) => onSelect(Number(e.target.value))}>
        {approved.map((s) => (
          <option key={s.stall_id} value={s.stall_id}>
            {s.stall_name} · {s.market_name.replace(' Night Market', '')}
          </option>
        ))}
      </select>
    </label>
  );
}

function NoApprovedStall() {
  return (
    <EmptyState
      title="No approved stall yet"
      action={
        <Link className="btn btn-primary" to="/owner/applications">
          See your applications
        </Link>
      }
    >
      Menus and photos open up once an administrator approves one of your stalls.
    </EmptyState>
  );
}

/* --------------------------------------------------------------- overview */
interface OverviewData {
  stallsByStatus: Partial<Record<StallStatus, number>>;
  listings: { total: number; published: number; drafts: number; sold_out: number } | null;
  reviews: { review_count: number; avg_rating: number | null } | null;
  recentReviews: { review_id: number; rating: number; comment: string | null; created_at: string; nickname: string; item_name: string; stall_name: string; menu_item_id: number }[];
}

function Overview() {
  const { user } = useAuth();
  const { data, error, reload } = useApi<OverviewData>('/owner/overview');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const s = data.stallsByStatus;
  const totalStalls = Object.values(s).reduce((a, b) => a + (b ?? 0), 0);
  const tiles: [string, ReactNode, string][] = [
    ['Approved stalls', s.approved ?? 0, '/owner/stalls'],
    ['Applications under review', s.pending ?? 0, '/owner/applications'],
    ['Published listings', data.listings?.published ?? 0, '/owner/menu'],
    ['Draft listings', data.listings?.drafts ?? 0, '/owner/menu'],
    ['Sold out now', data.listings?.sold_out ?? 0, '/owner/menu'],
    [
      'Average rating',
      data.reviews?.review_count ? `${formatRating(data.reviews.avg_rating)} ★` : '—',
      '/owner/menu',
    ],
  ];

  return (
    <Section title={`Welcome, ${user?.first_name ?? 'owner'}`} description="Your stalls, listings, and what customers are saying.">
      {totalStalls === 0 ? (
        <div className="card p-6">
          <Store size={26} className="text-accent" aria-hidden="true" />
          <h2 className="mt-3 text-2xl">List your first stall</h2>
          <p className="mt-1 max-w-xl text-muted">
            Tell us where the stall is and what it sells. An administrator reviews each application, usually within a few days, before it appears on the site.
          </p>
          <Link to="/owner/stalls/new" className="btn btn-primary mt-5">
            <Plus size={16} aria-hidden="true" /> Start an application
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {tiles.map(([label, n, to]) => (
            <li key={label}>
              <Link to={to} className="card card-interactive block h-full p-4">
                <span className="text-sm text-muted">{label}</span>
                <span className="tabular block text-3xl font-bold">{n}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(s.rejected ?? 0) > 0 && (
        <p role="status" className="mt-5 rounded-xl bg-danger-soft p-4 text-sm">
          <strong>{plural(s.rejected ?? 0, 'application needs', 'applications need')} changes.</strong>{' '}
          <Link to="/owner/applications" className="link">
            Review the notes
          </Link>
        </p>
      )}

      <h2 className="mt-10 text-2xl">Latest reviews</h2>
      {data.recentReviews.length === 0 ? (
        <p className="mt-3 text-muted">No reviews of your listings yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-[16px] border border-line bg-surface">
          {data.recentReviews.map((r) => (
            <li key={r.review_id} className="px-4 py-3 text-[0.95rem]">
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="font-semibold">{r.nickname}</span>
                <Stars value={r.rating} size={13} />
                <Link to={`/menu-items/${r.menu_item_id}`} className="link">
                  {r.item_name}
                </Link>
                <span className="text-sm text-muted">
                  · {r.stall_name} · {formatDate(r.created_at)}
                </span>
              </div>
              {r.comment && <p className="mt-1 text-muted">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/* ---------------------------------------------------- stalls / applications */
function StallList({ mode }: { mode: 'stalls' | 'applications' }) {
  const { data, error, reload } = useApi<{ stalls: OwnerStall[] }>('/owner/stalls');
  const wanted: StallStatus[] = mode === 'stalls' ? ['approved', 'suspended'] : ['draft', 'pending', 'rejected'];
  const newButton = (
    <Link to="/owner/stalls/new" className="btn btn-primary">
      <Plus size={16} aria-hidden="true" /> New application
    </Link>
  );
  const title = mode === 'stalls' ? 'My stalls' : 'Applications';
  const description =
    mode === 'stalls' ? 'Approved stalls that appear on the site.' : 'Stalls you have started, submitted, or need to revise. Each one is reviewed before going live.';

  if (error)
    return (
      <Section title={title}>
        <ErrorState error={error} onRetry={reload} />
      </Section>
    );
  if (!data) return <Loading />;
  const list = data.stalls.filter((s) => wanted.includes(s.status));

  return (
    <Section title={title} description={description} action={newButton}>
      {list.length === 0 ? (
        <EmptyState title={mode === 'stalls' ? 'No approved stalls yet' : 'No open applications'}>
          {mode === 'stalls' ? 'Once an administrator approves an application, the stall appears here.' : 'Start an application to list a new stall.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((s) => (
            <li key={s.stall_id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl">{s.stall_name}</h2>
                  <p className="text-sm text-muted">
                    {s.market_name}
                    {s.location_note ? ` · ${s.location_note}` : ''}
                  </p>
                </div>
                <StallChip status={s.status} />
              </div>
              <p className="mt-2 text-sm text-muted">{STALL_STATUS[s.status].note}</p>
              {s.decision_reason && (s.status === 'rejected' || s.status === 'suspended') && (
                <p className="mt-2 rounded-lg bg-danger-soft p-3 text-sm">
                  <strong>Reviewer note:</strong> {s.decision_reason}
                </p>
              )}
              <p className="mt-2 text-sm text-muted">
                {s.status === 'pending' && s.submitted_at ? `Submitted ${formatDate(s.submitted_at)} · ` : ''}
                {plural(s.listing_count, 'listing')}
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <Link to={`/owner/stalls/${s.stall_id}`} className="btn btn-secondary btn-sm">
                  <PencilLine size={14} aria-hidden="true" /> {s.status === 'approved' ? 'Edit details' : 'Open'}
                  <span className="sr-only"> {s.stall_name}</span>
                </Link>
                {s.status === 'approved' && (
                  <>
                    <Link to={`/owner/menu?stall=${s.stall_id}`} className="btn btn-secondary btn-sm">
                      <ClipboardList size={14} aria-hidden="true" /> Menu
                    </Link>
                    <Link to={`/stalls/${s.stall_id}`} className="btn btn-quiet btn-sm">
                      View public page
                    </Link>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

type StallForm = {
  market_id: string;
  stall_name: string;
  location_note: string;
  description: string;
  public_phone: string;
  public_email: string;
  applicant_name: string;
  applicant_phone: string;
};
const EMPTY_STALL: StallForm = {
  market_id: '',
  stall_name: '',
  location_note: '',
  description: '',
  public_phone: '',
  public_email: '',
  applicant_name: '',
  applicant_phone: '',
};

function StallEditor() {
  const { stallId } = useParams();
  const isNew = !stallId || stallId === 'new';
  const navigate = useNavigate();
  const detail = useApi<{ stall: StallDetail; history: HistoryRow[] }>(isNew ? null : `/owner/stalls/${Number(stallId) || 0}`);
  const markets = useApi<{ markets: Market[] }>('/markets');
  const [form, setForm] = useState<StallForm>(EMPTY_STALL);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const a = useAction();
  const stall = detail.data?.stall;

  useEffect(() => {
    if (!stall) return;
    setForm({
      market_id: String(stall.market_id),
      stall_name: stall.stall_name ?? '',
      location_note: stall.location_note ?? '',
      description: stall.description ?? '',
      public_phone: stall.public_phone ?? '',
      public_email: stall.public_email ?? '',
      applicant_name: stall.applicant_name ?? '',
      applicant_phone: stall.applicant_phone ?? '',
    });
  }, [stall]);

  if (!isNew && detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} />;
  if (!isNew && !stall) return <Loading />;

  const status: StallStatus = stall?.status ?? 'draft';
  const fullEdit = isNew || status === 'draft' || status === 'rejected';
  const limitedEdit = status === 'approved';
  const readOnly = !fullEdit && !limitedEdit;
  const set = (k: keyof StallForm) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const body = limitedEdit
    ? { location_note: form.location_note, description: form.description, public_phone: form.public_phone, public_email: form.public_email }
    : { ...form, market_id: form.market_id ? Number(form.market_id) : undefined };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (isNew) {
      void a.run(() => api<{ stall_id: number }>('/owner/stalls', { method: 'POST', body }), 'Saved as a draft. Submit it when you are ready.', (r) =>
        navigate(`/owner/stalls/${r.stall_id}`, { replace: true }),
      );
    } else {
      void a.run(() => api(`/owner/stalls/${stall!.stall_id}`, { method: 'PUT', body }), 'Changes saved.', detail.reload);
    }
  };

  const submitForReview = () =>
    a.run(
      async () => {
        await api(`/owner/stalls/${stall!.stall_id}`, { method: 'PUT', body });
        await api(`/owner/stalls/${stall!.stall_id}/submit`, { method: 'POST' });
      },
      'Submitted for review. We will let you know the decision here.',
      detail.reload,
    );

  const withdraw = () => a.run(() => api(`/owner/stalls/${stall!.stall_id}/withdraw`, { method: 'POST' }), 'Withdrawn. You can edit and resubmit it.', detail.reload);

  const remove = () =>
    a.run(
      () => api(`/owner/stalls/${stall!.stall_id}`, { method: 'DELETE' }),
      'Application deleted.',
      () => navigate('/owner/applications', { replace: true }),
    );

  const input = (k: keyof StallForm, label: string, opts: { hint?: string; type?: string; disabled?: boolean; required?: boolean; autoComplete?: string } = {}) => (
    <Field id={`stall-${k}`} label={label} error={fieldError(a.fields, k)} hint={opts.hint}>
      <input
        id={`stall-${k}`}
        className="input"
        type={opts.type ?? 'text'}
        value={form[k]}
        onChange={set(k)}
        disabled={readOnly || opts.disabled || a.busy}
        required={opts.required}
        autoComplete={opts.autoComplete ?? 'off'}
        aria-invalid={!!fieldError(a.fields, k)}
        aria-describedby={fieldError(a.fields, k) ? `stall-${k}-error` : opts.hint ? `stall-${k}-hint` : undefined}
      />
    </Field>
  );

  return (
    <Section
      title={isNew ? 'New stall application' : stall!.stall_name}
      description={isNew ? 'Saved as a draft first. Nothing is public until an administrator approves it.' : STALL_STATUS[status].note}
      action={!isNew && <StallChip status={status} />}
    >
      {stall?.decision_reason && (status === 'rejected' || status === 'suspended') && (
        <p className="mb-5 rounded-xl bg-danger-soft p-4 text-sm">
          <strong>Reviewer note:</strong> {stall.decision_reason}
        </p>
      )}
      <form onSubmit={save} className="card grid gap-5 p-5 md:p-6" noValidate>
        <fieldset className="grid gap-5 md:grid-cols-2" disabled={readOnly}>
          <legend className="mb-1 text-lg font-bold md:col-span-2">Public listing</legend>
          <Field id="stall-market_id" label="Market" error={fieldError(a.fields, 'market_id')} hint={limitedEdit ? 'Ask an administrator to change the market.' : undefined}>
            <select
              id="stall-market_id"
              className="input"
              value={form.market_id}
              onChange={set('market_id')}
              disabled={!fullEdit || a.busy}
              aria-invalid={!!fieldError(a.fields, 'market_id')}
            >
              <option value="">Choose a market</option>
              {(markets.data?.markets ?? []).map((m) => (
                <option key={m.market_id} value={m.market_id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          {input('stall_name', 'Stall name', { disabled: !fullEdit, required: true, hint: limitedEdit ? 'Ask an administrator to rename an approved stall.' : undefined })}
          {input('location_note', 'Where to find it (optional)', { hint: 'For example “Near the main arch, left side”.' })}
          <div className="md:col-span-2">
            <Field id="stall-description" label="About the stall" error={fieldError(a.fields, 'description')} hint="What you sell and what makes it worth the queue. 10–500 characters.">
              <textarea
                id="stall-description"
                className="input min-h-28"
                maxLength={500}
                value={form.description}
                onChange={set('description')}
                disabled={readOnly || a.busy}
                aria-invalid={!!fieldError(a.fields, 'description')}
                aria-describedby={fieldError(a.fields, 'description') ? 'stall-description-error' : 'stall-description-hint'}
              />
            </Field>
          </div>
          {input('public_phone', 'Public phone (optional)', { type: 'tel', hint: 'Shown on the stall page.' })}
          {input('public_email', 'Public email (optional)', { type: 'email', hint: 'Shown on the stall page.' })}
        </fieldset>

        {!limitedEdit && (
          <fieldset className="grid gap-5 border-t border-line pt-5 md:grid-cols-2" disabled={readOnly}>
            <legend className="mb-1 pt-5 text-lg font-bold md:col-span-2">Contact for the reviewer (private)</legend>
            {input('applicant_name', 'Contact person', { required: true, autoComplete: 'name' })}
            {input('applicant_phone', 'Contact phone', { type: 'tel', required: true, autoComplete: 'tel' })}
          </fieldset>
        )}

        <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>

        <div className="flex flex-wrap gap-3">
          {!readOnly && (
            <button className="btn btn-secondary" type="submit" disabled={a.busy}>
              {a.busy ? 'Saving…' : isNew ? 'Save draft' : 'Save changes'}
            </button>
          )}
          {!isNew && fullEdit && (
            <button type="button" className="btn btn-primary" disabled={a.busy} onClick={() => void submitForReview()}>
              <Send size={16} aria-hidden="true" /> {status === 'rejected' ? 'Resubmit for review' : 'Submit for review'}
            </button>
          )}
          {status === 'pending' && (
            <button type="button" className="btn btn-secondary" disabled={a.busy} onClick={() => void withdraw()}>
              <Undo2 size={16} aria-hidden="true" /> Withdraw to edit
            </button>
          )}
          {!isNew && fullEdit && (
            <button type="button" className="btn btn-danger ml-auto" disabled={a.busy} onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} aria-hidden="true" /> Delete
            </button>
          )}
        </div>
      </form>

      {detail.data && detail.data.history.length > 0 && (
        <section className="mt-8" aria-labelledby="history-title">
          <h2 id="history-title" className="text-2xl">
            History
          </h2>
          <ol className="mt-3 space-y-3 border-l-2 border-line pl-5">
            {detail.data.history.map((h) => (
              <li key={h.history_id} className="relative">
                <span className="absolute top-1.5 -left-[27px] h-3 w-3 rounded-full border-2 border-surface bg-accent" aria-hidden="true" />
                <p className="text-[0.95rem]">
                  <StallChip status={h.to_status} />{' '}
                  <span className="text-muted">
                    {h.from_status ? `from ${STALL_STATUS[h.from_status].label.toLowerCase()} ` : ''}by {h.actor_role === 'admin' ? 'an administrator' : h.actor} ·{' '}
                    {formatDate(h.created_at)}
                  </span>
                </p>
                {h.reason && <p className="mt-1 text-sm">{h.reason}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete this application?" confirmLabel="Delete application" onConfirm={() => void remove()} busy={a.busy}>
        The application and its history are removed. This cannot be undone.
      </ConfirmDialog>
    </Section>
  );
}

/* ------------------------------------------------------------------- menu */
function ItemStatusChips({ item }: { item: OwnerItem }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <span className={`chip ${ITEM_STATUS[item.status].chip}`}>{ITEM_STATUS[item.status].label}</span>
      {item.status !== 'archived' && !item.is_available && <span className="chip chip-warning">Sold out</span>}
    </span>
  );
}

function itemBody(item: OwnerItem, patch: Partial<{ is_available: boolean }> = {}) {
  return {
    display_name: item.display_name,
    description: item.description,
    price_ntd: item.price_ntd,
    is_available: patch.is_available ?? !!item.is_available,
    illustration_key: item.illustration_key,
  };
}

function MenuManager() {
  const { stalls, approved, selected, select } = useApprovedStalls();
  const items = useApi<{ stall: { stall_id: number; stall_name: string; status: StallStatus }; items: OwnerItem[] }>(
    selected ? `/owner/stalls/${selected.stall_id}/menu-items` : null,
  );
  const a = useAction();
  const [showArchived, setShowArchived] = useState(false);

  if (stalls.error) return <ErrorState error={stalls.error} onRetry={stalls.reload} />;
  if (!stalls.data) return <Loading />;
  if (!selected)
    return (
      <Section title="Menu">
        <NoApprovedStall />
      </Section>
    );

  const suspended = selected.status === 'suspended';
  const act = (item: OwnerItem, action: 'publish' | 'unpublish' | 'archive' | 'restore', done: string) =>
    a.run(() => api(`/owner/menu-items/${item.menu_item_id}/${action}`, { method: 'POST' }), done, items.reload);
  const toggleSoldOut = (item: OwnerItem) =>
    a.run(
      () => api(`/owner/menu-items/${item.menu_item_id}`, { method: 'PUT', body: itemBody(item, { is_available: !item.is_available }) }),
      item.is_available ? `${item.item_name} is marked sold out.` : `${item.item_name} is back in stock.`,
      items.reload,
    );

  const all = items.data?.items ?? [];
  const visible = all.filter((i) => showArchived || i.status !== 'archived');
  const archivedCount = all.filter((i) => i.status === 'archived').length;

  return (
    <Section
      title="Menu"
      description="Drafts are private. Publish a listing to show it on your stall page. Sold-out listings stay visible but can’t be added to snack plans."
      action={
        !suspended && (
          <Link to={`/owner/menu/new?stall=${selected.stall_id}`} className="btn btn-primary">
            <Plus size={16} aria-hidden="true" /> Add menu item
          </Link>
        )
      }
    >
      <StallPicker approved={approved} selected={selected} onSelect={select} />
      {suspended && (
        <p className="mb-5 rounded-xl bg-danger-soft p-4 text-sm">This stall is suspended, so its menu is hidden and changes are paused.</p>
      )}
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {items.error ? (
        <ErrorState error={items.error} onRetry={items.reload} />
      ) : !items.data ? (
        <Skeleton className="h-48" />
      ) : all.length === 0 ? (
        <EmptyState
          title="No menu items yet"
          action={
            !suspended && (
              <Link to={`/owner/menu/new?stall=${selected.stall_id}`} className="btn btn-primary">
                Add your first item
              </Link>
            )
          }
        />
      ) : (
        <>
          {CATEGORIES.map((cat) => {
            const group = visible.filter((i) => i.category === cat);
            if (group.length === 0) return null;
            return (
              <section key={cat} className="mb-8" aria-labelledby={`cat-${cat.replace(' ', '-')}`}>
                <h2 id={`cat-${cat.replace(' ', '-')}`} className="mb-3 text-xl">
                  {categoryLabel(cat)} <span className="text-muted tabular">({group.length})</span>
                </h2>
                <ul className="space-y-3">
                  {group.map((item) => (
                    <li key={item.menu_item_id} className={`card flex flex-col gap-4 p-4 sm:flex-row ${item.status === 'archived' ? 'opacity-75' : ''}`}>
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                        {item.cover_key ? (
                          <img src={mediaUrl(item.cover_key, 'thumb')} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <PhotoComingSoon compact label="No photo yet" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-lg leading-snug font-bold">{item.item_name}</h3>
                            {item.display_name && item.display_name !== item.dish_name && <p className="text-sm text-muted">Catalog dish: {item.dish_name}</p>}
                          </div>
                          <span className="tabular text-lg font-bold">{formatNT(item.price_ntd)}</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                          <ItemStatusChips item={item} />
                          <span>{plural(item.image_count, 'photo')}</span>
                          <span>{item.review_count ? `${formatRating(item.avg_rating)} ★ · ${plural(item.review_count, 'review')}` : 'No reviews yet'}</span>
                        </div>
                        {!suspended && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {item.status !== 'archived' && (
                              <Link to={`/owner/menu/${item.menu_item_id}`} className="btn btn-secondary btn-sm">
                                <PencilLine size={14} aria-hidden="true" /> Edit<span className="sr-only"> {item.item_name}</span>
                              </Link>
                            )}
                            {item.status !== 'archived' && (
                              <Link to={`/owner/photos/${item.menu_item_id}`} className="btn btn-secondary btn-sm">
                                <Camera size={14} aria-hidden="true" /> Photos<span className="sr-only"> of {item.item_name}</span>
                              </Link>
                            )}
                            {item.status === 'draft' && (
                              <button className="btn btn-primary btn-sm" disabled={a.busy} onClick={() => void act(item, 'publish', `${item.item_name} is published.`)}>
                                Publish
                              </button>
                            )}
                            {item.status === 'published' && (
                              <>
                                <button className="btn btn-secondary btn-sm" disabled={a.busy} onClick={() => void toggleSoldOut(item)}>
                                  {item.is_available ? 'Mark sold out' : 'Back in stock'}
                                </button>
                                <button className="btn btn-quiet btn-sm" disabled={a.busy} onClick={() => void act(item, 'unpublish', `${item.item_name} is back in drafts.`)}>
                                  Unpublish
                                </button>
                              </>
                            )}
                            {item.status !== 'archived' ? (
                              <button className="btn btn-quiet btn-sm" disabled={a.busy} onClick={() => void act(item, 'archive', `${item.item_name} is archived.`)}>
                                Archive
                              </button>
                            ) : (
                              <button className="btn btn-secondary btn-sm" disabled={a.busy} onClick={() => void act(item, 'restore', `${item.item_name} is restored as a draft.`)}>
                                <RefreshCw size={14} aria-hidden="true" /> Restore
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {archivedCount > 0 && (
            <button className="btn btn-quiet btn-sm" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
            </button>
          )}
        </>
      )}
    </Section>
  );
}

interface CatalogDish {
  dish_id: number;
  dish_name: string;
  category: Category;
  aliases?: string | null;
  stall_count?: number;
}

/** "Bubble-Milk  Tea" -> "bubblemilktea"; also folds full-width characters. */
const normalizeName = (s: string) => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
const aliasList = (d: CatalogDish) => (d.aliases ?? '').split(',').map((a) => a.trim()).filter(Boolean);

/** Catalog dishes whose name or alias contains the search text. */
function searchDishes(dishes: CatalogDish[], query: string) {
  const q = normalizeName(query);
  if (!q) return dishes.map((d) => ({ dish: d, via: null as string | null }));
  const out: { dish: CatalogDish; via: string | null }[] = [];
  for (const d of dishes) {
    if (normalizeName(d.dish_name).includes(q)) out.push({ dish: d, via: null });
    else {
      const alias = aliasList(d).find((a) => normalizeName(a).includes(q));
      if (alias) out.push({ dish: d, via: alias });
    }
  }
  return out;
}

/**
 * Existing dishes that look like the new name: same normalized text, one
 * containing the other, or a shared word of 4+ letters. Only a suggestion:
 * "Pork noodles" and "Beef noodles" both show, and the owner decides.
 */
function similarDishes(dishes: CatalogDish[], name: string) {
  const q = normalizeName(name);
  if (q.length < 3) return [];
  const words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4);
  return dishes.filter((d) => {
    const names = [d.dish_name, ...aliasList(d)];
    return names.some((n) => {
      const nn = normalizeName(n);
      if (nn === q || nn.includes(q) || q.includes(nn)) return true;
      const theirs = n.toLowerCase().split(/[^\p{L}\p{N}]+/u);
      return words.some((w) => theirs.includes(w));
    });
  });
}

function ItemEditor() {
  const { itemId } = useParams();
  const isNew = !itemId || itemId === 'new';
  const [sp] = useSearchParams();
  const stallId = Number(sp.get('stall')) || 0;
  const navigate = useNavigate();
  const existing = useApi<{ item: OwnerItem; images: OwnerImage[]; maxImages: number }>(isNew ? null : `/owner/menu-items/${Number(itemId) || 0}`);
  const dishes = useApi<{ dishes: CatalogDish[] }>(isNew ? '/owner/dishes' : null);
  const a = useAction();
  const [dishMode, setDishMode] = useState<'catalog' | 'new'>('catalog');
  const [dishQuery, setDishQuery] = useState('');
  const [form, setForm] = useState({
    dish_id: '',
    new_name: '',
    new_category: 'snack' as Category,
    new_description: '',
    display_name: '',
    description: '',
    price_ntd: '',
    is_available: true,
  });
  const item = existing.data?.item;

  useEffect(() => {
    if (!item) return;
    setForm((f) => ({
      ...f,
      display_name: item.display_name ?? '',
      description: item.description ?? '',
      price_ntd: String(item.price_ntd),
      is_available: !!item.is_available,
    }));
  }, [item]);

  if (!isNew && existing.error) return <ErrorState error={existing.error} onRetry={existing.reload} />;
  if (!isNew && !item) return <Loading />;
  if (isNew && !stallId) return <Navigate to="/owner/menu" replace />;

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });
  const price = Number(form.price_ntd);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const shared = {
      display_name: form.display_name,
      description: form.description,
      price_ntd: form.price_ntd === '' ? undefined : price,
      is_available: form.is_available,
    };
    if (isNew) {
      const body =
        dishMode === 'catalog'
          ? { ...shared, dish_id: form.dish_id ? Number(form.dish_id) : undefined }
          : { ...shared, new_dish: { dish_name: form.new_name, category: form.new_category, description: form.new_description } };
      void a.run(
        () => api<{ menu_item_id: number }>(`/owner/stalls/${stallId}/menu-items`, { method: 'POST', body }),
        'Saved as a draft. Add photos, then publish it.',
        (r) => navigate(`/owner/menu/${r.menu_item_id}`, { replace: true }),
      );
    } else {
      void a.run(
        () => api(`/owner/menu-items/${item!.menu_item_id}`, { method: 'PUT', body: { ...shared, illustration_key: item!.illustration_key } }),
        'Changes saved.',
        existing.reload,
      );
    }
  };

  const transition = (action: 'publish' | 'unpublish', done: string) =>
    a.run(() => api(`/owner/menu-items/${item!.menu_item_id}/${action}`, { method: 'POST' }), done, existing.reload);

  const backTo = `/owner/menu?stall=${isNew ? stallId : item!.stall_id}`;
  const err = (k: string) => fieldError(a.fields, k);

  return (
    <Section
      title={isNew ? 'Add a menu item' : item!.item_name}
      description={isNew ? 'New items start as drafts, so you can add photos before anyone sees them.' : `${item!.stall_name ?? ''} · ${categoryLabel(item!.category)}`}
      action={
        <Link to={backTo} className="btn btn-quiet btn-sm">
          Back to menu
        </Link>
      }
    >
      {!isNew && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <ItemStatusChips item={item!} />
          <Link to={`/owner/photos/${item!.menu_item_id}`} className="btn btn-secondary btn-sm">
            <Camera size={14} aria-hidden="true" /> Photos ({existing.data!.images.length}/{existing.data!.maxImages})
          </Link>
          {item!.status === 'draft' && (
            <button className="btn btn-primary btn-sm" disabled={a.busy} onClick={() => void transition('publish', 'Published. It now shows on your stall page.')}>
              Publish
            </button>
          )}
          {item!.status === 'published' && (
            <>
              <Link to={`/menu-items/${item!.menu_item_id}`} className="btn btn-quiet btn-sm">
                View public page
              </Link>
              <button className="btn btn-quiet btn-sm" disabled={a.busy} onClick={() => void transition('unpublish', 'Moved back to drafts.')}>
                Unpublish
              </button>
            </>
          )}
        </div>
      )}

      <form onSubmit={save} className="card grid gap-5 p-5 md:p-6" noValidate>
        {isNew ? (
          <fieldset className="grid gap-4">
            <legend className="field-label">Dish</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Where the dish comes from">
              {(
                [
                  ['catalog', 'Pick from the catalog'],
                  ['new', 'Add a new dish'],
                ] as const
              ).map(([v, label]) => (
                <label key={v} className={`chip min-h-10 cursor-pointer border px-4 ${dishMode === v ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface'}`}>
                  <input type="radio" className="sr-only" name="dish-mode" checked={dishMode === v} onChange={() => setDishMode(v)} />
                  {label}
                </label>
              ))}
            </div>
            {dishMode === 'catalog' ? (
              <div>
                <label htmlFor="item-dish-search" className="field-label">
                  Find the dish you sell
                </label>
                <input
                  id="item-dish-search"
                  type="search"
                  className="input"
                  placeholder="e.g. braised pork, boba, 滷肉飯"
                  value={dishQuery}
                  onChange={(e) => setDishQuery(e.target.value)}
                  aria-describedby="item-dish-hint"
                />
                <p id="item-dish-hint" className="mt-1.5 text-sm text-muted">
                  Choosing the existing dish puts your price next to other stalls on Compare Prices. Your own listing name can still differ.
                </p>
                {(() => {
                  const results = searchDishes(dishes.data?.dishes ?? [], dishQuery);
                  return (
                    <>
                      <div
                        role="radiogroup"
                        aria-label="Catalog dishes"
                        aria-invalid={!!err('dish_id')}
                        className="mt-3 max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-surface"
                      >
                        {!dishes.data ? (
                          <p className="p-3 text-sm text-muted">Loading the catalog…</p>
                        ) : results.length === 0 ? (
                          <p className="p-3 text-sm text-muted">No dish in the catalog matches “{dishQuery}”.</p>
                        ) : (
                          results.map(({ dish: d, via }) => (
                            <label
                              key={d.dish_id}
                              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-raised ${
                                form.dish_id === String(d.dish_id) ? 'bg-raised shadow-[inset_3px_0_0_var(--tnb-accent)]' : ''
                              }`}
                            >
                              <span className="flex items-center gap-3">
                                <input
                                  type="radio"
                                  name="item-dish"
                                  value={d.dish_id}
                                  checked={form.dish_id === String(d.dish_id)}
                                  onChange={() => setForm((f) => ({ ...f, dish_id: String(d.dish_id) }))}
                                  className="accent-[var(--tnb-accent)]"
                                />
                                <span>
                                  <span className="font-semibold">{d.dish_name}</span>
                                  <span className="block text-xs text-muted">
                                    {categoryLabel(d.category)}
                                    {via ? ` · also called “${via}”` : ''}
                                  </span>
                                </span>
                              </span>
                              <span className="shrink-0 text-xs text-muted">{plural(d.stall_count ?? 0, 'stall')}</span>
                            </label>
                          ))
                        )}
                      </div>
                      {err('dish_id') && <p className="field-error mt-1.5">{err('dish_id')}</p>}
                      <p className="mt-3 text-sm text-muted">
                        Not in the list?{' '}
                        <button
                          type="button"
                          className="link"
                          onClick={() => {
                            setDishMode('new');
                            if (dishQuery && !form.new_name) setForm((f) => ({ ...f, new_name: dishQuery }));
                          }}
                        >
                          Add a new dish to the catalog
                        </button>
                      </p>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="item-new-name" label="Dish name" error={err('new_dish.dish_name') ?? err('dish_name')}>
                  <input id="item-new-name" className="input" value={form.new_name} onChange={set('new_name')} />
                </Field>
                {(() => {
                  const similar = similarDishes(dishes.data?.dishes ?? [], form.new_name);
                  if (!similar.length) return null;
                  return (
                    <div className="anim-fade rounded-xl border border-line bg-warning-soft p-4 text-sm md:col-span-2" role="status">
                      <p className="font-semibold">Already in the catalog? Using the existing dish keeps Compare Prices accurate.</p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {similar.slice(0, 6).map((d) => (
                          <li key={d.dish_id}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setForm((f) => ({ ...f, dish_id: String(d.dish_id) }));
                                setDishQuery(d.dish_name);
                                setDishMode('catalog');
                              }}
                            >
                              Use “{d.dish_name}”
                            </button>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-muted">If yours is a different food (for example beef noodles rather than pork noodles), keep adding it as new.</p>
                    </div>
                  );
                })()}
                <Field id="item-new-category" label="Category" error={err('new_dish.category') ?? err('category')}>
                  <select id="item-new-category" className="input" value={form.new_category} onChange={set('new_category')}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {categoryLabel(c)}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="md:col-span-2">
                  <Field id="item-new-description" label="About the dish (optional)" hint="A general description, shared by every stall that sells it.">
                    <textarea id="item-new-description" className="input min-h-20" maxLength={1000} value={form.new_description} onChange={set('new_description')} />
                  </Field>
                </div>
              </div>
            )}
          </fieldset>
        ) : (
          <p className="text-sm text-muted">
            Catalog dish: <strong className="text-fg">{item!.dish_name}</strong>. The dish can’t change after creation, so existing reviews stay accurate.
          </p>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <Field id="item-display" label="Name on your menu (optional)" error={err('display_name')} hint="Leave blank to use the dish name.">
            <input id="item-display" className="input" maxLength={80} value={form.display_name} onChange={set('display_name')} aria-invalid={!!err('display_name')} />
          </Field>
          <Field id="item-price" label="Price (NT$)" error={err('price_ntd')} hint="Whole New Taiwan dollars.">
            <input
              id="item-price"
              className="input tabular"
              inputMode="numeric"
              value={form.price_ntd}
              onChange={(e) => setForm({ ...form, price_ntd: e.target.value.replace(/[^\d]/g, '') })}
              aria-invalid={!!err('price_ntd')}
              aria-describedby={err('price_ntd') ? 'item-price-error' : 'item-price-hint'}
            />
          </Field>
          <div className="md:col-span-2">
            <Field id="item-description" label="Your description (optional)" error={err('description')} hint="Portion, toppings, spice level — anything specific to your stall.">
              <textarea id="item-description" className="input min-h-24" maxLength={1000} value={form.description} onChange={set('description')} />
            </Field>
          </div>
        </div>
        <label className="flex items-center gap-3 text-[0.95rem]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--tnb-accent)]"
            checked={form.is_available}
            onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
          />
          In stock (uncheck to show it as sold out)
        </label>

        <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary" type="submit" disabled={a.busy}>
            {a.busy ? 'Saving…' : isNew ? 'Save draft' : 'Save changes'}
          </button>
          <Link to={backTo} className="btn btn-quiet">
            Cancel
          </Link>
        </div>
      </form>
    </Section>
  );
}

/* ----------------------------------------------------------------- photos */
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function checkFile(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type)) return 'Use a JPEG, PNG, or WebP photo.';
  if (file.size > MAX_PHOTO_BYTES) return 'That photo is larger than 5 MB. Choose a smaller one.';
  return null;
}

function PhotosHome() {
  const { stalls, approved, selected, select } = useApprovedStalls();
  const items = useApi<{ items: OwnerItem[] }>(selected ? `/owner/stalls/${selected.stall_id}/menu-items` : null);
  if (stalls.error) return <ErrorState error={stalls.error} onRetry={stalls.reload} />;
  if (!stalls.data) return <Loading />;
  if (!selected)
    return (
      <Section title="Photos">
        <NoApprovedStall />
      </Section>
    );
  const list = (items.data?.items ?? []).filter((i) => i.status !== 'archived');
  return (
    <Section title="Photos" description="Real photos of your food help people choose. The first photo of each listing is its cover. Up to 8 per listing.">
      <StallPicker approved={approved} selected={selected} onSelect={select} />
      {items.error ? (
        <ErrorState error={items.error} onRetry={items.reload} />
      ) : !items.data ? (
        <Skeleton className="h-48" />
      ) : list.length === 0 ? (
        <EmptyState title="No listings to photograph yet">Add a menu item first.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((i) => (
            <li key={i.menu_item_id}>
              <Link to={`/owner/photos/${i.menu_item_id}`} className="card card-interactive block overflow-hidden">
                <div className="aspect-[4/3] bg-raised">
                  {i.cover_key ? (
                    <img src={mediaUrl(i.cover_key, 'thumb')} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <PhotoComingSoon label="No photo yet" />
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 p-4">
                  <span className="font-bold">{i.item_name}</span>
                  <span className={`chip ${i.image_count ? '' : 'chip-warning'}`}>{i.image_count}/8</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function PhotoManager() {
  const { itemId } = useParams();
  const id = Number(itemId) || 0;
  const { data, error, reload } = useApi<{ item: OwnerItem; images: OwnerImage[]; maxImages: number }>(`/owner/menu-items/${id}`);
  const a = useAction();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [alt, setAlt] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [altDrafts, setAltDrafts] = useState<Record<number, string>>({});
  const [toDelete, setToDelete] = useState<OwnerImage | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<number | null>(null);
  // Upload state: progress 0..1 while sending, an error to retry from, and drag highlight.
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const uploadAbort = useRef<AbortController | null>(null);
  useEffect(() => () => uploadAbort.current?.abort(), []);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const { item, images, maxImages } = data;
  const full = images.length >= maxImages;
  const locked = item.status === 'archived' || item.stall_status === 'suspended';

  const uploading = progress !== null;

  const pick = (f: File | null) => {
    if (!f || uploading) return;
    const problem = checkFile(f);
    setFileError(problem);
    setUploadError(null);
    setNotice(null);
    setFile(problem ? null : f);
  };
  const choose = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    e.target.value = '';
    pick(f);
  };

  const upload = async (e?: FormEvent) => {
    e?.preventDefault();
    if (uploading) return;
    if (!file) {
      setFileError('Choose a photo first.');
      return;
    }
    const fd = new FormData();
    fd.append('alt_text', alt);
    fd.append('photo', file);
    const controller = new AbortController();
    uploadAbort.current = controller;
    setUploadError(null);
    setNotice(null);
    a.setStatus(null);
    setProgress(0);
    try {
      await uploadWithProgress(`/owner/menu-items/${id}/images`, fd, { onProgress: setProgress, signal: controller.signal });
      setFile(null);
      setAlt('');
      a.setStatus({ kind: 'success', text: 'Photo added.' });
      reload();
    } catch (err) {
      // The chosen photo and description stay, so the owner can try again.
      if ((err as Error).name === 'AbortError') setNotice('Upload cancelled. Your photo is still selected.');
      else setUploadError((err as ApiError).message);
    } finally {
      uploadAbort.current = null;
      setProgress(null);
    }
  };

  const move = (index: number, delta: -1 | 1) => {
    const order = images.map((i) => i.image_id);
    const j = index + delta;
    if (j < 0 || j >= order.length) return;
    [order[index], order[j]] = [order[j], order[index]];
    void a.run(
      () => api(`/owner/menu-items/${id}/images/order`, { method: 'PUT', body: { image_ids: order } }),
      j === 0 ? 'New cover photo set.' : 'Order saved.',
      reload,
    );
  };

  const saveAlt = (img: OwnerImage) =>
    a.run(() => api(`/owner/images/${img.image_id}`, { method: 'PATCH', body: { alt_text: altDrafts[img.image_id] ?? img.alt_text ?? '' } }), 'Description saved.', reload);

  const startReplace = (imageId: number) => {
    replaceTarget.current = imageId;
    replaceInput.current?.click();
  };
  const doReplace = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    const target = replaceTarget.current;
    if (!f || !target) return;
    const problem = checkFile(f);
    if (problem) {
      a.setStatus({ kind: 'error', text: problem });
      return;
    }
    const fd = new FormData();
    fd.append('photo', f);
    void a.run(() => api(`/owner/images/${target}/replace`, { method: 'POST', body: fd }), 'Photo replaced.', reload);
  };

  const remove = () => {
    if (!toDelete) return;
    const target = toDelete;
    void a.run(() => api(`/owner/images/${target.image_id}`, { method: 'DELETE' }), 'Photo deleted.', () => {
      setToDelete(null);
      reload();
    });
  };

  return (
    <Section
      title={`Photos · ${item.item_name}`}
      description={`${images.length} of ${maxImages} photos. JPEG, PNG, or WebP up to 5 MB, at least 200 px on each side. We re-save every photo, which removes location data.`}
      action={
        <Link to={`/owner/menu/${item.menu_item_id}`} className="btn btn-quiet btn-sm">
          Back to item
        </Link>
      }
    >
      {locked && (
        <p className="mb-5 rounded-xl bg-warning-soft p-4 text-sm">
          {item.status === 'archived' ? 'Restore this listing before changing its photos.' : 'This stall is suspended, so photo changes are paused.'}
        </p>
      )}
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>

      {!locked && !full && (
        <form onSubmit={(e) => void upload(e)} className="card mb-8 grid gap-5 p-5 md:grid-cols-[220px_1fr] md:p-6" noValidate>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0] ?? null);
            }}
            className={`flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-raised text-muted transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed ${
              dragging ? 'border-accent bg-accent-soft text-accent' : 'border-line'
            }`}
            aria-describedby="photo-rules"
          >
            {preview ? (
              <img src={preview} alt="Preview of the photo you chose" className="h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 px-3 text-center text-sm font-semibold">
                <ImagePlus size={28} aria-hidden="true" /> {dragging ? 'Drop the photo here' : 'Choose or drop a photo'}
              </span>
            )}
          </button>
          <input ref={fileInput} type="file" accept={PHOTO_TYPES.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choose} />
          <div className="flex flex-col gap-4">
            <p id="photo-rules" className="text-sm text-muted">
              {file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : 'No photo chosen yet.'}
            </p>
            {fileError && (
              <p role="alert" className="text-sm font-medium text-danger">
                {fileError}
              </p>
            )}
            <Field id="photo-alt" label="Describe the photo (optional)" hint="Helps people using screen readers, e.g. “Two skewers of grilled squid with sesame”.">
              <input id="photo-alt" className="input" maxLength={200} value={alt} disabled={uploading} onChange={(e) => setAlt(e.target.value)} />
            </Field>
            {uploading && (
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span id="upload-progress-label" className="font-semibold">
                    {progress < 1 ? 'Uploading photo' : 'Saving photo'}
                  </span>
                  <span className="tabular text-muted">{Math.round(progress * 100)}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-labelledby="upload-progress-label"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  className="h-2.5 overflow-hidden rounded-full bg-raised"
                >
                  <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
              </div>
            )}
            <p aria-live="polite" className="text-sm text-muted empty:hidden">
              {notice && !uploading ? notice : ''}
            </p>
            {uploadError && !uploading && (
              <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-medium">
                {uploadError} Your photo and description are kept, so you can try again.
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              {uploading ? (
                <button type="button" className="btn btn-secondary" onClick={() => uploadAbort.current?.abort()}>
                  Cancel upload
                </button>
              ) : (
                <button type="submit" className="btn btn-primary" disabled={a.busy || !file}>
                  {uploadError ? 'Try again' : 'Upload photo'}
                </button>
              )}
              {file && !uploading && (
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => {
                    setFile(null);
                    setUploadError(null);
                    setNotice(null);
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </form>
      )}
      {full && !locked && <p className="mb-6 rounded-xl bg-raised p-4 text-sm">This listing has the maximum of {maxImages} photos. Delete one to add another.</p>}

      <input ref={replaceInput} type="file" accept={PHOTO_TYPES.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={doReplace} />

      {images.length === 0 ? (
        <EmptyState title="No photos yet">Until you add one, customers see “Photo coming soon”.</EmptyState>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Photos in display order">
          {images.map((img, i) => (
            <li key={img.image_id} className="card overflow-hidden">
              <div className="relative aspect-[4/3] bg-raised">
                <img src={mediaUrl(img.storage_key, 'thumb')} alt={img.alt_text ?? ''} className="h-full w-full object-cover" loading="lazy" />
                <span className="chip absolute top-2 left-2 border border-line bg-surface/95">{i === 0 ? 'Cover' : `#${i + 1}`}</span>
              </div>
              <div className="grid gap-3 p-4">
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-semibold">Description</span>
                  <span className="flex gap-2">
                    <input
                      className="input min-h-10 py-1.5"
                      maxLength={200}
                      value={altDrafts[img.image_id] ?? img.alt_text ?? ''}
                      onChange={(e) => setAltDrafts({ ...altDrafts, [img.image_id]: e.target.value })}
                      disabled={locked}
                    />
                    <button type="button" className="btn btn-secondary btn-sm" disabled={a.busy || locked} onClick={() => void saveAlt(img)}>
                      Save
                    </button>
                  </span>
                </label>
                {!locked && (
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" className="icon-btn" aria-label={`Move photo ${i + 1} earlier`} disabled={a.busy || i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Move photo ${i + 1} later`}
                      disabled={a.busy || i === images.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button type="button" className="btn btn-quiet btn-sm" disabled={a.busy} onClick={() => startReplace(img.image_id)}>
                      <RefreshCw size={14} aria-hidden="true" /> Replace
                    </button>
                    <button type="button" className="btn btn-quiet btn-sm text-danger" disabled={a.busy} onClick={() => setToDelete(img)}>
                      <Trash2 size={14} aria-hidden="true" /> Delete
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      <ConfirmDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title="Delete this photo?" confirmLabel="Delete photo" onConfirm={remove} busy={a.busy}>
        The photo is removed from your listing and deleted from storage. This cannot be undone.
      </ConfirmDialog>
    </Section>
  );
}

/* ------------------------------------------------------------------ shell */
const OWNER_NAV = [
  ['', 'Overview'],
  ['stalls', 'My stalls'],
  ['applications', 'Applications'],
  ['menu', 'Menu'],
  ['photos', 'Photos'],
] as const;

export default function OwnerApp() {
  const { user, ready } = useAuth();
  if (!ready)
    return (
      <div className="container-page py-16">
        <Skeleton className="h-64" />
      </div>
    );
  if (!user) return <Navigate to="/signin?next=%2Fowner" replace />;
  if (user.role !== 'owner')
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-4xl" tabIndex={-1} data-page-heading>
          For Stall Owners
        </h1>
        <p className="mx-auto mt-3 max-w-md text-muted">
          The Stall Owner area is for Stall Owner accounts. To list a stall, create a Stall Owner account with a different email address.
        </p>
        <Link to="/" className="btn btn-secondary mt-6">
          Back to the home page
        </Link>
      </div>
    );

  return (
    <div className="container-page grid gap-8 py-8 lg:grid-cols-[210px_1fr]">
      <nav aria-label="Stall Owner area" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">Stall Owner</p>
        <ul className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
          {OWNER_NAV.map(([path, label]) => (
            <li key={path}>
              <NavLink
                end={path === ''}
                to={`/owner${path ? `/${path}` : ''}`}
                className={({ isActive }) =>
                  `flex min-h-10 items-center rounded-lg px-3 text-[0.95rem] font-semibold whitespace-nowrap ${
                    isActive ? 'bg-accent text-on-accent' : 'text-muted hover:bg-raised hover:text-fg'
                  }`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="stalls" element={<StallList mode="stalls" />} />
          <Route path="applications" element={<StallList mode="applications" />} />
          <Route path="stalls/new" element={<StallEditor key="new" />} />
          <Route path="stalls/:stallId" element={<StallEditor />} />
          <Route path="menu" element={<MenuManager />} />
          <Route path="menu/new" element={<ItemEditor key="new" />} />
          <Route path="menu/:itemId" element={<ItemEditor />} />
          <Route path="photos" element={<PhotosHome />} />
          <Route path="photos/:itemId" element={<PhotoManager />} />
          <Route path="*" element={<Navigate to="/owner" replace />} />
        </Routes>
      </div>
    </div>
  );
}
