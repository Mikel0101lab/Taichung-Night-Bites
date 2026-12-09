/**
 * Administration. Loaded as a separate chunk. Every action here is
 * also checked by the server (requireAdmin); this UI is convenience,
 * not security.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog, ErrorState, Field, Pagination, Skeleton, Stars, StatusMessage, useSubmitGuard } from '../../components/ui';
import { ApiError, api, qs } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { CATEGORIES } from '../../lib/types';
import { categoryLabel, formatDate, formatNT } from '../../lib/format';

/* ---------------------------------------------------------------- helpers */
type Status = { kind: 'success' | 'error'; text: string } | null;

function useAction() {
  const [status, setStatus] = useState<Status>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard();
  const run = (fn: () => Promise<unknown>, success: string, after?: () => void) =>
    guard(async () => {
      setBusy(true);
      setStatus(null);
      setFieldErrors({});
      try {
        await fn();
        setStatus({ kind: 'success', text: success });
        after?.();
      } catch (e) {
        const err = e as ApiError;
        setFieldErrors(err.fields ?? {});
        setStatus({ kind: 'error', text: err.message });
      } finally {
        setBusy(false);
      }
    });
  return { status, setStatus, fieldErrors, busy, run };
}

function Section({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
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

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-[16px] border border-line bg-surface">
      <table className="w-full min-w-[640px] text-left text-[0.93rem]">
        <thead className="border-b border-line bg-paper-deep/60 text-sm text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

function RowActions({ onEdit, onDelete, label }: { onEdit?: () => void; onDelete?: () => void; label: string }) {
  return (
    <td className="px-4 py-2.5 text-right whitespace-nowrap">
      {onEdit && (
        <button className="btn btn-secondary btn-sm" onClick={onEdit}>
          <Pencil size={14} aria-hidden="true" /> Edit<span className="sr-only"> {label}</span>
        </button>
      )}
      {onDelete && (
        <button className="btn btn-sm ml-2 text-[#9b1c1c] hover:bg-[#fdecea]" onClick={onDelete}>
          <Trash2 size={14} aria-hidden="true" /> Delete<span className="sr-only"> {label}</span>
        </button>
      )}
    </td>
  );
}

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="card mb-6 border-ink p-5 md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-2xl">{title}</h2>
        <button className="btn btn-secondary btn-sm" onClick={onClose}>
          Close
        </button>
      </div>
      {children}
    </div>
  );
}

function DeleteFlow({ target, onClose, onDone }: { target: { label: string; url: string } | null; onClose: () => void; onDone: (status: Status) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <ConfirmDialog
      open={!!target}
      onOpenChange={(o) => !o && onClose()}
      title={`Delete ${target?.label ?? ''}?`}
      confirmLabel="Delete"
      busy={busy}
      onConfirm={async () => {
        if (!target) return;
        setBusy(true);
        try {
          await api(target.url, { method: 'DELETE' });
          onDone({ kind: 'success', text: `Deleted ${target.label}.` });
        } catch (e) {
          onDone({ kind: 'error', text: (e as ApiError).message });
        } finally {
          setBusy(false);
          onClose();
        }
      }}
    >
      This cannot be undone. Records that still depend on it will block the deletion, and you will see what to change first.
    </ConfirmDialog>
  );
}

const err = (f: Record<string, string[] | undefined>, k: string) => f[k]?.[0];

