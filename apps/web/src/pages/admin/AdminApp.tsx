/**
 * Administration. Loaded as a separate chunk. Every action here is
 * also checked by the server (requireAdmin); this UI is convenience,
 * not security.
 *
 * Update 3: the area stays mounted while you switch tabs (Layout keys
 * <main> by area) and a pill slides to the current tab. Records are edited
 * in a side sheet, so the list underneath never moves; only the row you act
 * on is busy; new rows glow and deleted rows fade; filters animate.
 */
import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, KeyRound, Pencil, Plus, Search, ShieldCheck, Store, Trash2, UserRound } from 'lucide-react';
import { Link } from '../../components/AppLink';
import { Avatar } from '../../components/Avatar';
import { DishArt, ILLUSTRATION_KEYS, categoryEmblemUrl, posterUrl } from '../../components/DishArt';
import { ingredientIcon } from '../../components/IngredientRail';
import { AnimatedHeight } from '../../components/controls/AnimatedHeight';
import { AnimatedNumber } from '../../components/controls/AnimatedNumber';
import { Dropdown, type DropdownOption } from '../../components/controls/Dropdown';
import { SegmentedControl } from '../../components/controls/SegmentedControl';
import { TabNav, type TabNavItem } from '../../components/controls/TabNav';
import { ToggleChips } from '../../components/controls/ToggleChips';
import {
  CardListSkeleton,
  CountUp,
  EditSheet,
  NamePending,
  PanelSection as Section,
  SheetActions,
  TableSkeleton,
  TilesSkeleton,
  fieldError as err,
  rowIndex,
  useAction,
  useLaterToast,
  useRowBusy,
  useRowMotion,
  useSticky,
  type Status,
} from '../../components/panel';
import { ConfirmDialog, ErrorState, Field, Pagination, Skeleton, Stars, StatusMessage } from '../../components/ui';
import { ApiError, api, qs } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { DUR, EASE, EASE_IN, MOTION } from '../../lib/motion';
import { useApi } from '../../lib/useApi';
import { useDebounced } from '../../lib/useDebounced';
import { CATEGORIES } from '../../lib/types';
import { categoryLabel, formatDate, formatNT } from '../../lib/format';

/* ---------------------------------------------------------------- helpers */
interface Counts {
  counts: Record<string, number> | null;
  /** Re-read the tab badges after a change (an approval, a new stall). */
  refresh: () => void;
}
const CountsContext = createContext<Counts>({ counts: null, refresh: () => {} });

const shortMarket = (name: string) => name.replace(/ Night Market$/, '');
const humanKey = (k: string) => (k.charAt(0).toUpperCase() + k.slice(1)).replace(/-/g, ' ');

type Target = { id: number | string; label: string; url: string };

