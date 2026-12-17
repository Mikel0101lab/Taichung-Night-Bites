/**
 * Stall Owner area (/owner). Loaded as a separate chunk. (Internal role: 'owner'.)
 *
 * Every action is checked again by the server (requireOwner plus an
 * ownership check on each stall, listing, and photo). This UI only makes
 * those rules easy to follow; it is not the security boundary.
 *
 * Update 3: the area stays mounted between tabs (a pill slides to the
 * current one); headings show at once and placeholders keep the final
 * height; a menu loads together with the stall list; only the listing you
 * act on is busy; photos pop in, slide when reordered and shrink away.
 */
import { Fragment, useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type ReactNode } from 'react';
import { Navigate, Route, Routes, matchPath, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ArrowUp, Camera, Check, ClipboardList, ImagePlus, PencilLine, Plus, RefreshCw, Search, Send, Store, Trash2, Undo2 } from 'lucide-react';
import { Link } from '../../components/AppLink';
import { DishArt } from '../../components/DishArt';
import { DishThumb } from '../../components/DishThumb';
import { StallFrontHeader } from '../../components/StallFront';
import { StallBanner, StallSign } from '../../components/StallSign';
import { AnimatedHeight } from '../../components/controls/AnimatedHeight';
import { Dropdown } from '../../components/controls/Dropdown';
import { SegmentedControl } from '../../components/controls/SegmentedControl';
import { TabNav, type TabNavItem } from '../../components/controls/TabNav';
import { CardListSkeleton, CountUp, PanelSection as Section, TilesSkeleton, fieldError, rowIndex, useAction, useRowBusy, type Status } from '../../components/panel';
import { useToast } from '../../components/Toast';
import { ConfirmDialog, EmptyState, ErrorState, Field, Skeleton, Stars, StatusMessage } from '../../components/ui';
import { mediaUrl } from '../../content/assets';
import { ApiError, api, uploadWithProgress } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { DUR, EASE, EASE_IN, MOTION } from '../../lib/motion';
import { useApi } from '../../lib/useApi';
import { useDebounced } from '../../lib/useDebounced';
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
  dish_illustration_key: string | null;
  avg_rating: number | null;
  review_count: number;
  cover_key: string | null;
  /** The dish's reference photo: what customers see until the stall adds its own. */
  ref_photo: string | null;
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