/* -------------------------------------------------------------- dashboard */
function Dashboard() {
  const { data, error, reload } = useApi<{ counts: Record<string, number>; recentReviews: any[] }>('/admin/summary');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-64" />;
  const c = data.counts;
  const tiles = [
    ['Markets', c.markets, '/admin/markets'],
    ['Stalls', c.stalls, '/admin/stalls'],
    ['Dishes', c.dishes, '/admin/dishes'],
    ['Ingredients', c.ingredients, '/admin/ingredients'],
    ['Menu items', c.menu_items, '/admin/menu-items'],
    ['Reviews', c.reviews, '/admin/reviews'],
    ['Users', c.users, '/admin/users'],
    ['Active admins', c.active_admins, '/admin/users'],
  ] as const;
  return (
    <Section title="Overview" description="Live counts from the database.">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, n, to]) => (
          <li key={label}>
            <Link to={to} className="card card-interactive block p-4">
              <span className="text-sm text-muted">{label}</span>
              <span className="tabular block font-display text-4xl">{n}</span>
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="mt-10 text-2xl">Latest reviews</h2>
      <ul className="mt-3 divide-y divide-line rounded-[16px] border border-line bg-surface">
        {data.recentReviews.map((r) => (
          <li key={r.review_id} className="px-4 py-3 text-[0.95rem]">
            <span className="font-semibold">{r.nickname}</span> rated <span className="font-semibold">{r.dish_name}</span> at {r.stall_name}{' '}
            <Stars value={r.rating} size={13} /> <span className="text-sm text-muted">· {formatDate(r.created_at)}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------------------------------------------------------------- markets */
const EMPTY_MARKET = {
  name: '', district: '', address: '', latitude: '', longitude: '', description: '',
  open_time: '', close_time: '', open_days: '', transport_info: '', payment_info: '',
};

function MarketsAdmin() {
  const list = useApi<{ markets: any[] }>('/admin/markets');
  const [editing, setEditing] = useState<{ id: number | null; values: typeof EMPTY_MARKET } | null>(null);
  const [del, setDel] = useState<{ label: string; url: string } | null>(null);
  const a = useAction();

  const open = (m?: any) =>
    setEditing({
      id: m?.market_id ?? null,
      values: m
        ? Object.fromEntries(Object.keys(EMPTY_MARKET).map((k) => [k, m[k] === null ? '' : String(k.endsWith('_time') ? m[k].slice(0, 5) : m[k])])) as typeof EMPTY_MARKET
        : { ...EMPTY_MARKET },
    });

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const body = editing.values;
    a.run(
      () => (editing.id ? api(`/admin/markets/${editing.id}`, { method: 'PUT', body }) : api('/admin/markets', { method: 'POST', body })),
      editing.id ? 'Market updated.' : 'Market created.',
      () => {
        setEditing(null);
        list.reload();
      },
    );
  };

  const input = (k: keyof typeof EMPTY_MARKET, label: string, props: Record<string, unknown> = {}) => (
    <Field id={`m-${k}`} label={label} error={err(a.fieldErrors, k)}>
      <input
        id={`m-${k}`}
        className="input"
        value={editing!.values[k]}
        onChange={(e) => setEditing({ ...editing!, values: { ...editing!.values, [k]: e.target.value } })}
        aria-invalid={!!err(a.fieldErrors, k)}
        {...props}
      />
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
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {editing && (
        <Panel title={editing.id ? 'Edit market' : 'New market'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="grid gap-4 md:grid-cols-2" noValidate>
            {input('name', 'Name *', { required: true, maxLength: 60 })}
            {input('district', 'District', { maxLength: 40 })}
            <div className="md:col-span-2">{input('address', 'Address', { maxLength: 150 })}</div>
            {input('latitude', 'Latitude', { inputMode: 'decimal' })}
            {input('longitude', 'Longitude', { inputMode: 'decimal' })}
            {input('open_time', 'Opens (HH:MM)', { type: 'time' })}
            {input('close_time', 'Closes (HH:MM, may be after midnight)', { type: 'time' })}
            {input('open_days', "Open days ('Daily' or e.g. 'Tue,Wed,Sun')", { maxLength: 40 })}
            {input('payment_info', 'Payment info', { maxLength: 120 })}
            <div className="md:col-span-2">{input('transport_info', 'Transport info', { maxLength: 255 })}</div>
            <div className="md:col-span-2">
              <Field id="m-description" label="Description">
                <textarea id="m-description" className="input min-h-24" value={editing.values.description} onChange={(e) => setEditing({ ...editing, values: { ...editing.values, description: e.target.value } })} />
              </Field>
            </div>
            <div className="md:col-span-2">
              <button className="btn btn-primary" disabled={a.busy}>
                {a.busy ? 'Saving…' : 'Save market'}
              </button>
            </div>
          </form>
        </Panel>
      )}
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="h-40" />
      ) : (
        <Table head={['ID', 'Name', 'District', 'Hours', 'Stalls', '']}>
          {list.data.markets.map((m) => (
            <tr key={m.market_id}>
              <td className="tabular px-4 py-2.5 text-muted">{m.market_id}</td>
              <td className="px-4 py-2.5 font-semibold">{m.name}</td>
              <td className="px-4 py-2.5">{m.district ?? '—'}</td>
              <td className="tabular px-4 py-2.5">{m.open_time ? `${m.open_time.slice(0, 5)}–${m.close_time?.slice(0, 5) ?? '?'}` : 'unknown'}</td>
              <td className="tabular px-4 py-2.5">{m.stall_count}</td>
              <RowActions label={m.name} onEdit={() => open(m)} onDelete={() => setDel({ label: m.name, url: `/admin/markets/${m.market_id}` })} />
            </tr>
          ))}
        </Table>
      )}
      <DeleteFlow target={del} onClose={() => setDel(null)} onDone={(s) => { a.setStatus(s); list.reload(); }} />
    </Section>
  );
}

/* ----------------------------------------------------------------- stalls */
function StallsAdmin() {
  const markets = useApi<{ markets: any[] }>('/admin/markets');
  const [filter, setFilter] = useState('');
  const list = useApi<{ stalls: any[] }>(`/admin/stalls${qs({ market: filter })}`);
  const [editing, setEditing] = useState<{ id: number | null; market_id: string; stall_name: string; location_note: string } | null>(null);
  const [del, setDel] = useState<{ label: string; url: string } | null>(null);
  const a = useAction();

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const body = { market_id: editing.market_id, stall_name: editing.stall_name, location_note: editing.location_note };
    a.run(
      () => (editing.id ? api(`/admin/stalls/${editing.id}`, { method: 'PUT', body }) : api('/admin/stalls', { method: 'POST', body })),
      editing.id ? 'Stall updated.' : 'Stall created.',
      () => {
        setEditing(null);
        list.reload();
      },
    );
  };

  return (
    <Section
      title="Stalls"
      description="Every stall belongs to exactly one market."
      action={
        <button className="btn btn-primary" onClick={() => setEditing({ id: null, market_id: filter, stall_name: '', location_note: '' })}>
          <Plus size={16} aria-hidden="true" /> Add stall
        </button>
      }
    >
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {editing && (
        <Panel title={editing.id ? 'Edit stall' : 'New stall'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="grid gap-4 md:grid-cols-3" noValidate>
            <Field id="s-market" label="Market *" error={err(a.fieldErrors, 'market_id')}>
              <select id="s-market" className="input" value={editing.market_id} onChange={(e) => setEditing({ ...editing, market_id: e.target.value })} required>
                <option value="">Choose a market…</option>
                {markets.data?.markets.map((m) => (
                  <option key={m.market_id} value={m.market_id}>
                    {m.name} (#{m.market_id})
                  </option>
                ))}
              </select>
            </Field>
            <Field id="s-name" label="Stall name *" error={err(a.fieldErrors, 'stall_name')}>
              <input id="s-name" className="input" maxLength={80} value={editing.stall_name} onChange={(e) => setEditing({ ...editing, stall_name: e.target.value })} />
            </Field>
            <Field id="s-note" label="Location note" error={err(a.fieldErrors, 'location_note')}>
              <input id="s-note" className="input" maxLength={120} value={editing.location_note} onChange={(e) => setEditing({ ...editing, location_note: e.target.value })} />
            </Field>
            <div className="md:col-span-3">
              <button className="btn btn-primary" disabled={a.busy}>
                {a.busy ? 'Saving…' : 'Save stall'}
              </button>
            </div>
          </form>
        </Panel>
      )}
      <label className="mb-4 flex max-w-xs flex-col">
        <span className="field-label">Filter by market</span>
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All markets</option>
          {markets.data?.markets.map((m) => (
            <option key={m.market_id} value={m.market_id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="h-40" />
      ) : (
        <Table head={['ID', 'Stall', 'Market', 'Location', 'Menu items', '']}>
          {list.data.stalls.map((s) => (
            <tr key={s.stall_id}>
              <td className="tabular px-4 py-2.5 text-muted">{s.stall_id}</td>
              <td className="px-4 py-2.5 font-semibold">{s.stall_name}</td>
              <td className="px-4 py-2.5">{s.market_name}</td>
              <td className="px-4 py-2.5 text-muted">{s.location_note ?? '—'}</td>
              <td className="tabular px-4 py-2.5">{s.menu_item_count}</td>
              <RowActions
                label={s.stall_name}
                onEdit={() => setEditing({ id: s.stall_id, market_id: String(s.market_id), stall_name: s.stall_name, location_note: s.location_note ?? '' })}
                onDelete={() => setDel({ label: s.stall_name, url: `/admin/stalls/${s.stall_id}` })}
              />
            </tr>
          ))}
        </Table>
      )}
      <DeleteFlow target={del} onClose={() => setDel(null)} onDone={(s) => { a.setStatus(s); list.reload(); }} />
    </Section>
  );
}

/* ----------------------------------------------------------------- dishes */
function DishesAdmin() {
  const list = useApi<{ dishes: any[] }>('/admin/dishes');
  const ingredients = useApi<{ ingredients: any[] }>('/admin/ingredients');
  const [editing, setEditing] = useState<{ id: number | null; dish_name: string; description: string; category: string; ingredient_ids: number[] } | null>(null);
  const [del, setDel] = useState<{ label: string; url: string } | null>(null);
  const a = useAction();

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { id, ...body } = editing;
    a.run(
      () => (id ? api(`/admin/dishes/${id}`, { method: 'PUT', body }) : api('/admin/dishes', { method: 'POST', body })),
      id ? 'Dish and ingredient links saved.' : 'Dish created.',
      () => {
        setEditing(null);
        list.reload();
      },
    );
  };
  const nameOf = (id: number) => ingredients.data?.ingredients.find((i) => i.ingredient_id === id)?.ingredient_name ?? `#${id}`;

  return (
    <Section
      title="Dishes & ingredient links"
      description="Saving a dish replaces its ingredient links in one transaction. A dish with no links is shown publicly as “Ingredients unknown”."
      action={
        <button className="btn btn-primary" onClick={() => setEditing({ id: null, dish_name: '', description: '', category: 'snack', ingredient_ids: [] })}>
          <Plus size={16} aria-hidden="true" /> Add dish
        </button>
      }
    >
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {editing && (
        <Panel title={editing.id ? 'Edit dish' : 'New dish'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="grid gap-4 md:grid-cols-2" noValidate>
            <Field id="d-name" label="Dish name *" error={err(a.fieldErrors, 'dish_name')}>
              <input id="d-name" className="input" maxLength={80} value={editing.dish_name} onChange={(e) => setEditing({ ...editing, dish_name: e.target.value })} />
            </Field>
            <Field id="d-cat" label="Category *" error={err(a.fieldErrors, 'category')}>
              <select id="d-cat" className="input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field id="d-desc" label="Description">
                <textarea id="d-desc" className="input min-h-20" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </Field>
            </div>
            <fieldset className="md:col-span-2">
              <legend className="field-label">Recorded ingredients</legend>
              <div className="grid max-h-56 grid-cols-2 gap-1 overflow-auto rounded-xl border border-line p-3 sm:grid-cols-3 md:grid-cols-4">
                {ingredients.data?.ingredients.map((i) => (
                  <label key={i.ingredient_id} className="flex min-h-9 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#a52d0d]"
                      checked={editing.ingredient_ids.includes(i.ingredient_id)}
                      onChange={() =>
                        setEditing({
                          ...editing,
                          ingredient_ids: editing.ingredient_ids.includes(i.ingredient_id)
                            ? editing.ingredient_ids.filter((x) => x !== i.ingredient_id)
                            : [...editing.ingredient_ids, i.ingredient_id],
                        })
                      }
                    />
                    {i.ingredient_name}
                    {i.allergen_flag ? <span className="text-xs text-[#9b1c1c]">allergen</span> : null}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="md:col-span-2">
              <button className="btn btn-primary" disabled={a.busy}>
                {a.busy ? 'Saving…' : 'Save dish'}
              </button>
            </div>
          </form>
        </Panel>
      )}
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="h-40" />
      ) : (
        <Table head={['ID', 'Dish', 'Category', 'Ingredients', 'Listings', '']}>
          {list.data.dishes.map((d) => (
            <tr key={d.dish_id}>
              <td className="tabular px-4 py-2.5 text-muted">{d.dish_id}</td>
              <td className="px-4 py-2.5 font-semibold">{d.dish_name}</td>
              <td className="px-4 py-2.5">{categoryLabel(d.category)}</td>
              <td className="max-w-xs px-4 py-2.5 text-sm text-muted">{d.ingredient_ids.length ? d.ingredient_ids.map(nameOf).join(', ') : <em>unknown</em>}</td>
              <td className="tabular px-4 py-2.5">{d.menu_item_count}</td>
              <RowActions
                label={d.dish_name}
                onEdit={() => setEditing({ id: d.dish_id, dish_name: d.dish_name, description: d.description ?? '', category: d.category, ingredient_ids: d.ingredient_ids })}
                onDelete={() => setDel({ label: d.dish_name, url: `/admin/dishes/${d.dish_id}` })}
              />
            </tr>
          ))}
        </Table>
      )}
      <DeleteFlow target={del} onClose={() => setDel(null)} onDone={(s) => { a.setStatus(s); list.reload(); }} />
    </Section>
  );
}

/* ------------------------------------------------------------ ingredients */
function IngredientsAdmin() {
  const list = useApi<{ ingredients: any[] }>('/admin/ingredients');
  const [editing, setEditing] = useState<{ id: number | null; ingredient_name: string; allergen_flag: boolean } | null>(null);
  const [del, setDel] = useState<{ label: string; url: string } | null>(null);
  const a = useAction();
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { id, ...body } = editing;
    a.run(
      () => (id ? api(`/admin/ingredients/${id}`, { method: 'PUT', body }) : api('/admin/ingredients', { method: 'POST', body })),
      'Ingredient saved.',
      () => {
        setEditing(null);
        list.reload();
      },
    );
  };
  return (
    <Section
      title="Ingredients"
      description="Names are stored in lowercase as a controlled vocabulary. “peanut” is the canonical name the peanut filter relies on."
      action={
        <button className="btn btn-primary" onClick={() => setEditing({ id: null, ingredient_name: '', allergen_flag: false })}>
          <Plus size={16} aria-hidden="true" /> Add ingredient
        </button>
      }
    >
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {editing && (
        <Panel title={editing.id ? 'Edit ingredient' : 'New ingredient'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="flex flex-wrap items-end gap-4" noValidate>
            <div className="min-w-60 flex-1">
              <Field id="i-name" label="Name *" error={err(a.fieldErrors, 'ingredient_name')}>
                <input id="i-name" className="input" maxLength={60} value={editing.ingredient_name} onChange={(e) => setEditing({ ...editing, ingredient_name: e.target.value })} />
              </Field>
            </div>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 accent-[#a52d0d]" checked={editing.allergen_flag} onChange={(e) => setEditing({ ...editing, allergen_flag: e.target.checked })} />
              Recorded allergen
            </label>
            <button className="btn btn-primary" disabled={a.busy}>
              Save
            </button>
          </form>
        </Panel>
      )}
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="h-40" />
      ) : (
        <Table head={['ID', 'Name', 'Allergen', 'Used by dishes', '']}>
          {list.data.ingredients.map((i) => (
            <tr key={i.ingredient_id}>
              <td className="tabular px-4 py-2.5 text-muted">{i.ingredient_id}</td>
              <td className="px-4 py-2.5 font-semibold">{i.ingredient_name}</td>
              <td className="px-4 py-2.5">{i.allergen_flag ? 'Yes' : 'No'}</td>
              <td className="tabular px-4 py-2.5">{i.dish_count}</td>
              <RowActions
                label={i.ingredient_name}
                onEdit={() => setEditing({ id: i.ingredient_id, ingredient_name: i.ingredient_name, allergen_flag: !!i.allergen_flag })}
                onDelete={() => setDel({ label: i.ingredient_name, url: `/admin/ingredients/${i.ingredient_id}` })}
              />
            </tr>
          ))}
        </Table>
      )}
      <DeleteFlow target={del} onClose={() => setDel(null)} onDone={(s) => { a.setStatus(s); list.reload(); }} />
    </Section>
  );
}

/* ------------------------------------------------------------- menu items */
function MenuItemsAdmin() {
  const markets = useApi<{ markets: any[] }>('/admin/markets');
  const dishes = useApi<{ dishes: any[] }>('/admin/dishes');
  const [marketFilter, setMarketFilter] = useState('');
  const list = useApi<{ menuItems: any[] }>(`/admin/menu-items${qs({ market: marketFilter })}`);
  const [form, setForm] = useState<{ id: number | null; market_id: string; stall_id: string; dish_id: string; price_ntd: string } | null>(null);
  const stalls = useApi<{ stalls: any[] }>(form?.market_id ? `/admin/stalls?market=${form.market_id}` : null);
  const [del, setDel] = useState<{ label: string; url: string } | null>(null);
  const a = useAction();

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    a.run(
      () =>
        form.id
          ? api(`/admin/menu-items/${form.id}`, { method: 'PUT', body: { price_ntd: form.price_ntd } })
          : api('/admin/menu-items', { method: 'POST', body: { stall_id: form.stall_id, dish_id: form.dish_id, price_ntd: form.price_ntd } }),
      form.id ? 'Price updated.' : 'Menu item created.',
      () => {
        setForm(null);
        list.reload();
      },
    );
  };

  return (
    <Section
      title="Menu items & prices"
      description="A menu item is one stall selling one dish at its own price. Choose the market first, then its stall. Only the price can be edited, so existing reviews stay attached to the right food."
      action={
        <button className="btn btn-primary" onClick={() => setForm({ id: null, market_id: marketFilter, stall_id: '', dish_id: '', price_ntd: '' })}>
          <Plus size={16} aria-hidden="true" /> Add menu item
        </button>
      }
    >
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      {form && (
        <Panel title={form.id ? 'Edit price' : 'New menu item'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid gap-4 md:grid-cols-4" noValidate>
            {!form.id && (
              <>
                <Field id="mi-market" label="1. Market">
                  <select id="mi-market" className="input" value={form.market_id} onChange={(e) => setForm({ ...form, market_id: e.target.value, stall_id: '' })}>
                    <option value="">Choose…</option>
                    {markets.data?.markets.map((m) => (
                      <option key={m.market_id} value={m.market_id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="mi-stall" label="2. Stall *" error={err(a.fieldErrors, 'stall_id')}>
                  <select id="mi-stall" className="input" value={form.stall_id} disabled={!form.market_id} onChange={(e) => setForm({ ...form, stall_id: e.target.value })}>
                    <option value="">{form.market_id ? 'Choose…' : 'Pick a market first'}</option>
                    {stalls.data?.stalls.map((s) => (
                      <option key={s.stall_id} value={s.stall_id}>
                        {s.stall_name} (#{s.stall_id})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="mi-dish" label="3. Dish *" error={err(a.fieldErrors, 'dish_id')}>
                  <select id="mi-dish" className="input" value={form.dish_id} onChange={(e) => setForm({ ...form, dish_id: e.target.value })}>
                    <option value="">Choose…</option>
                    {dishes.data?.dishes.map((d) => (
                      <option key={d.dish_id} value={d.dish_id}>
                        {d.dish_name} (#{d.dish_id})
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <Field id="mi-price" label="Price (NT$) *" error={err(a.fieldErrors, 'price_ntd')} hint="Whole number above 0.">
              <input id="mi-price" className="input tabular" type="number" min={1} step={1} inputMode="numeric" value={form.price_ntd} onChange={(e) => setForm({ ...form, price_ntd: e.target.value })} />
            </Field>
            <div className="md:col-span-4">
              <button className="btn btn-primary" disabled={a.busy}>
                {a.busy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </Panel>
      )}
      <label className="mb-4 flex max-w-xs flex-col">
        <span className="field-label">Filter by market</span>
        <select className="input" value={marketFilter} onChange={(e) => setMarketFilter(e.target.value)}>
          <option value="">All markets</option>
          {markets.data?.markets.map((m) => (
            <option key={m.market_id} value={m.market_id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="h-40" />
      ) : (
        <Table head={['ID', 'Market', 'Stall', 'Dish', 'Price', 'Reviews', '']}>
          {list.data.menuItems.map((mi) => (
            <tr key={mi.menu_item_id}>
              <td className="tabular px-4 py-2.5 text-muted">{mi.menu_item_id}</td>
              <td className="px-4 py-2.5">{mi.market_name}</td>
              <td className="px-4 py-2.5">{mi.stall_name}</td>
              <td className="px-4 py-2.5 font-semibold">{mi.dish_name}</td>
              <td className="tabular px-4 py-2.5">{formatNT(mi.price_ntd)}</td>
              <td className="tabular px-4 py-2.5">{mi.review_count}</td>
              <RowActions
                label={`${mi.dish_name} at ${mi.stall_name}`}
                onEdit={() => setForm({ id: mi.menu_item_id, market_id: String(mi.market_id), stall_id: String(mi.stall_id), dish_id: String(mi.dish_id), price_ntd: String(mi.price_ntd) })}
                onDelete={() => setDel({ label: `${mi.dish_name} at ${mi.stall_name}`, url: `/admin/menu-items/${mi.menu_item_id}` })}
              />
            </tr>
          ))}
        </Table>
      )}
      <DeleteFlow target={del} onClose={() => setDel(null)} onDone={(s) => { a.setStatus(s); list.reload(); }} />
    </Section>
  );
}

/* ---------------------------------------------------------------- reviews */
function ReviewsAdmin() {
  const markets = useApi<{ markets: any[] }>('/admin/markets');
  const [f, setF] = useState({ q: '', market: '', rating: '', page: 1 });
  const [query, setQuery] = useState('');
  const list = useApi<{ reviews: any[]; total: number; pageSize: number }>(`/admin/reviews${qs(f)}`);
  const [del, setDel] = useState<{ label: string; url: string } | null>(null);
  const [status, setStatus] = useState<Status>(null);

  return (
    <Section title="Review moderation" description="Search, check the context, and delete inappropriate reviews. There is no hidden/pending state: that would need a schema extension.">
      <StatusMessage kind={status?.kind ?? null}>{status?.text}</StatusMessage>
      <form
        className="mb-5 grid gap-3 sm:grid-cols-[1fr_200px_140px_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          setF({ ...f, q: query, page: 1 });
        }}
      >
        <label>
          <span className="field-label">Search comment, nickname, dish, or stall</span>
          <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          <span className="field-label">Market</span>
          <select className="input" value={f.market} onChange={(e) => setF({ ...f, market: e.target.value, page: 1 })}>
            <option value="">All</option>
            {markets.data?.markets.map((m) => (
              <option key={m.market_id} value={m.market_id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="field-label">Rating</span>
          <select className="input" value={f.rating} onChange={(e) => setF({ ...f, rating: e.target.value, page: 1 })}>
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} star
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-secondary">Search</button>
      </form>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="h-40" />
      ) : list.data.reviews.length === 0 ? (
        <p className="text-muted">No reviews match.</p>
      ) : (
        <>
          <ul className="space-y-3">
            {list.data.reviews.map((r) => (
              <li key={r.review_id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-muted">
                    #{r.review_id} · <span className="font-semibold text-ink">{r.nickname}</span> (user #{r.user_id}) · {formatDate(r.created_at)}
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
                <button className="btn btn-sm shrink-0 text-[#9b1c1c] hover:bg-[#fdecea]" onClick={() => setDel({ label: `review #${r.review_id}`, url: `/admin/reviews/${r.review_id}` })}>
                  <Trash2 size={14} aria-hidden="true" /> Delete
                </button>
              </li>
            ))}
          </ul>
          <Pagination page={f.page} total={list.data.total} pageSize={list.data.pageSize} onPage={(p) => setF({ ...f, page: p })} />
        </>
      )}
      <DeleteFlow target={del} onClose={() => setDel(null)} onDone={(s) => { setStatus(s); list.reload(); }} />
    </Section>
  );
}

/* ------------------------------------------------------------------ users */
function UsersAdmin() {
  const { user: me, refresh } = useAuth();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const list = useApi<{ users: any[] }>(`/admin/users${qs({ q: query })}`);
  const a = useAction();

  const update = (id: number, body: object, msg: string) =>
    a.run(() => api(`/admin/users/${id}`, { method: 'PATCH', body }), msg, () => {
      list.reload();
      if (id === me?.user_id) void refresh();
    });

  return (
    <Section title="Accounts" description="Deactivate accounts instead of deleting them, so their reviews stay consistent. Password hashes are never shown.">
      <StatusMessage kind={a.status?.kind ?? null}>{a.status?.text}</StatusMessage>
      <form
        className="mb-5 flex max-w-lg gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q);
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Search users</span>
          <input className="input" type="search" placeholder="Search name, nickname, or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="btn btn-secondary">Search</button>
      </form>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="h-40" />
      ) : (
        <Table head={['ID', 'Name', 'Nickname', 'Email', 'Reviews', 'Role', 'Status', '']}>
          {list.data.users.map((u) => (
            <tr key={u.user_id} className={u.is_active ? '' : 'bg-paper-deep/50 text-muted'}>
              <td className="tabular px-4 py-2.5">{u.user_id}</td>
              <td className="px-4 py-2.5">
                {u.first_name} {u.last_name}
              </td>
              <td className="px-4 py-2.5 font-semibold">{u.nickname}</td>
              <td className="px-4 py-2.5 break-all">{u.email}</td>
              <td className="tabular px-4 py-2.5">{u.review_count}</td>
              <td className="px-4 py-2.5">
                <label className="sr-only" htmlFor={`role-${u.user_id}`}>
                  Role for {u.nickname}
                </label>
                <select id={`role-${u.user_id}`} className="input min-h-9 py-1" value={u.role} disabled={a.busy} onChange={(e) => update(u.user_id, { role: e.target.value }, `Role updated for ${u.nickname}.`)}>
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td className="px-4 py-2.5">
                <span className={`chip ${u.is_active ? 'bg-[#e6f2ec] text-jade' : ''}`}>{u.is_active ? 'Active' : 'Deactivated'}</span>
              </td>
              <td className="px-4 py-2.5 text-right">
                <button className="btn btn-secondary btn-sm" disabled={a.busy} onClick={() => update(u.user_id, { is_active: !u.is_active }, `${u.nickname} ${u.is_active ? 'deactivated' : 'reactivated'}.`)}>
                  {u.is_active ? 'Deactivate' : 'Reactivate'}
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Section>
  );
}

/* -------------------------------------------------------------------- app */
const ADMIN_NAV = [
  ['', 'Overview'],
  ['markets', 'Markets'],
  ['stalls', 'Stalls'],
  ['dishes', 'Dishes'],
  ['ingredients', 'Ingredients'],
  ['menu-items', 'Menu items'],
  ['reviews', 'Reviews'],
  ['users', 'Accounts'],
] as const;

export default function AdminApp() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="container-page py-16"><Skeleton className="h-64" /></div>;
  if (!user) return <Navigate to="/signin?returnTo=%2Fadmin" replace />;
  if (user.role !== 'admin')
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-4xl" tabIndex={-1} data-page-heading>
          Administrators only
        </h1>
        <p className="mt-3 text-muted">Your account does not have access to this area.</p>
      </div>
    );

  return (
    <div className="container-page grid gap-8 py-8 lg:grid-cols-[210px_1fr]">
      <nav aria-label="Admin" className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">Admin</p>
        <ul className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
          {ADMIN_NAV.map(([path, label]) => (
            <li key={path}>
              <NavLink
                end={path === ''}
                to={`/admin${path ? `/${path}` : ''}`}
                className={({ isActive }) =>
                  `flex min-h-10 items-center rounded-lg px-3 text-[0.95rem] font-semibold whitespace-nowrap ${isActive ? 'bg-ink text-paper' : 'text-muted hover:bg-paper-deep hover:text-ink'}`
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
          <Route index element={<Dashboard />} />
          <Route path="markets" element={<MarketsAdmin />} />
          <Route path="stalls" element={<StallsAdmin />} />
          <Route path="dishes" element={<DishesAdmin />} />
          <Route path="ingredients" element={<IngredientsAdmin />} />
          <Route path="menu-items" element={<MenuItemsAdmin />} />
          <Route path="reviews" element={<ReviewsAdmin />} />
          <Route path="users" element={<UsersAdmin />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </div>
    </div>
  );
}