/** Debounce a typed search so the list follows the typing without a request per key. */
function Table({ head, children, scope = '' }: { head: string[]; children: ReactNode; scope?: string }) {
  return (
    <div className="relative overflow-x-auto rounded-[16px] border border-line bg-surface">
      <table className="admin-table w-full min-w-[640px] text-left text-[0.93rem]">
        <thead className="border-b border-line bg-raised/60 text-sm text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={`${h}-${i}`} scope="col" className="px-4 py-3 font-semibold">
                {h || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        {/* A new scope (a filter) re-mounts the rows, so they arrive one after another. */}
        <tbody key={scope} className="rows-in divide-y divide-line">
          {children}
        </tbody>
      </table>
    </div>
  );
}

/** Edit and Delete as a matching pair. */
function RowActions({ onEdit, onDelete, label, busy = false, deleteLabel = 'Delete' }: { onEdit?: () => void; onDelete?: () => void; label: string; busy?: boolean; deleteLabel?: string }) {
  return (
    <td className="px-4 py-2.5 text-right whitespace-nowrap">
      <span className="inline-flex gap-2">
        {onEdit && (
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" /> Edit<span className="sr-only"> {label}</span>
          </button>
        )}
        {onDelete && (
          <button type="button" className="btn btn-secondary btn-sm btn-danger-quiet" disabled={busy} onClick={onDelete}>
            <Trash2 size={14} aria-hidden="true" /> {deleteLabel}
            <span className="sr-only"> {label}</span>
          </button>
        )}
      </span>
    </td>
  );
}

/** The poster (or category emblem) of a dish, small, for tables and lists. */
function DishMark({ illustrationKey, category }: { illustrationKey?: string | null; category?: string | null }) {
  return (
    <span className="admin-thumb" aria-hidden="true">
      <DishArt illustrationKey={illustrationKey} category={category} />
    </span>
  );
}

/** A dropdown laid out like the other form fields, with its error underneath. */
function Pick({
  id,
  label,
  options,
  value,
  onChange,
  error,
  hint,
  searchable = false,
  loading = false,
}: {
  id: string;
  label: string;
  options: DropdownOption[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  searchable?: boolean;
  loading?: boolean;
}) {
  return (
    <div>
      <Dropdown id={id} label={label} options={options} value={value} onChange={onChange} size="compact" searchable={searchable} status={loading ? 'loading' : 'ready'} />
      {hint && !error && <p className="mt-1 text-sm text-muted">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

function RemoveFlow({
  target,
  verb = 'Delete',
  onClose,
  onDone,
}: {
  target: Target | null;
  verb?: 'Delete' | 'Revoke';
  onClose: () => void;
  onDone: (ok: boolean, message: string, target: Target) => void;
}) {
  const [busy, setBusy] = useState(false);
  const shown = useSticky(target);
  return (
    <ConfirmDialog
      open={!!target}
      onOpenChange={(o) => !o && !busy && onClose()}
      title={`${verb} ${shown?.label ?? ''}?`}
      confirmLabel={verb}
      busy={busy}
      onConfirm={async () => {
        if (!target) return;
        setBusy(true);
        try {
          await api(target.url, { method: 'DELETE' });
          onDone(true, `${verb === 'Revoke' ? 'Revoked' : 'Deleted'} ${target.label}.`, target);
        } catch (e) {
          onDone(false, (e as ApiError).message, target);
        } finally {
          setBusy(false);
          onClose();
        }
      }}
    >
      {verb === 'Revoke'
        ? 'The code stops working at once. Whoever it was meant for will need a new one.'
        : 'This cannot be undone. Records that still depend on it will block the deletion, and you will see what to change first.'}
    </ConfirmDialog>
  );
}

/** Delete with confirmation: the row fades out, a toast confirms, a refusal stays on the page. */
function useRemoval(reload: () => void, rows: ReturnType<typeof useRowMotion>) {
  const later = useLaterToast();
  const [target, setTarget] = useState<Target | null>(null);
  const [problem, setProblem] = useState<Status>(null);
  const onDone = (ok: boolean, message: string, t: Target) => {
    if (!ok) return setProblem({ kind: 'error', text: message });
    setProblem(null);
    rows.leave(t.id, reload);
    later(message);
  };
  return { target, ask: setTarget, problem, setProblem, flow: { target, onClose: () => setTarget(null), onDone } };
}

/* -------------------------------------------------------------- dashboard */
function Dashboard() {
  const { data, error, reload } = useApi<{ counts: Record<string, number>; recentReviews: any[] }>('/admin/summary');
  const c = data?.counts;
  const tiles = c
    ? ([
        ['Markets', c.markets, '/admin/markets'],
        ['Stalls', c.stalls, '/admin/stalls'],
        ['Dishes', c.dishes, '/admin/dishes'],
        ['Ingredients', c.ingredients, '/admin/ingredients'],
        ['Menu items', c.menu_items, '/admin/menu-items'],
        ['Reviews', c.reviews, '/admin/reviews'],
        ['Users', c.users, '/admin/users'],
        ['Active admins', c.active_admins, '/admin/users'],
        ['Active Stall Owners', c.active_owners, '/admin/users'],
        ['Applications to review', c.pending_applications, '/admin/applications'],
      ] as const)
    : [];
  return (
    <Section title="Overview" description="Live counts from the database.">
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <TilesSkeleton count={10} className="grid grid-cols-2 gap-3 md:grid-cols-4" />
      ) : (
        <>
          {c!.pending_applications > 0 && (
            <p role="status" className="anim-fade-up mb-5 rounded-xl bg-warning-soft p-4 text-sm">
              <strong>
                {c!.pending_applications} stall application{c!.pending_applications === 1 ? '' : 's'} waiting for review.
              </strong>{' '}
              <Link to="/admin/applications" className="link">
                Review now
              </Link>
            </p>
          )}
          <ul className="stagger grid grid-cols-2 gap-3 md:grid-cols-4">
            {tiles.map(([label, n, to], i) => (
              <li key={label} style={rowIndex(i)}>
                <Link to={to} className="card card-interactive block p-4">
                  <span className="text-sm text-muted">{label}</span>
                  <span className="tabular block text-4xl font-bold">
                    <CountUp value={Number(n) || 0} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-10 text-2xl">Latest reviews</h2>
          <ul className="stagger mt-3 divide-y divide-line rounded-[16px] border border-line bg-surface">
            {data.recentReviews.map((r, i) => (
              <li key={r.review_id} className="px-4 py-3 text-[0.95rem]" style={rowIndex(i + 4)}>
                <span className="font-semibold">{r.nickname}</span> rated <span className="font-semibold">{r.dish_name}</span> at {r.stall_name}{' '}
                <Stars value={r.rating} size={13} /> <span className="text-sm text-muted">· {formatDate(r.created_at)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}

/* ---------------------------------------------------------------- markets */
const EMPTY_MARKET = {
  name: '', district: '', address: '', address_zh: '', latitude: '', longitude: '', description: '',
  open_time: '', close_time: '', open_days: '', transport_info: '', payment_info: '',
};
type MarketValues = typeof EMPTY_MARKET;

function MarketsAdmin() {
  const list = useApi<{ markets: any[] }>('/admin/markets');
  const [editing, setEditing] = useState<{ id: number | null; values: MarketValues; initial: string } | null>(null);
  const shown = useSticky(editing);
  const a = useAction();
  const { refresh } = useContext(CountsContext);
  const rows = useRowMotion(list.data?.markets.map((m) => m.market_id));
  const removal = useRemoval(list.reload, rows);

  const open = (m?: any) => {
    a.reset();
    const values: MarketValues = m
      ? (Object.fromEntries(Object.keys(EMPTY_MARKET).map((k) => [k, m[k] === null ? '' : String(k.endsWith('_time') ? m[k].slice(0, 5) : m[k])])) as MarketValues)
      : { ...EMPTY_MARKET };
    setEditing({ id: m?.market_id ?? null, values, initial: JSON.stringify(values) });
  };
  const set = (k: keyof MarketValues, v: string) => setEditing((e) => e && { ...e, values: { ...e.values, [k]: v } });

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { id, values } = editing;
    void a.run(
      () => (id ? api(`/admin/markets/${id}`, { method: 'PUT', body: values }) : api('/admin/markets', { method: 'POST', body: values })),
      id ? `${values.name} updated.` : `${values.name} created.`,
      () => {
        setEditing(null);
        if (id) rows.flash(id);
        list.reload();
        refresh();
      },
      'toast',
    );
  };

  const input = (k: keyof MarketValues, label: string, props: Record<string, unknown> = {}) => (
    <Field id={`m-${k}`} label={label} error={err(a.fieldErrors, k)}>
      <input id={`m-${k}`} className="input" value={shown?.values[k] ?? ''} onChange={(e) => set(k, e.target.value)} aria-invalid={!!err(a.fieldErrors, k)} {...props} />
    </Field>
  );

  return (
    <Section
      title="Markets"
      description="Optional fields left blank are stored as unknown (NULL) and shown honestly as unknown."
      action={
        <button className="btn btn-primary" onClick={() => open()}>
          <Plus size={16} aria-hidden="true" /> Add market
        </button>
      }
    >
      <StatusMessage kind={removal.problem?.kind ?? null}>{removal.problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton rows={3} />
      ) : (
        <Table head={['ID', 'Name', 'District', 'Hours', 'Stalls', '']}>
          {list.data.markets.map((m, i) => (
            <tr key={m.market_id} className={rows.rowClass(m.market_id)} style={rowIndex(i)}>
              <td className="tabular px-4 py-2.5 text-muted">{m.market_id}</td>
              <td className="px-4 py-2.5 font-semibold">{m.name}</td>
              <td className="px-4 py-2.5">{m.district ?? '—'}</td>
              <td className="tabular px-4 py-2.5">{m.open_time ? `${m.open_time.slice(0, 5)}–${m.close_time?.slice(0, 5) ?? '?'}` : 'unknown'}</td>
              <td className="tabular px-4 py-2.5">{m.stall_count}</td>
              <RowActions label={m.name} onEdit={() => open(m)} onDelete={() => removal.ask({ id: m.market_id, label: m.name, url: `/admin/markets/${m.market_id}` })} />
            </tr>
          ))}
        </Table>
      )}
      <EditSheet
        open={!!editing}
        title={shown?.id ? 'Edit market' : 'New market'}
        dirty={!!editing && JSON.stringify(editing.values) !== editing.initial}
        onClose={() => setEditing(null)}
        status={a.status}
        wide
        footer={<SheetActions formId="market-form" busy={a.busy} label="Save market" />}
      >
        {shown && (
          <form id="market-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
            {input('name', 'Name *', { required: true, maxLength: 60 })}
            {input('district', 'District', { maxLength: 40 })}
            {input('address', 'Address (English)', { maxLength: 150 })}
            {input('address_zh', 'Address (Traditional Chinese)', { maxLength: 150, lang: 'zh-Hant' })}
            {input('latitude', 'Latitude', { inputMode: 'decimal' })}
            {input('longitude', 'Longitude', { inputMode: 'decimal' })}
            {input('open_time', 'Opens (HH:MM)', { type: 'time' })}
            {input('close_time', 'Closes (may be after midnight)', { type: 'time' })}
            {input('open_days', "Open days ('Daily' or e.g. 'Tue,Wed,Sun')", { maxLength: 40 })}
            {input('payment_info', 'Payment info', { maxLength: 120 })}
            <div className="sm:col-span-2">{input('transport_info', 'Transport info', { maxLength: 255 })}</div>
            <div className="sm:col-span-2">
              <Field id="m-description" label="Description">
                <textarea id="m-description" className="input min-h-24" value={shown.values.description} onChange={(e) => set('description', e.target.value)} />
              </Field>
            </div>
          </form>
        )}
      </EditSheet>
      <RemoveFlow {...removal.flow} />
    </Section>
  );
}

/* ----------------------------------------------------------------- stalls */
type StallValues = { market_id: string; stall_name: string; location_note: string; description: string; owner_user_id: string };

/** "All markets" plus one choice per market, with how many stalls each has. */
function MarketFilter({ markets, value, onChange, label = 'Filter by market', counts = true }: { markets: any[] | undefined; value: string; onChange: (v: string) => void; label?: string; counts?: boolean }) {
  if (!markets) return <Skeleton className="mb-4 h-12 w-96 max-w-full rounded-full" />;
  return (
    <SegmentedControl
      className="mb-4"
      label={label}
      value={value}
      onChange={onChange}
      options={[
        { value: '', label: 'All markets' },
        ...markets.map((m) => ({ value: String(m.market_id), label: shortMarket(m.name), count: counts ? m.stall_count : null, ariaLabel: m.name })),
      ]}
    />
  );
}

function StallsAdmin() {
  const markets = useApi<{ markets: any[] }>('/admin/markets');
  const [filter, setFilter] = useState('');
  const list = useApi<{ stalls: any[] }>(`/admin/stalls${qs({ market: filter })}`);
  const owners = useApi<{ users: any[] }>('/admin/users');
  const ownerAccounts = (owners.data?.users ?? []).filter((u) => u.role === 'owner' && u.is_active);
  const [editing, setEditing] = useState<{ id: number | null; values: StallValues; initial: string } | null>(null);
  const shown = useSticky(editing);
  const a = useAction();
  const { refresh } = useContext(CountsContext);
  const rows = useRowMotion(list.data?.stalls.map((s) => s.stall_id), filter);
  const removal = useRemoval(list.reload, rows);

  const open = (s?: any) => {
    a.reset();
    const values: StallValues = s
      ? { market_id: String(s.market_id), stall_name: s.stall_name, location_note: s.location_note ?? '', description: s.description ?? '', owner_user_id: s.owner_user_id ? String(s.owner_user_id) : '' }
      : { market_id: filter, stall_name: '', location_note: '', description: '', owner_user_id: '' };
    setEditing({ id: s?.stall_id ?? null, values, initial: JSON.stringify(values) });
  };
  const set = (k: keyof StallValues, v: string) => setEditing((e) => e && { ...e, values: { ...e.values, [k]: v } });

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { id, values } = editing;
    void a.run(
      () => (id ? api(`/admin/stalls/${id}`, { method: 'PUT', body: values }) : api('/admin/stalls', { method: 'POST', body: values })),
      id ? `${values.stall_name} updated.` : `${values.stall_name} created.`,
      () => {
        setEditing(null);
        if (id) rows.flash(id);
        list.reload();
        refresh();
      },
      'toast',
    );
  };

  const ownerName = (id: number) => {
    if (!owners.data) return <NamePending />;
    return owners.data.users.find((u) => u.user_id === id)?.nickname ?? `Account ${id}`;
  };

  return (
    <Section
      title="Stalls"
      description="Every stall belongs to exactly one market. Stalls you add here are approved straight away; owner applications go through Applications."
      action={
        <button className="btn btn-primary" onClick={() => open()}>
          <Plus size={16} aria-hidden="true" /> Add stall
        </button>
      }
    >
      <MarketFilter markets={markets.data?.markets} value={filter} onChange={setFilter} />
      <StatusMessage kind={removal.problem?.kind ?? null}>{removal.problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton />
      ) : (
        <div className={list.loading ? 'cascade-waiting' : ''}>
          <Table head={['ID', 'Stall', 'Market', 'Status', 'Owner', 'Menu items', '']} scope={filter}>
            {list.data.stalls.map((s, i) => (
              <tr key={s.stall_id} className={rows.rowClass(s.stall_id)} style={rowIndex(i)}>
                <td className="tabular px-4 py-2.5 text-muted">{s.stall_id}</td>
                <td className="px-4 py-2.5 font-semibold">{s.stall_name}</td>
                <td className="px-4 py-2.5">{shortMarket(s.market_name)}</td>
                <td className="px-4 py-2.5">
                  <StallStatusChip status={s.status} />
                </td>
                <td className="px-4 py-2.5 text-muted">{s.owner_user_id ? ownerName(s.owner_user_id) : '—'}</td>
                <td className="tabular px-4 py-2.5">{s.menu_item_count}</td>
                <RowActions label={s.stall_name} onEdit={() => open(s)} onDelete={() => removal.ask({ id: s.stall_id, label: s.stall_name, url: `/admin/stalls/${s.stall_id}` })} />
              </tr>
            ))}
          </Table>
        </div>
      )}
      <EditSheet
        open={!!editing}
        title={shown?.id ? 'Edit stall' : 'New stall'}
        dirty={!!editing && JSON.stringify(editing.values) !== editing.initial}
        onClose={() => setEditing(null)}
        status={a.status}
        footer={<SheetActions formId="stall-form" busy={a.busy} label="Save stall" />}
      >
        {shown && (
          <form id="stall-form" onSubmit={save} className="grid grid-cols-1 gap-4" noValidate>
            <Pick
              id="s-market"
              label="Market *"
              loading={!markets.data}
              value={shown.values.market_id}
              onChange={(v) => set('market_id', v)}
              error={err(a.fieldErrors, 'market_id')}
              options={(markets.data?.markets ?? []).map((m) => ({ value: String(m.market_id), label: m.name, thumb: posterUrl(`market-${marketArt(m.name)}`) }))}
            />
            <Field id="s-name" label="Stall name *" error={err(a.fieldErrors, 'stall_name')}>
              <input id="s-name" className="input" maxLength={80} value={shown.values.stall_name} onChange={(e) => set('stall_name', e.target.value)} />
            </Field>
            <Field id="s-note" label="Location note" error={err(a.fieldErrors, 'location_note')}>
              <input id="s-note" className="input" maxLength={120} value={shown.values.location_note} onChange={(e) => set('location_note', e.target.value)} />
            </Field>
            <Field id="s-desc" label="Description" error={err(a.fieldErrors, 'description')}>
              <textarea id="s-desc" className="input min-h-20" maxLength={500} value={shown.values.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            <Pick
              id="s-owner"
              label="Stall Owner"
              loading={!owners.data}
              searchable={ownerAccounts.length > 6}
              value={shown.values.owner_user_id}
              onChange={(v) => set('owner_user_id', v)}
              error={err(a.fieldErrors, 'owner_user_id')}
              hint="Only active Stall Owner accounts can be assigned."
              options={[{ value: '', label: 'No owner (managed by admins)' }, ...ownerAccounts.map((u) => ({ value: String(u.user_id), label: `${u.nickname} · ${u.email}` }))]}
            />
          </form>
        )}
      </EditSheet>
      <RemoveFlow {...removal.flow} />
    </Section>
  );
}

/** The market poster for a market name (Fengjia, Tunghai, Yizhong), or the "all markets" one. */
function marketArt(name: string) {
  const n = name.toLowerCase();
  return n.includes('feng') ? 'fengjia' : n.includes('tung') || n.includes('dong') ? 'tunghai' : n.includes('yi') ? 'yizhong' : 'all';
}

/* ----------------------------------------------------------------- dishes */
type DishValues = { dish_name: string; description: string; category: string; illustration_key: string; ingredient_ids: number[] };

function DishesAdmin() {
  const list = useApi<{ dishes: any[] }>('/admin/dishes');
  const ingredients = useApi<{ ingredients: any[] }>('/admin/ingredients');
  const [editing, setEditing] = useState<{ id: number | null; values: DishValues; initial: string } | null>(null);
  const shown = useSticky(editing);
  const a = useAction();
  const rows = useRowMotion(list.data?.dishes.map((d) => d.dish_id));
  const removal = useRemoval(list.reload, rows);

  const open = (d?: any) => {
    a.reset();
    const values: DishValues = d
      ? { dish_name: d.dish_name, description: d.description ?? '', category: d.category, illustration_key: d.illustration_key ?? '', ingredient_ids: d.ingredient_ids }
      : { dish_name: '', description: '', category: 'snack', illustration_key: '', ingredient_ids: [] };
    setEditing({ id: d?.dish_id ?? null, values, initial: JSON.stringify(values) });
  };
  const set = <K extends keyof DishValues>(k: K, v: DishValues[K]) => setEditing((e) => e && { ...e, values: { ...e.values, [k]: v } });

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { id, values } = editing;
    void a.run(
      () => (id ? api(`/admin/dishes/${id}`, { method: 'PUT', body: values }) : api('/admin/dishes', { method: 'POST', body: values })),
      id ? `${values.dish_name} and its ingredient links saved.` : `${values.dish_name} created.`,
      () => {
        setEditing(null);
        if (id) rows.flash(id);
        list.reload();
      },
      'toast',
    );
  };
  const nameOf = (id: number) => ingredients.data?.ingredients.find((i) => i.ingredient_id === id)?.ingredient_name;

  return (
    <Section
      title="Dishes & ingredient links"
      description="Saving a dish replaces its ingredient links in one transaction. A dish with no links is shown publicly as “Ingredients unknown”."
      action={
        <button className="btn btn-primary" onClick={() => open()}>
          <Plus size={16} aria-hidden="true" /> Add dish
        </button>
      }
    >
      <StatusMessage kind={removal.problem?.kind ?? null}>{removal.problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton rows={8} />
      ) : (
        <Table head={['ID', 'Dish', 'Category', 'Ingredients', 'Listings', '']}>
          {list.data.dishes.map((d, i) => (
            <tr key={d.dish_id} className={rows.rowClass(d.dish_id)} style={rowIndex(i)}>
              <td className="tabular px-4 py-2.5 text-muted">{d.dish_id}</td>
              <td className="px-4 py-2.5">
                <span className="flex items-center gap-3 font-semibold">
                  <DishMark illustrationKey={d.illustration_key} category={d.category} />
                  {d.dish_name}
                </span>
              </td>
              <td className="px-4 py-2.5">{categoryLabel(d.category)}</td>
              <td className="max-w-xs px-4 py-2.5 text-sm text-muted">
                {!d.ingredient_ids.length ? <em>unknown</em> : !ingredients.data ? <NamePending /> : d.ingredient_ids.map((x: number) => nameOf(x) ?? `ingredient ${x}`).join(', ')}
              </td>
              <td className="tabular px-4 py-2.5">{d.menu_item_count}</td>
              <RowActions label={d.dish_name} onEdit={() => open(d)} onDelete={() => removal.ask({ id: d.dish_id, label: d.dish_name, url: `/admin/dishes/${d.dish_id}` })} />
            </tr>
          ))}
        </Table>
      )}
      <EditSheet
        open={!!editing}
        title={shown?.id ? 'Edit dish' : 'New dish'}
        dirty={!!editing && JSON.stringify(editing.values) !== editing.initial}
        onClose={() => setEditing(null)}
        status={a.status}
        wide
        footer={<SheetActions formId="dish-form" busy={a.busy} label="Save dish" />}
      >
        {shown && (
          <form id="dish-form" onSubmit={save} className="grid grid-cols-1 gap-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="d-name" label="Dish name *" error={err(a.fieldErrors, 'dish_name')}>
                <input id="d-name" className="input" maxLength={80} value={shown.values.dish_name} onChange={(e) => set('dish_name', e.target.value)} />
              </Field>
              <Pick
                id="d-cat"
                label="Category *"
                value={shown.values.category}
                onChange={(v) => set('category', v)}
                error={err(a.fieldErrors, 'category')}
                options={CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c), thumb: categoryEmblemUrl(c) }))}
              />
            </div>
            <div className="grid items-start gap-4 sm:grid-cols-[1fr_112px]">
              <Pick
                id="d-art"
                label="Cartoon"
                searchable
                value={shown.values.illustration_key}
                onChange={(v) => set('illustration_key', v)}
                hint="Shown on Home and Food cards, and as a sticker next to photos on the dish pages."
                options={[
                  { value: '', label: `${categoryLabel(shown.values.category)} emblem (default)`, thumb: categoryEmblemUrl(shown.values.category) },
                  ...ILLUSTRATION_KEYS.map((k) => ({ value: k, label: humanKey(k), thumb: posterUrl(k) })),
                ]}
              />
              <span key={shown.values.illustration_key || shown.values.category} className="poster-preview swap-in" aria-hidden="true">
                <DishArt illustrationKey={shown.values.illustration_key || null} category={shown.values.category} />
              </span>
            </div>
            <Field id="d-desc" label="Description">
              <textarea id="d-desc" className="input min-h-20" value={shown.values.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            {!ingredients.data ? (
              <Skeleton className="h-40 rounded-[16px]" />
            ) : (
              <ToggleChips
                label="Recorded ingredients"
                searchable
                selected={shown.values.ingredient_ids.map(String)}
                onToggle={(v) => {
                  const id = Number(v);
                  set('ingredient_ids', shown.values.ingredient_ids.includes(id) ? shown.values.ingredient_ids.filter((x) => x !== id) : [...shown.values.ingredient_ids, id]);
                }}
                options={ingredients.data.ingredients.map((i) => ({
                  value: String(i.ingredient_id),
                  label: i.ingredient_name,
                  icon: ingredientIcon(i.ingredient_name),
                  note: i.allergen_flag ? 'Allergen' : undefined,
                }))}
              />
            )}
          </form>
        )}
      </EditSheet>
      <RemoveFlow {...removal.flow} />
    </Section>
  );
}

/* ------------------------------------------------------------ ingredients */
type IngredientValues = { ingredient_name: string; allergen_flag: boolean };

function IngredientsAdmin() {
  const list = useApi<{ ingredients: any[] }>('/admin/ingredients');
  const [editing, setEditing] = useState<{ id: number | null; values: IngredientValues; initial: string } | null>(null);
  const shown = useSticky(editing);
  const a = useAction();
  const rows = useRowMotion(list.data?.ingredients.map((i) => i.ingredient_id));
  const removal = useRemoval(list.reload, rows);

  const open = (i?: any) => {
    a.reset();
    const values: IngredientValues = i ? { ingredient_name: i.ingredient_name, allergen_flag: !!i.allergen_flag } : { ingredient_name: '', allergen_flag: false };
    setEditing({ id: i?.ingredient_id ?? null, values, initial: JSON.stringify(values) });
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { id, values } = editing;
    void a.run(
      () => (id ? api(`/admin/ingredients/${id}`, { method: 'PUT', body: values }) : api('/admin/ingredients', { method: 'POST', body: values })),
      `${values.ingredient_name.trim().toLowerCase() || 'Ingredient'} saved.`,
      () => {
        setEditing(null);
        if (id) rows.flash(id);
        list.reload();
      },
      'toast',
    );
  };
  return (
    <Section
      title="Ingredients"
      description="Names are stored in lowercase as a controlled vocabulary. “peanut” is the canonical name the peanut filter relies on."
      action={
        <button className="btn btn-primary" onClick={() => open()}>
          <Plus size={16} aria-hidden="true" /> Add ingredient
        </button>
      }
    >
      <StatusMessage kind={removal.problem?.kind ?? null}>{removal.problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton rows={8} />
      ) : (
        <Table head={['ID', 'Name', 'Allergen', 'Used by dishes', '']}>
          {list.data.ingredients.map((i, n) => (
            <tr key={i.ingredient_id} className={rows.rowClass(i.ingredient_id)} style={rowIndex(n)}>
              <td className="tabular px-4 py-2.5 text-muted">{i.ingredient_id}</td>
              <td className="px-4 py-2.5">
                <span className="flex items-center gap-3 font-semibold">
                  <span className="ing-icon-sm" aria-hidden="true">
                    <img src={ingredientIcon(i.ingredient_name)} alt="" width={22} height={22} loading="lazy" />
                  </span>
                  {i.ingredient_name}
                </span>
              </td>
              <td className="px-4 py-2.5">{i.allergen_flag ? <span className="chip chip-warning">Allergen</span> : <span className="text-muted">—</span>}</td>
              <td className="tabular px-4 py-2.5">{i.dish_count}</td>
              <RowActions
                label={i.ingredient_name}
                onEdit={() => open(i)}
                onDelete={() => removal.ask({ id: i.ingredient_id, label: i.ingredient_name, url: `/admin/ingredients/${i.ingredient_id}` })}
              />
            </tr>
          ))}
        </Table>
      )}
      <EditSheet
        open={!!editing}
        title={shown?.id ? 'Edit ingredient' : 'New ingredient'}
        dirty={!!editing && JSON.stringify(editing.values) !== editing.initial}
        onClose={() => setEditing(null)}
        status={a.status}
        footer={<SheetActions formId="ingredient-form" busy={a.busy} label="Save ingredient" />}
      >
        {shown && (
          <form id="ingredient-form" onSubmit={save} className="grid gap-5" noValidate>
            <Field id="i-name" label="Name *" error={err(a.fieldErrors, 'ingredient_name')} hint="Lowercase, as people would search for it.">
              <input
                id="i-name"
                className="input"
                maxLength={60}
                value={shown.values.ingredient_name}
                onChange={(e) => setEditing((x) => x && { ...x, values: { ...x.values, ingredient_name: e.target.value } })}
              />
            </Field>
            <label className="switch-row">
              <input
                type="checkbox"
                className="switch"
                checked={shown.values.allergen_flag}
                onChange={(e) => setEditing((x) => x && { ...x, values: { ...x.values, allergen_flag: e.target.checked } })}
              />
              <span>
                <span className="block font-semibold">Recorded allergen</span>
                <span className="block text-sm text-muted">Shown under “Common allergens” in the Food filters.</span>
              </span>
            </label>
          </form>
        )}
      </EditSheet>
      <RemoveFlow {...removal.flow} />
    </Section>
  );
}

/* ------------------------------------------------------------- menu items */
type ItemForm = { id: number | null; market_id: string; stall_id: string; dish_id: string; price_ntd: string; status: string };
const ITEM_STATUS_FILTERS = [
  ['', 'All'],
  ['published', 'Published'],
  ['draft', 'Drafts'],
  ['archived', 'Archived'],
  ['soldout', 'Sold out'],
  ['blocked', 'Stall not live'],
] as const;

function matchesStatus(mi: any, status: string) {
  if (!status) return true;
  if (status === 'soldout') return mi.status === 'published' && !mi.is_available;
  if (status === 'blocked') return mi.stall_status !== 'approved';
  return mi.status === status;
}

function MenuItemsAdmin() {
  const markets = useApi<{ markets: any[] }>('/admin/markets');
  const dishes = useApi<{ dishes: any[] }>('/admin/dishes');
  const [marketFilter, setMarketFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const list = useApi<{ menuItems: any[] }>(`/admin/menu-items${qs({ market: marketFilter })}`);
  const [form, setForm] = useState<(ItemForm & { initial: string }) | null>(null);
  const shown = useSticky(form);
  const stalls = useApi<{ stalls: any[] }>(shown?.market_id ? `/admin/stalls?market=${shown.market_id}` : null);
  // Every listing, to show which stalls already sell the chosen dish.
  const everything = useApi<{ menuItems: any[] }>(form && !form.id ? '/admin/menu-items' : null);
  const a = useAction();
  const scope = `${marketFilter}|${statusFilter}|${search.trim().toLowerCase()}`;
  const all = list.data?.menuItems ?? [];
  const q = search.trim().toLowerCase();
  const visible = all.filter((mi) => matchesStatus(mi, statusFilter) && (!q || `${mi.dish_name} ${mi.stall_name} ${mi.display_name ?? ''}`.toLowerCase().includes(q)));
  const rows = useRowMotion(visible.map((mi) => mi.menu_item_id), scope);
  const removal = useRemoval(list.reload, rows);

  const open = (mi?: any) => {
    a.reset();
    const values: ItemForm = mi
      ? { id: mi.menu_item_id, market_id: String(mi.market_id), stall_id: String(mi.stall_id), dish_id: String(mi.dish_id), price_ntd: String(mi.price_ntd), status: mi.status }
      : { id: null, market_id: marketFilter, stall_id: '', dish_id: '', price_ntd: '', status: 'published' };
    setForm({ ...values, initial: JSON.stringify(values) });
  };
  const set = (patch: Partial<ItemForm>) => setForm((f) => f && { ...f, ...patch });
  const dirty = (() => {
    if (!form) return false;
    const { initial, ...current } = form;
    return JSON.stringify(current) !== initial;
  })();

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const id = form.id;
    void a.run(
      () =>
        id
          ? api(`/admin/menu-items/${id}`, { method: 'PUT', body: { price_ntd: form.price_ntd, status: form.status } })
          : api('/admin/menu-items', { method: 'POST', body: { stall_id: form.stall_id, dish_id: form.dish_id, price_ntd: form.price_ntd } }),
      id ? 'Listing updated.' : 'Menu item created.',
      () => {
        setForm(null);
        if (id) rows.flash(id);
        list.reload();
      },
      'toast',
    );
  };

  const counts = Object.fromEntries(ITEM_STATUS_FILTERS.map(([v]) => [v, all.filter((mi) => matchesStatus(mi, v)).length]));
  const chosenDish = dishes.data?.dishes.find((d) => String(d.dish_id) === shown?.dish_id);
  const sellers = shown?.dish_id ? (everything.data?.menuItems ?? []).filter((mi) => String(mi.dish_id) === shown.dish_id) : [];

  return (
    <Section
      title="Menu items & prices"
      description="A menu item is one stall selling one dish at its own price. Only the price and visibility can be edited here, so existing reviews stay attached to the right food. Items you add are published straight away."
      action={
        <button className="btn btn-primary" onClick={() => open()}>
          <Plus size={16} aria-hidden="true" /> Add menu item
        </button>
      }
    >
      <div className="mb-2 grid grid-cols-1 gap-3">
        <MarketFilter markets={markets.data?.markets} value={marketFilter} onChange={setMarketFilter} counts={false} />
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            label="Filter by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={ITEM_STATUS_FILTERS.map(([v, label]) => ({ value: v, label, count: list.data ? counts[v] : null }))}
          />
          <label className="chips-search mt-0 min-w-56 flex-1 sm:max-w-xs">
            <Search size={16} aria-hidden="true" />
            <input type="search" placeholder="Find a dish or stall" aria-label="Find a dish or stall" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>
        {list.data && (
          <p className="text-sm text-muted" aria-live="polite">
            Showing <AnimatedNumber value={visible.length} className="font-semibold text-fg" /> of {all.length} listings
          </p>
        )}
      </div>
      <StatusMessage kind={removal.problem?.kind ?? null}>{removal.problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton rows={8} />
      ) : visible.length === 0 ? (
        <p className="anim-fade-up rounded-xl bg-raised p-4 text-muted">No listings match these filters.</p>
      ) : (
        <div className={list.loading ? 'cascade-waiting' : ''}>
          <Table head={['ID', 'Dish', 'Stall', 'Price', 'Status', 'Photos', 'Reviews', '']} scope={scope}>
            {visible.map((mi, i) => (
              <tr key={mi.menu_item_id} className={rows.rowClass(mi.menu_item_id)} style={rowIndex(i)}>
                <td className="tabular px-4 py-2.5 text-muted">{mi.menu_item_id}</td>
                <td className="px-4 py-2.5">
                  <span className="flex items-center gap-3 font-semibold">
                    <DishMark illustrationKey={mi.illustration_key} category={mi.category} />
                    <span>
                      {mi.display_name || mi.dish_name}
                      {mi.display_name && mi.display_name !== mi.dish_name && <span className="block text-xs font-normal text-muted">{mi.dish_name}</span>}
                    </span>
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  {mi.stall_name}
                  <span className="block text-xs text-muted">{shortMarket(mi.market_name)}</span>
                </td>
                <td className="tabular px-4 py-2.5">{formatNT(mi.price_ntd)}</td>
                <td className="px-4 py-2.5">
                  <span className="flex flex-wrap gap-1">
                    <span className={`chip ${mi.status === 'published' ? 'chip-accent' : ''}`}>{mi.status}</span>
                    {mi.status === 'published' && !mi.is_available && <span className="chip chip-warning">sold out</span>}
                    {mi.stall_status !== 'approved' && <span className="chip chip-danger">stall {mi.stall_status}</span>}
                  </span>
                </td>
                <td className="tabular px-4 py-2.5">{mi.image_count}</td>
                <td className="tabular px-4 py-2.5">{mi.review_count}</td>
                <RowActions
                  label={`${mi.dish_name} at ${mi.stall_name}`}
                  onEdit={() => open(mi)}
                  onDelete={() => removal.ask({ id: mi.menu_item_id, label: `${mi.dish_name} at ${mi.stall_name}`, url: `/admin/menu-items/${mi.menu_item_id}` })}
                />
              </tr>
            ))}
          </Table>
        </div>
      )}
      <EditSheet
        open={!!form}
        title={shown?.id ? 'Edit listing' : 'New menu item'}
        dirty={dirty}
        onClose={() => setForm(null)}
        status={a.status}
        wide={!shown?.id}
        footer={<SheetActions formId="item-form" busy={a.busy} label={shown?.id ? 'Save listing' : 'Add menu item'} />}
      >
        {shown && (
          <form id="item-form" onSubmit={save} className="grid grid-cols-1 gap-5" noValidate>
            {!shown.id ? (
              <>
                {markets.data ? (
                  <SegmentedControl
                    label="1. Market"
                    hideLabel={false}
                    value={shown.market_id}
                    onChange={(v) => set({ market_id: v, stall_id: '' })}
                    options={markets.data.markets.map((m) => ({ value: String(m.market_id), label: shortMarket(m.name), ariaLabel: m.name }))}
                  />
                ) : (
                  <Skeleton className="h-12 w-80 rounded-full" />
                )}
                <AnimatedHeight>
                  {shown.market_id ? (
                    <div key={shown.market_id} className="swap-in">
                      <Pick
                        id="mi-stall"
                        label="2. Stall *"
                        loading={!stalls.data}
                        searchable={(stalls.data?.stalls.length ?? 0) > 8}
                        value={shown.stall_id}
                        onChange={(v) => set({ stall_id: v })}
                        error={err(a.fieldErrors, 'stall_id')}
                        options={(stalls.data?.stalls ?? []).map((s) => ({ value: String(s.stall_id), label: s.stall_name }))}
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-muted">Pick a market to see its stalls.</p>
                  )}
                </AnimatedHeight>
                <Pick
                  id="mi-dish"
                  label="3. Dish *"
                  searchable
                  loading={!dishes.data}
                  value={shown.dish_id}
                  onChange={(v) => set({ dish_id: v })}
                  error={err(a.fieldErrors, 'dish_id')}
                  options={(dishes.data?.dishes ?? []).map((d) => ({
                    value: String(d.dish_id),
                    label: d.dish_name,
                    thumb: d.illustration_key ? posterUrl(d.illustration_key) : categoryEmblemUrl(d.category),
                    detail: categoryLabel(d.category),
                  }))}
                />
                <AnimatedHeight>
                  {chosenDish && (
                    <div key={chosenDish.dish_id} className="swap-in rounded-[16px] border border-line bg-raised p-4">
                      <div className="flex items-center gap-3">
                        <DishMark illustrationKey={chosenDish.illustration_key} category={chosenDish.category} />
                        <p className="font-semibold">{sellers.length ? `Already sold at ${sellers.length} stall${sellers.length === 1 ? '' : 's'}` : 'No stall sells this dish yet'}</p>
                      </div>
                      {!everything.data ? (
                        <Skeleton className="mt-3 h-16 rounded-xl" />
                      ) : (
                        sellers.length > 0 && (
                          <ul className="stagger mt-3 grid gap-2 sm:grid-cols-2">
                            {sellers.slice(0, 6).map((s, i) => (
                              <li key={s.menu_item_id} className="seller-card" style={rowIndex(i)}>
                                <span className="min-w-0">
                                  <span className="line-clamp-2 leading-snug font-semibold">{s.stall_name}</span>
                                  <span className="block text-xs text-muted">{shortMarket(s.market_name)}</span>
                                </span>
                                <span className="price-tag">{formatNT(s.price_ntd)}</span>
                              </li>
                            ))}
                          </ul>
                        )
                      )}
                    </div>
                  )}
                </AnimatedHeight>
              </>
            ) : null}
            <Field id="mi-price" label="Price (NT$) *" error={err(a.fieldErrors, 'price_ntd')} hint="Whole number above 0.">
              <input id="mi-price" className="input tabular" type="number" min={1} step={1} inputMode="numeric" value={shown.price_ntd} onChange={(e) => set({ price_ntd: e.target.value })} />
            </Field>
            {shown.id && (
              <div>
                <SegmentedControl
                  label="Visibility"
                  hideLabel={false}
                  value={shown.status}
                  onChange={(v) => set({ status: v })}
                  options={[
                    { value: 'published', label: 'Published' },
                    { value: 'draft', label: 'Draft (hidden)' },
                    { value: 'archived', label: 'Archived (hidden)' },
                  ]}
                />
                {err(a.fieldErrors, 'status') && <p className="field-error">{err(a.fieldErrors, 'status')}</p>}
              </div>
            )}
          </form>
        )}
      </EditSheet>
      <RemoveFlow {...removal.flow} />
    </Section>
  );
}

/* ---------------------------------------------------------------- reviews */
function ReviewsAdmin() {
  const markets = useApi<{ markets: any[] }>('/admin/markets');
  const [f, setF] = useState({ q: '', market: '', rating: '', page: 1 });
  const [query, setQuery] = useState('');
  const typed = useDebounced(query.trim());
  useEffect(() => setF((x) => (x.q === typed ? x : { ...x, q: typed, page: 1 })), [typed]);
  const list = useApi<{ reviews: any[]; total: number; pageSize: number }>(`/admin/reviews${qs(f)}`);
  const later = useLaterToast();
  const [target, setTarget] = useState<Target | null>(null);
  const [problem, setProblem] = useState<Status>(null);

  // After deleting the last review on the last page, go to the page that still has reviews.
  useEffect(() => {
    const d = list.data;
    if (!d || d.reviews.length > 0 || f.page <= 1) return;
    const last = Math.max(1, Math.ceil(d.total / d.pageSize));
    if (last < f.page) setF((x) => ({ ...x, page: last }));
  }, [list.data, f.page]);

  const scope = JSON.stringify(f);
  return (
    <Section title="Review moderation" description="Search, check the context, and delete inappropriate reviews. There is no hidden/pending state: that would need a schema extension.">
      <form
        className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,240px)] lg:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          setF({ ...f, q: query.trim(), page: 1 });
        }}
      >
        <label>
          <span className="field-label">Search comment, nickname, dish, or stall</span>
          <span className="chips-search mt-0">
            <Search size={16} aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </span>
        </label>
        <Dropdown
          id="rv-market"
          label="Market"
          size="compact"
          value={f.market}
          onChange={(v) => setF({ ...f, market: v, page: 1 })}
          status={markets.data ? 'ready' : 'loading'}
          options={[
            { value: '', label: 'All markets', thumb: posterUrl('market-all') },
            ...(markets.data?.markets ?? []).map((m) => ({ value: String(m.market_id), label: shortMarket(m.name), thumb: posterUrl(`market-${marketArt(m.name)}`) })),
          ]}
        />
        <SegmentedControl
          className="lg:col-span-2"
          label="Rating"
          value={f.rating}
          onChange={(v) => setF({ ...f, rating: v, page: 1 })}
          options={[{ value: '', label: 'Any rating' }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ★`, ariaLabel: `${n} star${n === 1 ? '' : 's'}` }))]}
        />
      </form>
      <StatusMessage kind={problem?.kind ?? null}>{problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <CardListSkeleton count={4} height="h-36" />
      ) : list.data.reviews.length === 0 ? (
        <p className="anim-fade-up rounded-xl bg-raised p-4 text-muted">No reviews match.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            <AnimatedNumber value={list.data.total} className="font-semibold text-fg" /> review{list.data.total === 1 ? '' : 's'}
          </p>
          <ul key={scope} className={`relative space-y-3 ${list.loading ? 'cascade-waiting' : ''}`}>
            <AnimatePresence mode="popLayout">
              {list.data.reviews.map((r, i) => (
                <motion.li
                  key={r.review_id}
                  layout="position"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: DUR.reveal, ease: EASE, delay: Math.min(i, 10) * DUR.stagger } }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: DUR.feedback, ease: EASE_IN } }}
                  transition={MOTION.layout}
                  className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-muted">
                      #{r.review_id} · <span className="font-semibold text-fg">{r.nickname}</span> (user #{r.user_id}) · {formatDate(r.created_at)}
                    </p>
                    <p className="mt-0.5">
                      <Link className="link" to={`/menu-items/${r.menu_item_id}`}>
                        {r.dish_name} at {r.stall_name}
                      </Link>{' '}
                      <span className="text-sm text-muted">· {r.market_name}</span>
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <Stars value={r.rating} size={14} /> <span className="text-sm font-semibold">{r.rating}/5</span>
                    </div>
                    <p className="mt-1 text-[0.95rem] break-words">{r.comment ?? <em className="text-muted">No comment</em>}</p>
                  </div>
                  <button
                    className="btn btn-secondary btn-sm btn-danger-quiet shrink-0"
                    onClick={() => setTarget({ id: r.review_id, label: `review #${r.review_id}`, url: `/admin/reviews/${r.review_id}` })}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Delete<span className="sr-only"> review #{r.review_id}</span>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <Pagination page={f.page} total={list.data.total} pageSize={list.data.pageSize} onPage={(p) => setF({ ...f, page: p })} />
        </>
      )}
      <RemoveFlow
        target={target}
        onClose={() => setTarget(null)}
        onDone={(ok, message) => {
          if (!ok) return setProblem({ kind: 'error', text: message });
          setProblem(null);
          later(message);
          list.reload();
        }}
      />
    </Section>
  );
}