interface PublicOffer {
  menu_item_id: number;
  stall_id: number;
  stall_name: string;
  market_name: string;
  price_ntd: number;
  avg_rating: number | null;
  review_count: number;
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

const LIVE: StallStatus[] = ['approved', 'suspended'];
const shortMarket = (name: string) => name.replace(/ Night Market$/, '');

function StallChip({ status }: { status: StallStatus }) {
  const s = STALL_STATUS[status];
  return (
    <span key={status} className={`chip anim-pop ${s.chip}`}>
      {s.label}
    </span>
  );
}

/** Approved stalls, with the selected one kept in ?stall=. */
function useApprovedStalls() {
  const stalls = useApi<{ stalls: OwnerStall[] }>('/owner/stalls');
  const [sp, setSp] = useSearchParams();
  const approved = (stalls.data?.stalls ?? []).filter((s) => LIVE.includes(s.status));
  const wanted = Number(sp.get('stall')) || 0;
  const selected = approved.find((s) => s.stall_id === wanted) ?? approved[0];
  // When the stall is already in the address, its listings load together with the stall list (no waiting in line).
  const stallId = stalls.data ? (selected?.stall_id ?? null) : wanted || null;
  const select = (id: number) => {
    const next = new URLSearchParams(sp);
    next.set('stall', String(id));
    setSp(next, { replace: true, preventScrollReset: true });
  };
  return { stalls, approved, selected, select, stallId };
}

function StallPicker({ approved, selected, onSelect }: { approved: OwnerStall[]; selected?: OwnerStall; onSelect: (id: number) => void }) {
  if (approved.length <= 1) return null;
  const value = String(selected?.stall_id ?? '');
  const options = approved.map((s) => ({ value: String(s.stall_id), label: s.stall_name, sub: shortMarket(s.market_name) }));
  if (approved.length <= 4)
    return <SegmentedControl className="mb-5" label="Stall" hideLabel={false} value={value} onChange={(v) => onSelect(Number(v))} options={options} />;
  return (
    <div className="mb-5 max-w-sm">
      <Dropdown id="owner-stall" label="Stall" size="compact" searchable value={value} onChange={(v) => onSelect(Number(v))} options={options} />
    </div>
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

/** A form-shaped placeholder for the editors. */
function FormSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="card grid gap-5 p-5 md:p-6">
      <div className="grid gap-5 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i}>
            <Skeleton className="mb-2 h-4 w-32" />
            <Skeleton className="h-11 rounded-[12px]" />
          </div>
        ))}
      </div>
      <Skeleton className="h-28 rounded-[12px]" />
      <Skeleton className="h-11 w-40 rounded-full" />
    </div>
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
  const title = `Welcome, ${user?.first_name ?? 'owner'}`;
  const description = 'Your stalls, listings, and what customers are saying.';
  if (error)
    return (
      <Section title={title} description={description}>
        <ErrorState error={error} onRetry={reload} />
      </Section>
    );
  if (!data)
    return (
      <Section title={title} description={description}>
        <TilesSkeleton count={6} className="grid grid-cols-2 gap-3 md:grid-cols-3" />
      </Section>
    );
  const s = data.stallsByStatus;
  const totalStalls = Object.values(s).reduce((a, b) => a + (b ?? 0), 0);
  const tiles: [string, number | string, string][] = [
    ['Approved stalls', s.approved ?? 0, '/owner/stalls'],
    ['Applications under review', s.pending ?? 0, '/owner/applications'],
    ['Published listings', data.listings?.published ?? 0, '/owner/menu'],
    ['Draft listings', data.listings?.drafts ?? 0, '/owner/menu'],
    ['Sold out now', data.listings?.sold_out ?? 0, '/owner/menu'],
    ['Average rating', data.reviews?.review_count ? `${formatRating(data.reviews.avg_rating)} ★` : '—', '/owner/menu'],
  ];

  return (
    <Section title={title} description={description}>
      {totalStalls === 0 ? (
        <div className="card anim-fade-up p-6">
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
        <ul className="stagger grid grid-cols-2 gap-3 md:grid-cols-3">
          {tiles.map(([label, n, to], i) => (
            <li key={label} style={rowIndex(i)}>
              <Link to={to} className="card card-interactive block h-full p-4">
                <span className="text-sm text-muted">{label}</span>
                <span className="tabular block text-3xl font-bold">{typeof n === 'number' ? <CountUp value={n} /> : n}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(s.rejected ?? 0) > 0 && (
        <p role="status" className="anim-fade-up mt-5 rounded-xl bg-danger-soft p-4 text-sm">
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
        <ul className="stagger mt-3 divide-y divide-line rounded-[16px] border border-line bg-surface">
          {data.recentReviews.map((r, i) => (
            <li key={r.review_id} className="px-4 py-3 text-[0.95rem]" style={rowIndex(i + 3)}>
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
  const wanted: StallStatus[] = mode === 'stalls' ? LIVE : ['draft', 'pending', 'rejected'];
  const newButton = (
    <Link to="/owner/stalls/new" className="btn btn-primary">
      <Plus size={16} aria-hidden="true" /> New application
    </Link>
  );
  const title = mode === 'stalls' ? 'My stalls' : 'Applications';
  const description =
    mode === 'stalls' ? 'Approved stalls that appear on the site.' : 'Stalls you have started, submitted, or need to revise. Each one is reviewed before going live.';
  const list = (data?.stalls ?? []).filter((s) => wanted.includes(s.status));

  return (
    <Section title={title} description={description} action={newButton}>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <div role="status" aria-label="Loading" className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-72 rounded-[20px]" />
          <Skeleton className="h-72 rounded-[20px]" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState title={mode === 'stalls' ? 'No approved stalls yet' : 'No open applications'}>
          {mode === 'stalls' ? 'Once an administrator approves an application, the stall appears here.' : 'Start an application to list a new stall.'}
        </EmptyState>
      ) : (
        <ul className="stagger grid gap-4 md:grid-cols-2">
          {list.map((s, i) => (
            <li key={s.stall_id} className="card flex flex-col overflow-hidden" style={rowIndex(i)}>
              <StallBanner stallId={s.stall_id} name={s.stall_name} className="h-32 border-b border-line" />
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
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
  // The preview's awning colours come from the name, so they settle once typing pauses.
  const previewName = useDebounced(form.stall_name, 400);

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

  if (!isNew && detail.error)
    return (
      <Section title="Stall">
        <ErrorState error={detail.error} onRetry={detail.reload} />
      </Section>
    );
  if (!isNew && !stall)
    return (
      <Section title="Stall">
        <FormSkeleton />
      </Section>
    );

  const status: StallStatus = stall?.status ?? 'draft';
  const fullEdit = isNew || status === 'draft' || status === 'rejected';
  const limitedEdit = status === 'approved';
  const readOnly = !fullEdit && !limitedEdit;
  const set = (k: keyof StallForm) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const body = limitedEdit
    ? { location_note: form.location_note, description: form.description, public_phone: form.public_phone, public_email: form.public_email }
    : { ...form, market_id: form.market_id ? Number(form.market_id) : undefined };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (isNew) {
      // The editor reopens on the new stall, so the confirmation travels as a toast.
      void a.run(
        () => api<{ stall_id: number }>('/owner/stalls', { method: 'POST', body }),
        'Saved as a draft. Submit it when you are ready.',
        (r) => navigate(`/owner/stalls/${r.stall_id}`, { replace: true }),
        'toast',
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
      'toast',
    );

  const input = (k: keyof StallForm, label: string, opts: { hint?: string; type?: string; disabled?: boolean; required?: boolean; autoComplete?: string } = {}) => (
    <Field id={`stall-${k}`} label={label} error={fieldError(a.fieldErrors, k)} hint={opts.hint}>
      <input
        id={`stall-${k}`}
        className="input"
        type={opts.type ?? 'text'}
        value={form[k]}
        onChange={set(k)}
        disabled={readOnly || opts.disabled || a.busy}
        required={opts.required}
        autoComplete={opts.autoComplete ?? 'off'}
        aria-invalid={!!fieldError(a.fieldErrors, k)}
        aria-describedby={fieldError(a.fieldErrors, k) ? `stall-${k}-error` : opts.hint ? `stall-${k}-hint` : undefined}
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
      <section className="stall-preview mb-6" aria-labelledby="stall-preview-title">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="stall-preview-title" className="text-lg">
            Preview your stall
          </h2>
          <p className="text-sm text-muted">
            The top of your public stall page. It updates as you type{isNew ? '; the awning colours are set when you save the draft' : ''}.
          </p>
        </div>
        <StallFrontHeader
          preview
          signName={previewName.trim() || 'Your stall'}
          stall={{
            stall_id: stall?.stall_id ?? 0,
            stall_name: form.stall_name.trim() || 'Your stall name',
            location_note: form.location_note.trim() || null,
            description: form.description.trim() || 'Tell visitors what you sell and what makes it worth the queue.',
            market_id: Number(form.market_id) || 0,
            market_name: markets.data?.markets.find((m) => String(m.market_id) === form.market_id)?.name ?? 'Pick a market',
          }}
        />
      </section>
      <form onSubmit={save} className="card grid grid-cols-1 gap-5 p-5 md:p-6" noValidate>
        <fieldset className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2" disabled={readOnly}>
          <legend className="mb-1 text-lg font-bold md:col-span-2">Public listing</legend>
          <div className="md:col-span-2">
            {markets.data ? (
              <SegmentedControl
                label="Market"
                hideLabel={false}
                value={form.market_id}
                disabled={!fullEdit || a.busy}
                onChange={(v) => setForm({ ...form, market_id: v })}
                options={markets.data.markets.map((m) => ({ value: String(m.market_id), label: shortMarket(m.name), ariaLabel: m.name }))}
              />
            ) : (
              <Skeleton className="h-12 w-80 max-w-full rounded-full" />
            )}
            {fieldError(a.fieldErrors, 'market_id') ? (
              <p className="field-error">{fieldError(a.fieldErrors, 'market_id')}</p>
            ) : (
              limitedEdit && <p className="mt-1 text-sm text-muted">Ask an administrator to change the market.</p>
            )}
          </div>
          {input('stall_name', 'Stall name', { disabled: !fullEdit, required: true, hint: limitedEdit ? 'Ask an administrator to rename an approved stall.' : undefined })}
          {input('location_note', 'Where to find it (optional)', { hint: 'For example “Near the main arch, left side”.' })}
          <div className="md:col-span-2">
            <Field id="stall-description" label="About the stall" error={fieldError(a.fieldErrors, 'description')} hint="What you sell and what makes it worth the queue. 10–500 characters.">
              <textarea
                id="stall-description"
                className="input min-h-28"
                maxLength={500}
                value={form.description}
                onChange={set('description')}
                disabled={readOnly || a.busy}
                aria-invalid={!!fieldError(a.fieldErrors, 'description')}
                aria-describedby={fieldError(a.fieldErrors, 'description') ? 'stall-description-error' : 'stall-description-hint'}
              />
            </Field>
          </div>
          {input('public_phone', 'Public phone (optional)', { type: 'tel', hint: 'Shown on the stall page.' })}
          {input('public_email', 'Public email (optional)', { type: 'email', hint: 'Shown on the stall page.' })}
        </fieldset>

        {!limitedEdit && (
          <fieldset className="grid min-w-0 grid-cols-1 gap-5 border-t border-line pt-5 md:grid-cols-2" disabled={readOnly}>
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
          <ol className="stagger mt-3 space-y-3 border-l-2 border-line pl-5">
            {detail.data.history.map((h, i) => (
              <li key={h.history_id} className="relative" style={rowIndex(i)}>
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
      <span key={item.status} className={`chip anim-pop ${ITEM_STATUS[item.status].chip}`}>
        {ITEM_STATUS[item.status].label}
      </span>
      {item.status !== 'archived' && !item.is_available && <span className="chip chip-warning anim-pop">Sold out</span>}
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

/** The listing's picture: its own cover, else the dish's reference photo (as customers see it), with the cartoon sticker. */
function ItemThumb({ item, className }: { item: OwnerItem; className: string }) {
  return (
    <DishThumb
      coverKey={item.cover_key}
      refPhoto={item.ref_photo}
      illustrationKey={item.illustration_key ?? item.dish_illustration_key}
      category={item.category}
      alt=""
      className={className}
    />
  );
}

function MenuManager() {
  const { stalls, approved, selected, select, stallId } = useApprovedStalls();
  const items = useApi<{ stall: { stall_id: number; stall_name: string; status: StallStatus }; items: OwnerItem[] }>(stallId ? `/owner/stalls/${stallId}/menu-items` : null);
  const busy = useRowBusy();
  const toast = useToast();
  const [problem, setProblem] = useState<Status>(null);
  const [showArchived, setShowArchived] = useState(false);
  const description = 'Drafts are private. Publish a listing to show it on your stall page. Sold-out listings stay visible but can’t be added to snack plans.';

  if (stalls.error)
    return (
      <Section title="Menu">
        <ErrorState error={stalls.error} onRetry={stalls.reload} />
      </Section>
    );
  if (stalls.data && !selected)
    return (
      <Section title="Menu">
        <NoApprovedStall />
      </Section>
    );

  const suspended = selected?.status === 'suspended';
  const run = (item: OwnerItem, fn: () => Promise<unknown>, done: string) =>
    busy.track(item.menu_item_id, async () => {
      try {
        await fn();
        setProblem(null);
        toast(done);
        items.reload();
      } catch (e) {
        setProblem({ kind: 'error', text: (e as ApiError).message });
      }
    });
  const act = (item: OwnerItem, action: 'publish' | 'unpublish' | 'archive' | 'restore', done: string) =>
    run(item, () => api(`/owner/menu-items/${item.menu_item_id}/${action}`, { method: 'POST' }), done);
  const toggleSoldOut = (item: OwnerItem) =>
    run(
      item,
      () => api(`/owner/menu-items/${item.menu_item_id}`, { method: 'PUT', body: itemBody(item, { is_available: !item.is_available }) }),
      item.is_available ? `${item.item_name} is marked sold out.` : `${item.item_name} is back in stock.`,
    );

  const all = items.data?.items ?? [];
  const visible = all.filter((i) => showArchived || i.status !== 'archived');
  const archivedCount = all.filter((i) => i.status === 'archived').length;
  const addLink = selected && !suspended && (
    <Link to={`/owner/menu/new?stall=${selected.stall_id}`} className="btn btn-primary">
      <Plus size={16} aria-hidden="true" /> Add menu item
    </Link>
  );

  return (
    <Section title="Menu" description={description} action={addLink}>
      {stalls.data ? <StallPicker approved={approved} selected={selected} onSelect={select} /> : null}
      {suspended && <p className="mb-5 rounded-xl bg-danger-soft p-4 text-sm">This stall is suspended, so its menu is hidden and changes are paused.</p>}
      <StatusMessage kind={problem?.kind ?? null}>{problem?.text}</StatusMessage>
      {items.error ? (
        <ErrorState error={items.error} onRetry={items.reload} />
      ) : !items.data ? (
        <CardListSkeleton count={3} height="h-36" />
      ) : all.length === 0 ? (
        <EmptyState
          title="No menu items yet"
          action={
            selected &&
            !suspended && (
              <Link to={`/owner/menu/new?stall=${selected.stall_id}`} className="btn btn-primary">
                Add your first item
              </Link>
            )
          }
        />
      ) : (
        <div key={stallId ?? 0} className={items.loading ? 'cascade-waiting' : ''}>
          {CATEGORIES.map((cat) => {
            const group = visible.filter((i) => i.category === cat);
            if (group.length === 0) return null;
            return (
              <section key={cat} className="mb-8" aria-labelledby={`cat-${cat.replace(' ', '-')}`}>
                <h2 id={`cat-${cat.replace(' ', '-')}`} className="mb-3 text-xl">
                  {categoryLabel(cat)} <span className="tabular text-muted">({group.length})</span>
                </h2>
                <ul className="stagger relative space-y-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {group.map((item, i) => {
                      const rowBusy = busy.isBusy(item.menu_item_id);
                      return (
                        <motion.li
                          key={item.menu_item_id}
                          layout="position"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0, transition: { duration: DUR.reveal, ease: EASE } }}
                          exit={{ opacity: 0, scale: 0.97, transition: { duration: DUR.feedback, ease: EASE_IN } }}
                          transition={MOTION.layout}
                          style={rowIndex(i)}
                          aria-busy={rowBusy || undefined}
                          className={`card flex flex-col gap-4 p-4 sm:flex-row ${item.status === 'archived' ? 'opacity-75' : ''}`}
                        >
                          <ItemThumb item={item} className="h-24 w-24 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <h3 className="text-lg leading-snug font-bold">{item.item_name}</h3>
                                {item.display_name && item.display_name !== item.dish_name && <p className="text-sm text-muted">Catalog dish: {item.dish_name}</p>}
                              </div>
                              <span className="price-tag text-lg">{formatNT(item.price_ntd)}</span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                              <ItemStatusChips item={item} />
                              <span>{item.image_count ? plural(item.image_count, 'photo') : item.ref_photo ? 'Reference photo shown' : 'No photo yet'}</span>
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
                                  <button className="btn btn-primary btn-sm" disabled={rowBusy} onClick={() => void act(item, 'publish', `${item.item_name} is published.`)}>
                                    Publish
                                  </button>
                                )}
                                {item.status === 'published' && (
                                  <>
                                    <button className="btn btn-secondary btn-sm" disabled={rowBusy} onClick={() => void toggleSoldOut(item)}>
                                      {item.is_available ? 'Mark sold out' : 'Back in stock'}
                                    </button>
                                    <button className="btn btn-quiet btn-sm" disabled={rowBusy} onClick={() => void act(item, 'unpublish', `${item.item_name} is back in drafts.`)}>
                                      Unpublish
                                    </button>
                                  </>
                                )}
                                {item.status !== 'archived' ? (
                                  <button className="btn btn-quiet btn-sm" disabled={rowBusy} onClick={() => void act(item, 'archive', `${item.item_name} is archived.`)}>
                                    Archive
                                  </button>
                                ) : (
                                  <button className="btn btn-secondary btn-sm" disabled={rowBusy} onClick={() => void act(item, 'restore', `${item.item_name} is restored as a draft.`)}>
                                    <RefreshCw size={14} aria-hidden="true" /> Restore
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              </section>
            );
          })}
          {archivedCount > 0 && (
            <button className="disclosure-button" aria-expanded={showArchived} onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
            </button>
          )}
        </div>
      )}
    </Section>
  );
}

interface CatalogDish {
  dish_id: number;
  dish_name: string;
  category: Category;
  illustration_key?: string | null;
  aliases?: string | null;
  stall_count?: number;
}

/** "Bubble-Milk  Tea" -> "bubblemilktea"; also folds full-width characters. */
const normalizeName = (s: string) => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
const aliasList = (d: CatalogDish) =>
  (d.aliases ?? '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);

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
  const words = name
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 4);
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

/** Other stalls that already sell the chosen dish (public listings), as small cards. */
function SellersOf({ dishId, ownStallId }: { dishId: number; ownStallId: number }) {
  const { data } = useApi<{ offers: PublicOffer[] }>(`/compare/dishes/${dishId}`);
  if (!data) return <Skeleton className="mt-3 h-16 rounded-xl" />;
  const others = data.offers.filter((o) => o.stall_id !== ownStallId);
  if (!others.length) return <p className="mt-2 text-sm text-muted">No other stall lists this dish yet, so yours will be the first.</p>;
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">Also sold at</p>
      <ul className="stagger mt-2 grid gap-2 sm:grid-cols-2">
        {others.slice(0, 6).map((o, i) => (
          <li key={o.menu_item_id} className="seller-card" style={rowIndex(i)}>
            <span className="h-10 w-12 shrink-0 overflow-hidden rounded-lg" aria-hidden="true">
              <StallSign stallId={o.stall_id} name={o.stall_name} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 leading-snug font-semibold">{o.stall_name}</span>
              <span className="block text-xs text-muted">
                {shortMarket(o.market_name)}
                {o.review_count ? ` · ${formatRating(o.avg_rating)} ★` : ''}
              </span>
            </span>
            <span className="price-tag">{formatNT(o.price_ntd)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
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

  if (!isNew && existing.error)
    return (
      <Section title="Menu item">
        <ErrorState error={existing.error} onRetry={existing.reload} />
      </Section>
    );
  if (!isNew && !item)
    return (
      <Section title="Menu item">
        <FormSkeleton />
      </Section>
    );
  if (isNew && !stallId) return <Navigate to="/owner/menu" replace />;

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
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
        'toast',
      );
    } else {
      void a.run(() => api(`/owner/menu-items/${item!.menu_item_id}`, { method: 'PUT', body: { ...shared, illustration_key: item!.illustration_key } }), 'Changes saved.', existing.reload);
    }
  };

  const transition = (action: 'publish' | 'unpublish', done: string) => a.run(() => api(`/owner/menu-items/${item!.menu_item_id}/${action}`, { method: 'POST' }), done, existing.reload);

  const backTo = `/owner/menu?stall=${isNew ? stallId : item!.stall_id}`;
  const err = (k: string) => fieldError(a.fieldErrors, k);
  const catalog = dishes.data?.dishes ?? [];
  const chosen = catalog.find((d) => String(d.dish_id) === form.dish_id);
  const results = searchDishes(catalog, dishQuery);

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
          <ItemThumb item={item!} className="h-16 w-16" />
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

      <form onSubmit={save} className="card grid grid-cols-1 gap-5 p-5 md:p-6" noValidate>
        {isNew ? (
          <div className="grid grid-cols-1 gap-4">
            <SegmentedControl
              label="Dish"
              hideLabel={false}
              value={dishMode}
              onChange={(v) => setDishMode(v as 'catalog' | 'new')}
              options={[
                { value: 'catalog', label: 'Pick from the catalog' },
                { value: 'new', label: 'Add a new dish' },
              ]}
            />
            <AnimatedHeight>
              {dishMode === 'catalog' ? (
                <div key="catalog" className="swap-in">
                  {chosen && (
                    <div key={chosen.dish_id} className="chosen-dish mb-3">
                      <span className="admin-thumb h-14 w-14" aria-hidden="true">
                        <DishArt illustrationKey={chosen.illustration_key} category={chosen.category} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-xs font-bold tracking-[0.1em] text-accent uppercase">
                          <Check size={14} aria-hidden="true" /> Selected
                        </span>
                        <span className="block truncate text-lg font-bold">{chosen.dish_name}</span>
                        <span className="block text-sm text-muted">
                          {categoryLabel(chosen.category)} · {plural(chosen.stall_count ?? 0, 'stall')}
                        </span>
                      </span>
                    </div>
                  )}
                  <label htmlFor="item-dish-search" className="field-label">
                    Find the dish you sell
                  </label>
                  <span className="chips-search mt-0">
                    <Search size={16} aria-hidden="true" />
                    <input
                      id="item-dish-search"
                      type="search"
                      placeholder="e.g. braised pork, boba, 滷肉飯"
                      value={dishQuery}
                      onChange={(e) => setDishQuery(e.target.value)}
                      aria-describedby="item-dish-hint"
                    />
                  </span>
                  <p id="item-dish-hint" className="mt-1.5 text-sm text-muted">
                    Choosing the existing dish puts your price next to other stalls on Price Comparison. Your own listing name can still differ.
                  </p>
                  <div role="radiogroup" aria-label="Catalog dishes" aria-invalid={!!err('dish_id')} className="catalog-list mt-3">
                    {!dishes.data ? (
                      <p className="p-3 text-sm text-muted">Loading the catalog…</p>
                    ) : results.length === 0 ? (
                      <p className="p-3 text-sm text-muted">No dish in the catalog matches “{dishQuery}”.</p>
                    ) : (
                      results.map(({ dish: d, via }) => (
                        <label key={d.dish_id} className="catalog-option" data-selected={form.dish_id === String(d.dish_id) || undefined}>
                          <input
                            type="radio"
                            name="item-dish"
                            value={d.dish_id}
                            checked={form.dish_id === String(d.dish_id)}
                            onChange={() => setForm((f) => ({ ...f, dish_id: String(d.dish_id) }))}
                            className="sr-only"
                          />
                          <span className="admin-thumb" aria-hidden="true">
                            <DishArt illustrationKey={d.illustration_key} category={d.category} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{d.dish_name}</span>
                            <span className="block text-xs text-muted">
                              {categoryLabel(d.category)}
                              {via ? ` · also called “${via}”` : ''}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs text-muted">{plural(d.stall_count ?? 0, 'stall')}</span>
                          <span className="catalog-tick" aria-hidden="true">
                            <Check size={14} strokeWidth={3} />
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                  {err('dish_id') && <p className="field-error mt-1.5">{err('dish_id')}</p>}
                  {chosen && <SellersOf key={chosen.dish_id} dishId={chosen.dish_id} ownStallId={stallId} />}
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
                </div>
              ) : (
                <div key="new" className="swap-in grid gap-4 md:grid-cols-2">
                  <Field id="item-new-name" label="Dish name" error={err('new_dish.dish_name') ?? err('dish_name')}>
                    <input id="item-new-name" className="input" value={form.new_name} onChange={set('new_name')} />
                  </Field>
                  {(() => {
                    const similar = similarDishes(catalog, form.new_name);
                    if (!similar.length) return null;
                    return (
                      <div className="anim-fade rounded-xl border border-line bg-warning-soft p-4 text-sm md:col-span-2" role="status">
                        <p className="font-semibold">Already in the catalog? Using the existing dish keeps Price Comparison accurate.</p>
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
                  <div>
                    <Dropdown
                      id="item-new-category"
                      label="Category"
                      size="compact"
                      value={form.new_category}
                      onChange={(v) => setForm((f) => ({ ...f, new_category: v as Category }))}
                      options={CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c) }))}
                    />
                    {(err('new_dish.category') ?? err('category')) && <p className="field-error">{err('new_dish.category') ?? err('category')}</p>}
                  </div>
                  <div className="md:col-span-2">
                    <Field id="item-new-description" label="About the dish (optional)" hint="A general description, shared by every stall that sells it.">
                      <textarea id="item-new-description" className="input min-h-20" maxLength={1000} value={form.new_description} onChange={set('new_description')} />
                    </Field>
                  </div>
                </div>
              )}
            </AnimatedHeight>
          </div>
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
        <label className="switch-row">
          <input type="checkbox" className="switch" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} />
          <span>
            <span className="block font-semibold">In stock</span>
            <span className="block text-sm text-muted">Turn off to show it as sold out.</span>
          </span>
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
  const { stalls, approved, selected, select, stallId } = useApprovedStalls();
  const items = useApi<{ items: OwnerItem[]; maxImages: number }>(stallId ? `/owner/stalls/${stallId}/menu-items` : null);
  const max = items.data?.maxImages;
  const description = `Real photos of your food help people choose. The first photo of each listing is its cover.${max ? ` Up to ${max} per listing.` : ''}`;
  if (stalls.error)
    return (
      <Section title="Photos">
        <ErrorState error={stalls.error} onRetry={stalls.reload} />
      </Section>
    );
  if (stalls.data && !selected)
    return (
      <Section title="Photos">
        <NoApprovedStall />
      </Section>
    );
  const list = (items.data?.items ?? []).filter((i) => i.status !== 'archived');
  return (
    <Section title="Photos" description={description}>
      {stalls.data ? <StallPicker approved={approved} selected={selected} onSelect={select} /> : null}
      {items.error ? (
        <ErrorState error={items.error} onRetry={items.reload} />
      ) : !items.data ? (
        <div role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/3] rounded-[20px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState title="No listings to photograph yet">Add a menu item first.</EmptyState>
      ) : (
        <ul key={stallId ?? 0} className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((i, n) => (
            <li key={i.menu_item_id} style={rowIndex(n)}>
              <Link to={`/owner/photos/${i.menu_item_id}`} className="card card-interactive block overflow-hidden">
                <div className="relative aspect-[4/3] bg-raised">
                  <ItemThumb item={i} className="h-full w-full rounded-none" />
                  {!i.image_count && <span className="chip chip-warning absolute top-2 left-2 shadow-sm">{i.ref_photo ? 'Reference photo for now' : 'No photo yet'}</span>}
                </div>
                <div className="flex items-center justify-between gap-2 p-4">
                  <span className="font-bold">{i.item_name}</span>
                  <span className={`chip ${i.image_count ? '' : 'chip-warning'}`}>
                    {i.image_count}/{items.data!.maxImages}
                  </span>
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
  const toast = useToast();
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
  // Photos that just arrived pop into the grid.
  const knownImages = useRef<Set<number> | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(() => new Set());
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

  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.images.map((i) => i.image_id));
    const before = knownImages.current;
    if (before) {
      const added = [...ids].filter((x) => !before.has(x));
      if (added.length) setFresh(new Set(added));
    }
    knownImages.current = ids;
  }, [data]);

  if (error)
    return (
      <Section title="Photos">
        <ErrorState error={error} onRetry={reload} />
      </Section>
    );
  if (!data)
    return (
      <Section title="Photos">
        <div role="status" aria-label="Loading" className="grid gap-6">
          <Skeleton className="h-56 rounded-[20px]" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="aspect-[4/3] rounded-[20px]" />
            <Skeleton className="aspect-[4/3] rounded-[20px]" />
          </div>
        </div>
      </Section>
    );
  const { item, images, maxImages } = data;
  const full = images.length >= maxImages;
  const locked = item.status === 'archived' || item.stall_status === 'suspended';

  const uploading = progress !== null;
  // While a photo uploads, the other photo actions wait, so the order and cover stay consistent.
  const blocked = a.busy || uploading;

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
  // Moving over the drop zone's own picture or text fires dragleave; only leaving the zone itself counts.
  const onDragLeave = (e: DragEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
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
      toast('Photo added.');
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
    void a.run(() => api(`/owner/menu-items/${id}/images/order`, { method: 'PUT', body: { image_ids: order } }), j === 0 ? 'New cover photo set.' : 'Order saved.', reload);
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
            onDragEnter={(e) => {
              e.preventDefault();
              if (!uploading) setDragging(true);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={onDragLeave}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0] ?? null);
            }}
            className="drop-zone"
            data-dragging={dragging || undefined}
            data-uploading={uploading || undefined}
            aria-describedby="photo-rules"
          >
            {preview ? (
              <img key={preview} src={preview} alt="Preview of the photo you chose" className="anim-pop h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 px-3 text-center text-sm font-semibold">
                <ImagePlus size={28} className="drop-icon" aria-hidden="true" /> {dragging ? 'Drop the photo here' : 'Choose or drop a photo'}
              </span>
            )}
            {uploading && <span className="drop-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />}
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
              <div className="anim-fade-up">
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
        <EmptyState title="No photos yet">
          {item.ref_photo ? 'Until you add one, customers see a reference photo of the dish, labelled as such.' : 'Until you add one, customers see “Photo coming soon”.'}
        </EmptyState>
      ) : (
        <ol className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Photos in display order">
          <AnimatePresence mode="popLayout" initial={false}>
            {images.map((img, i) => (
              <motion.li
                key={img.image_id}
                layout
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1, transition: { duration: DUR.reveal, ease: EASE } }}
                exit={{ opacity: 0, scale: 0.8, transition: { duration: DUR.feedback, ease: EASE_IN } }}
                transition={MOTION.layout}
                className={`card overflow-hidden ${fresh.has(img.image_id) ? 'photo-fresh' : ''}`}
              >
                <div className="relative aspect-[4/3] bg-raised">
                  <img src={mediaUrl(img.storage_key, 'thumb')} alt={img.alt_text ?? ''} className="h-full w-full object-cover" loading="lazy" />
                  <span key={i === 0 ? 'cover' : i} className={`chip anim-pop absolute top-2 left-2 border border-line ${i === 0 ? 'chip-accent' : 'bg-surface/95'}`}>
                    {i === 0 ? 'Cover' : `#${i + 1}`}
                  </span>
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
                      <button type="button" className="btn btn-secondary btn-sm" disabled={blocked || locked} onClick={() => void saveAlt(img)}>
                        Save
                      </button>
                    </span>
                  </label>
                  {!locked && (
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="icon-btn" aria-label={`Move photo ${i + 1} earlier`} disabled={blocked || i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp size={16} />
                      </button>
                      <button type="button" className="icon-btn" aria-label={`Move photo ${i + 1} later`} disabled={blocked || i === images.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown size={16} />
                      </button>
                      <button type="button" className="btn btn-quiet btn-sm" disabled={blocked} onClick={() => startReplace(img.image_id)}>
                        <RefreshCw size={14} aria-hidden="true" /> Replace
                      </button>
                      <button type="button" className="btn btn-quiet btn-sm text-danger" disabled={blocked} onClick={() => setToDelete(img)}>
                        <Trash2 size={14} aria-hidden="true" /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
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

/**
 * The Stall Owner area stays mounted while you move between its tabs
 * (Layout keys <main> by area), so an editor is remounted when its id
 * changes: one stall's or item's form, upload or message never leaks into
 * the next one's.
 */
function ByParam({ name, children }: { name: string; children: ReactNode }) {
  const params = useParams();
  return <Fragment key={params[name] ?? ''}>{children}</Fragment>;
}

export default function OwnerApp() {
  const { user, ready } = useAuth();
  const { pathname } = useLocation();
  const isOwner = user?.role === 'owner';
  const stalls = useApi<{ stalls: OwnerStall[] }>(isOwner ? '/owner/stalls' : null);
  if (!ready)
    return (
      <div className="container-page py-16">
        <Skeleton className="h-64" />
      </div>
    );
  if (!user) return <Navigate to="/signin?next=%2Fowner" replace />;
  if (!isOwner)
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

  // A stall's editor belongs to "My stalls" once the stall is live, and to "Applications" before that.
  const editing = matchPath('/owner/stalls/:stallId', pathname);
  let current: string | null = null;
  if (editing) {
    const id = editing.params.stallId;
    const status = id === 'new' ? 'draft' : stalls.data?.stalls.find((s) => String(s.stall_id) === id)?.status;
    if (status) current = LIVE.includes(status) ? '/owner/stalls' : '/owner/applications';
  }
  const needsChanges = (stalls.data?.stalls ?? []).filter((s) => s.status === 'rejected').length;
  const tabs: TabNavItem[] = OWNER_NAV.map(([path, label]) => ({
    to: path ? `/owner/${path}` : '/owner',
    label,
    end: path === '',
    badge: path === 'applications' ? needsChanges || null : null,
    badgeLabel: path === 'applications' && needsChanges ? `${needsChanges} need${needsChanges === 1 ? 's' : ''} changes` : undefined,
  }));

  return (
    <div className="container-page grid gap-8 py-8 lg:grid-cols-[210px_1fr]">
      <TabNav id="owner-nav" label="Stall Owner area" title="Stall Owner" items={tabs} current={current} />
      <div className="min-w-0">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="stalls" element={<StallList mode="stalls" />} />
          <Route path="applications" element={<StallList mode="applications" />} />
          <Route path="stalls/new" element={<StallEditor key="new" />} />
          <Route
            path="stalls/:stallId"
            element={
              <ByParam name="stallId">
                <StallEditor />
              </ByParam>
            }
          />
          <Route path="menu" element={<MenuManager />} />
          <Route path="menu/new" element={<ItemEditor key="new" />} />
          <Route
            path="menu/:itemId"
            element={
              <ByParam name="itemId">
                <ItemEditor />
              </ByParam>
            }
          />
          <Route path="photos" element={<PhotosHome />} />
          <Route
            path="photos/:itemId"
            element={
              <ByParam name="itemId">
                <PhotoManager />
              </ByParam>
            }
          />
          <Route path="*" element={<Navigate to="/owner" replace />} />
        </Routes>
      </div>
    </div>
  );
}