/* ------------------------------------------------------------------ users */
/**
 * The three account types, with the icons the sign-in page uses. The icon's
 * tint tells the roles apart at a glance down the table (CSS `.role-ico-*`),
 * and each one says in a line what it can do.
 */
const roleIcon = (role: string, Icon: typeof UserRound) => (
  <span className={`role-ico role-ico-${role}`}>
    <Icon size={17} strokeWidth={2.2} />
  </span>
);
const ROLE_OPTIONS: DropdownOption[] = [
  { value: 'user', label: 'User', hint: 'Plans snacks and writes reviews', icon: roleIcon('user', UserRound) },
  { value: 'owner', label: 'Stall Owner', hint: 'Manages stalls and menus', icon: roleIcon('owner', Store) },
  { value: 'admin', label: 'Admin', hint: 'Full access to this admin area', icon: roleIcon('admin', ShieldCheck) },
];

/**
 * An email that moves to its own line as a whole when it doesn't fit after the
 * name, and only when it is longer than the whole line wraps after the "@"
 * (never in the middle of a word).
 */
function EmailText({ email }: { email: string }) {
  const at = email.indexOf('@');
  return (
    <span className="inline-block max-w-full">
      {at < 0 ? (
        email
      ) : (
        <>
          {email.slice(0, at + 1)}
          <wbr />
          {email.slice(at + 1)}
        </>
      )}
    </span>
  );
}

function UsersAdmin() {
  const { user: me, refresh } = useAuth();
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim());
  const list = useApi<{ users: any[] }>(`/admin/users${qs({ q: query })}`);
  const busy = useRowBusy();
  const later = useLaterToast();
  const [problem, setProblem] = useState<Status>(null);
  // The role you just picked stays in the box while it saves, instead of snapping back.
  const [pendingRole, setPendingRole] = useState<Record<number, string>>({});
  const rows = useRowMotion(list.data?.users.map((u) => u.user_id), query);

  useEffect(() => {
    const users = list.data?.users;
    if (!users) return;
    setPendingRole((p) => {
      const next = { ...p };
      let changed = false;
      for (const u of users)
        if (next[u.user_id] === u.role) {
          delete next[u.user_id];
          changed = true;
        }
      return changed ? next : p;
    });
  }, [list.data]);

  const update = (u: any, body: object, message: string, onFail?: () => void) =>
    busy.track(u.user_id, async () => {
      try {
        await api(`/admin/users/${u.user_id}`, { method: 'PATCH', body });
        setProblem(null);
        rows.flash(u.user_id);
        later(message);
        list.reload();
        if (u.user_id === me?.user_id) void refresh();
      } catch (e) {
        onFail?.();
        setProblem({ kind: 'error', text: (e as ApiError).message });
      }
    });

  const changeRole = (u: any, role: string) => {
    setPendingRole((p) => ({ ...p, [u.user_id]: role }));
    void update(u, { role }, `Role updated for ${u.nickname}.`, () =>
      setPendingRole((p) => {
        const next = { ...p };
        delete next[u.user_id];
        return next;
      }),
    );
  };

  return (
    <Section title="Accounts" description="Deactivate accounts instead of deleting them, so their reviews stay consistent. Password hashes are never shown.">
      <form
        className="mb-5 max-w-lg"
        onSubmit={(e) => e.preventDefault()}
        role="search"
        aria-label="Search accounts"
      >
        <label className="chips-search mt-0">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search users</span>
          <input type="search" placeholder="Search name, nickname, or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </form>
      <StatusMessage kind={problem?.kind ?? null}>{problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className={list.loading ? 'cascade-waiting' : ''}>
          <Table head={['ID', 'Account', 'Reviews', 'Role', 'Status', '']} scope={query}>
            {list.data.users.map((u, i) => {
              const rowBusy = busy.isBusy(u.user_id);
              const role = pendingRole[u.user_id] ?? u.role;
              return (
                <tr key={u.user_id} className={`${u.is_active ? '' : 'bg-raised/50 text-muted'} ${rows.rowClass(u.user_id)}`} style={rowIndex(i)} aria-busy={rowBusy || undefined}>
                  <td className="tabular px-4 py-2.5">{u.user_id}</td>
                  {/* Nickname, name and email in one cell, so the email reads on one line instead of a letter column. */}
                  <td className="min-w-[13rem] px-4 py-2.5">
                    <span className="flex items-center gap-3">
                      <Avatar name={u.nickname} size={36} className={u.is_active ? '' : 'opacity-50 grayscale'} />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-x-2 font-semibold [overflow-wrap:anywhere]">
                          {u.nickname}
                          {u.user_id === me?.user_id && <span className="chip chip-accent">You</span>}
                        </span>
                        <span className="block text-sm text-muted [overflow-wrap:anywhere]">
                          {u.first_name} {u.last_name} · <EmailText email={u.email} />
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="tabular px-4 py-2.5">{u.review_count}</td>
                  <td className="px-4 py-2">
                    {/* The list floats over the page, so the table's sideways scroll never cuts it off. */}
                    <Dropdown
                      id={`role-${u.user_id}`}
                      label={`Role for ${u.nickname}`}
                      hideLabel
                      size="compact"
                      options={ROLE_OPTIONS}
                      value={role}
                      onChange={(v) => changeRole(u, v)}
                      busy={rowBusy}
                      floating
                      className="role-pick"
                      popupClassName="role-pick-list"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <span key={String(u.is_active)} className={`chip anim-pop ${u.is_active ? 'chip-accent' : ''}`}>
                      {u.is_active ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      className="btn btn-secondary btn-sm"
                      disabled={rowBusy}
                      onClick={() => void update(u, { is_active: !u.is_active }, `${u.nickname} ${u.is_active ? 'deactivated' : 'reactivated'}.`)}
                    >
                      {rowBusy ? 'Saving…' : u.is_active ? 'Deactivate' : 'Reactivate'}
                      <span className="sr-only"> {u.nickname}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </Table>
        </div>
      )}
    </Section>
  );
}

/* ----------------------------------------------------------- applications */
type StallStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'suspended';
const STALL_STATUS_LABEL: Record<StallStatus, [string, string]> = {
  draft: ['Draft', ''],
  pending: ['Pending review', 'chip-warning'],
  approved: ['Approved', 'chip-accent'],
  rejected: ['Rejected', 'chip-danger'],
  suspended: ['Suspended', 'chip-danger'],
};

function StallStatusChip({ status }: { status: StallStatus }) {
  const [label, chip] = STALL_STATUS_LABEL[status] ?? [status, ''];
  return <span className={`chip ${chip}`}>{label}</span>;
}

const DECISION_LABEL = { approve: 'Approve', reject: 'Reject', suspend: 'Suspend', restore: 'Restore' } as const;
type Decision = keyof typeof DECISION_LABEL;
const DECISIONS_FOR: Record<StallStatus, Decision[]> = {
  draft: [],
  pending: ['approve', 'reject'],
  approved: ['suspend'],
  rejected: [],
  suspended: ['restore'],
};

function ApplicationDetail({ stallId, onChanged }: { stallId: number; onChanged: () => void }) {
  const { user } = useAuth();
  const { data, error, reload } = useApi<{ stall: any; history: any[]; items: any[] }>(`/admin/applications/${stallId}`);
  const [decision, setDecision] = useState<Decision | ''>('');
  const [reason, setReason] = useState('');
  const a = useAction();
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data)
    return (
      <div role="status" aria-label="Loading" className="grid gap-3">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-64 rounded-[16px]" />
      </div>
    );
  const s = data.stall;
  const ownStall = s.owner_user_id === user?.user_id;
  const needsReason = decision === 'reject' || decision === 'suspend';

  const decide = (e: FormEvent) => {
    e.preventDefault();
    if (!decision) return;
    void a.run(
      () => api(`/admin/stalls/${stallId}/decision`, { method: 'POST', body: { action: decision, reason } }),
      `${s.stall_name}: ${DECISION_LABEL[decision].toLowerCase()} recorded.`,
      () => {
        setDecision('');
        setReason('');
        reload();
        onChanged();
      },
    );
  };

  const row = (label: string, value: ReactNode) => (
    <div className="grid grid-cols-[130px_1fr] gap-3 py-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{value ?? <span className="text-muted">—</span>}</dd>
    </div>
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl">{s.stall_name}</h2>
        <span key={s.status} className="anim-pop">
          <StallStatusChip status={s.status} />
        </span>
      </div>
      <dl className="divide-y divide-line text-[0.95rem]">
        {row('Market', s.market_name)}
        {row('Location note', s.location_note)}
        {row('Description', s.description)}
        {row('Public phone', s.public_phone)}
        {row('Public email', s.public_email)}
        {row('Applicant', s.applicant_name)}
        {row('Applicant phone', s.applicant_phone)}
        {row('Owner account', s.owner_nickname ? `${s.owner_first_name ?? ''} ${s.owner_last_name ?? ''} (${s.owner_nickname}) · ${s.owner_email}` : null)}
        {row('Submitted', s.submitted_at ? formatDate(s.submitted_at) : null)}
        {row('Last decision', s.decided_at ? `${formatDate(s.decided_at)}${s.decision_reason ? ` · ${s.decision_reason}` : ''}` : null)}
      </dl>

      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {ownStall ? (
        <p className="rounded-xl bg-warning-soft p-4 text-sm">You own this stall, so another administrator has to review it.</p>
      ) : DECISIONS_FOR[s.status as StallStatus]?.length ? (
        <form onSubmit={decide} className="rounded-[16px] border border-line bg-raised p-4" noValidate>
          <SegmentedControl
            label="Decision"
            hideLabel={false}
            value={decision}
            onChange={(v) => setDecision(v as Decision)}
            options={DECISIONS_FOR[s.status as StallStatus].map((d) => ({ value: d, label: DECISION_LABEL[d] }))}
          />
          <AnimatedHeight>
            {decision && (
              <div key={decision} className="swap-in pt-4">
                <Field
                  id="decision-reason"
                  label={needsReason ? 'Reason for the owner *' : 'Note for the owner (optional)'}
                  error={err(a.fieldErrors, 'reason')}
                  hint={needsReason ? 'The owner sees this note and can fix the application.' : undefined}
                >
                  <textarea id="decision-reason" className="input min-h-20" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
                <button className={`btn mt-3 ${decision === 'approve' || decision === 'restore' ? 'btn-primary' : 'btn-danger'}`} disabled={a.busy}>
                  {a.busy ? 'Saving…' : `${DECISION_LABEL[decision]} ${s.stall_name}`}
                </button>
              </div>
            )}
          </AnimatedHeight>
        </form>
      ) : (
        <p className="text-sm text-muted">No decision is available while the stall is {String(s.status)}.</p>
      )}

      {data.items.length > 0 && (
        <section>
          <h3 className="text-lg font-bold">Listings ({data.items.length})</h3>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line text-sm">
            {data.items.map((i) => (
              <li key={i.menu_item_id} className="flex justify-between gap-3 px-3 py-2">
                <span>{i.item_name}</span>
                <span className="text-muted">
                  {formatNT(i.price_ntd)} · {i.status}
                  {i.status === 'published' && !i.is_available ? ' · sold out' : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="text-lg font-bold">History</h3>
        <ol className="stagger mt-2 space-y-2 text-sm">
          {data.history.map((h, i) => (
            <li key={h.history_id} className="rounded-xl border border-line p-3" style={rowIndex(i)}>
              <p>
                <strong>
                  {h.from_status ? `${h.from_status} → ` : ''}
                  {h.to_status}
                </strong>{' '}
                · {h.actor} ({h.actor_role}) · {formatDate(h.created_at)}
              </p>
              {h.reason && <p className="mt-1 text-muted">{h.reason}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

const APP_FILTERS = ['pending', 'approved', 'rejected', 'suspended', 'draft', 'all'] as const;

function ApplicationsAdmin() {
  const [status, setStatus] = useState<string>('pending');
  const list = useApi<{ applications: any[] }>(`/admin/applications${qs({ status })}`);
  const [open, setOpen] = useState<number | null>(null);
  const shown = useSticky(open);
  const { counts, refresh } = useContext(CountsContext);
  const rows = useRowMotion(list.data?.applications.map((s) => s.stall_id), status);
  return (
    <Section title="Stall applications" description="Stall Owners apply to list a stall. Approve to publish it, or reject with a note they can act on. You cannot review a stall you own.">
      <SegmentedControl
        className="mb-4"
        label="Show applications by status"
        value={status}
        onChange={(v) => {
          setStatus(v);
          setOpen(null);
        }}
        options={APP_FILTERS.map((s) => ({
          value: s,
          label: s === 'pending' ? 'Pending review' : s.charAt(0).toUpperCase() + s.slice(1),
          count: s === 'pending' ? counts?.pending_applications ?? null : null,
        }))}
      />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton rows={4} />
      ) : list.data.applications.length === 0 ? (
        <p className="anim-fade-up rounded-xl bg-raised p-4 text-muted">Nothing here right now.</p>
      ) : (
        <div className={list.loading ? 'cascade-waiting' : ''}>
          <Table head={['Stall', 'Market', 'Owner', 'Status', 'Submitted', '']} scope={status}>
            {list.data.applications.map((s, i) => (
              <tr key={s.stall_id} className={rows.rowClass(s.stall_id)} style={rowIndex(i)}>
                <td className="px-4 py-2.5 font-semibold">{s.stall_name}</td>
                <td className="px-4 py-2.5">{shortMarket(s.market_name)}</td>
                <td className="px-4 py-2.5 text-muted">{s.owner_nickname}</td>
                <td className="px-4 py-2.5">
                  <StallStatusChip status={s.status} />
                </td>
                <td className="px-4 py-2.5 text-muted">{s.submitted_at ? formatDate(s.submitted_at) : '—'}</td>
                <td className="px-4 py-2.5 text-right">
                  <button className="btn btn-secondary btn-sm" onClick={() => setOpen(s.stall_id)}>
                    {s.status === 'pending' ? 'Review' : 'Open'}
                    <span className="sr-only"> {s.stall_name}</span>
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        </div>
      )}
      <EditSheet open={open !== null} title="Application" onClose={() => setOpen(null)} wide>
        {shown !== null && (
          <ApplicationDetail
            key={shown}
            stallId={shown}
            onChanged={() => {
              rows.flash(shown);
              list.reload();
              refresh();
            }}
          />
        )}
      </EditSheet>
    </Section>
  );
}

/* ------------------------------------------------------------ invitations */
const EXPIRY_CHOICES = [
  ['24', '1 day'],
  ['72', '3 days'],
  ['168', '7 days'],
  ['336', '14 days'],
] as const;

function InvitationsAdmin() {
  const list = useApi<{ invitations: any[] }>('/admin/invitations');
  const [email, setEmail] = useState('');
  const [hours, setHours] = useState('72');
  const [created, setCreated] = useState<{ id: number; code: string; hours: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const a = useAction();
  const rows = useRowMotion(list.data?.invitations.map((i) => i.invitation_id));
  const removal = useRemoval(list.reload, rows);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(t);
  }, [copied]);

  const create = (e: FormEvent) => {
    e.preventDefault();
    setCreated(null);
    setCopied(false);
    void a.run(
      () => api<{ invitation_id: number; code: string; expires_in_hours: number }>('/admin/invitations', { method: 'POST', body: { email, expires_in_hours: hours } }),
      'Invitation created. Copy the code now — it is not shown again.',
      (result) => {
        setCreated({ id: result.invitation_id, code: result.code, hours: result.expires_in_hours });
        setEmail('');
        list.reload();
      },
    );
  };

  const copy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const stateOf = (i: any) => (i.used_at ? ['Used', 'chip-accent'] : i.expired ? ['Expired', ''] : ['Active', 'chip-warning']);

  return (
    <Section title="Admin invitations" description="New administrators register with a single-use invitation code. Only a hash of each code is stored, so a code is shown once, right after you create it.">
      <form onSubmit={create} className="card mb-6 grid grid-cols-1 gap-5 p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end" noValidate>
        <Field id="inv-email" label="For (optional)" error={err(a.fieldErrors, 'email')} hint="A note for your records. The code works for any email address.">
          <input id="inv-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
        </Field>
        <div className="md:pb-7">
          <SegmentedControl label="Expires after" hideLabel={false} value={hours} onChange={setHours} options={EXPIRY_CHOICES.map(([v, label]) => ({ value: v, label }))} />
          {err(a.fieldErrors, 'expires_in_hours') && <p className="field-error">{err(a.fieldErrors, 'expires_in_hours')}</p>}
        </div>
        <div className="md:col-span-2">
          <button className="btn btn-primary" disabled={a.busy}>
            <KeyRound size={16} aria-hidden="true" /> {a.busy ? 'Creating…' : 'Create code'}
          </button>
        </div>
      </form>
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {created && (
        <div key={created.code} className="anim-flip mt-4 mb-6 flex flex-wrap items-center gap-3 rounded-[16px] border border-accent bg-accent-soft p-4">
          <code className="rounded-lg bg-surface px-3 py-2 font-mono text-lg font-bold tracking-wide break-all">{created.code}</code>
          <button type="button" className={`btn btn-sm ${copied ? 'btn-primary' : 'btn-secondary'}`} onClick={() => void copy()} aria-live="polite">
            <span key={String(copied)} className="anim-pop inline-flex items-center gap-1.5">
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {copied ? 'Copied' : 'Copy code'}
            </span>
          </button>
          <span className="text-sm text-muted">Single use · expires in {created.hours} hours</span>
        </div>
      )}
      <StatusMessage kind={removal.problem?.kind ?? null}>{removal.problem?.text}</StatusMessage>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <TableSkeleton rows={4} />
      ) : list.data.invitations.length === 0 ? (
        <p className="anim-fade-up rounded-xl bg-raised p-4 text-muted">No invitations yet.</p>
      ) : (
        <Table head={['For', 'Created', 'Expires', 'Status', '']}>
          {list.data.invitations.map((i, n) => {
            const [label, chip] = stateOf(i);
            return (
              <tr key={i.invitation_id} className={rows.rowClass(i.invitation_id)} style={rowIndex(n)}>
                <td className="px-4 py-2.5">{i.email ?? <span className="text-muted">anyone</span>}</td>
                <td className="px-4 py-2.5 text-muted">
                  {formatDate(i.created_at)} by {i.created_by_nickname}
                </td>
                <td className="px-4 py-2.5 text-muted">{formatDate(i.expires_at)}</td>
                <td className="px-4 py-2.5">
                  <span className={`chip ${chip}`}>{label}</span>
                  {i.used_by_nickname && <span className="ml-2 text-sm text-muted">by {i.used_by_nickname}</span>}
                </td>
                {!i.used_at ? (
                  <RowActions
                    label={`invitation${i.email ? ` for ${i.email}` : ''}`}
                    deleteLabel="Revoke"
                    onDelete={() => removal.ask({ id: i.invitation_id, label: 'this invitation', url: `/admin/invitations/${i.invitation_id}` })}
                  />
                ) : (
                  <td />
                )}
              </tr>
            );
          })}
        </Table>
      )}
      <RemoveFlow
        {...removal.flow}
        verb="Revoke"
        onDone={(ok, message, t) => {
          removal.flow.onDone(ok, message, t);
          // The code on screen stops working, so take it away.
          if (ok && created?.id === t.id) {
            setCreated(null);
            a.setStatus(null);
          }
        }}
      />
    </Section>
  );
}

/* -------------------------------------------------------------------- app */
const ADMIN_NAV = [
  ['', 'Overview'],
  ['applications', 'Applications'],
  ['markets', 'Markets'],
  ['stalls', 'Stalls'],
  ['dishes', 'Dishes'],
  ['ingredients', 'Ingredients'],
  ['menu-items', 'Menu items'],
  ['reviews', 'Reviews'],
  ['users', 'Accounts'],
  ['invitations', 'Admin invites'],
] as const;

export default function AdminApp() {
  const { user, ready } = useAuth();
  const isAdmin = user?.role === 'admin';
  const summary = useApi<{ counts: Record<string, number> }>(isAdmin ? '/admin/summary' : null);
  if (!ready)
    return (
      <div className="container-page py-16">
        <Skeleton className="h-64" />
      </div>
    );
  if (!user) return <Navigate to="/signin?next=%2Fadmin" replace />;
  if (!isAdmin)
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-4xl" tabIndex={-1} data-page-heading>
          Administrators only
        </h1>
        <p className="mt-3 text-muted">Your account does not have access to this area.</p>
      </div>
    );

  const pending = summary.data?.counts.pending_applications ?? null;
  const tabs: TabNavItem[] = ADMIN_NAV.map(([path, label]) => ({
    to: path ? `/admin/${path}` : '/admin',
    label,
    end: path === '',
    badge: path === 'applications' ? pending : null,
    badgeLabel: path === 'applications' && pending ? `${pending} waiting for review` : undefined,
  }));

  return (
    <CountsContext.Provider value={{ counts: summary.data?.counts ?? null, refresh: summary.reload }}>
      <div className="container-page grid gap-8 py-8 lg:grid-cols-[210px_1fr]">
        <TabNav id="admin-nav" label="Admin" title="Admin" items={tabs} />
        <div className="min-w-0">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="applications" element={<ApplicationsAdmin />} />
            <Route path="markets" element={<MarketsAdmin />} />
            <Route path="stalls" element={<StallsAdmin />} />
            <Route path="dishes" element={<DishesAdmin />} />
            <Route path="ingredients" element={<IngredientsAdmin />} />
            <Route path="menu-items" element={<MenuItemsAdmin />} />
            <Route path="reviews" element={<ReviewsAdmin />} />
            <Route path="users" element={<UsersAdmin />} />
            <Route path="invitations" element={<InvitationsAdmin />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </div>
    </CountsContext.Provider>
  );
}
