import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ChevronUp, Minus, PencilLine, Plus, Search, ShoppingBasket, Sparkles, Trash2, Wallet, X } from 'lucide-react';
import { AddToPlanButton, BudgetDialog, MAX_BUDGET } from '../components/AddToPlan';
import { ListingPhoto } from '../components/Photo';
import { useToast } from '../components/Toast';
import { ConfirmDialog, ErrorState, PageIntro, Pagination, RatingSummary, Skeleton } from '../components/ui';
import { qs, type ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { LIVE_REFRESH_MS, useApi } from '../lib/useApi';
import { MOTION } from '../lib/motion';
import { categoryLabel, formatNT, plural } from '../lib/format';
import { CATEGORIES, type CartLine, type CartState, type Market, type Offer } from '../lib/types';

const MAX_QTY = 20;
const PRESETS = [100, 200, 300, 500];

function GuestPlan() {
  return (
    <div className="container-page">
      <PageIntro eyebrow="Snack plan" title="Sign in to build your snack plan.">
        Set a budget, add the bites you want to try, and see exactly how much is left. Your plan is saved to your account.
      </PageIntro>
      <div className="flex flex-wrap gap-3">
        <Link to="/signin?next=%2Fplan" className="btn btn-primary">
          Sign in
        </Link>
        <Link to="/register?next=%2Fplan" className="btn btn-secondary">
          Create account
        </Link>
        <Link to="/explore" className="btn btn-quiet">
          Keep browsing
        </Link>
      </div>
    </div>
  );
}

function StartPlan() {
  const cart = useCart();
  const toast = useToast();
  const [value, setValue] = useState('200');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (n: number) => {
    if (!Number.isInteger(n) || n < 1 || n > MAX_BUDGET) {
      setError(`Enter a whole number from NT$1 to NT$${MAX_BUDGET.toLocaleString('en-US')}.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await cart.setBudget(n);
      toast(`Budget set to ${formatNT(n)}. Add bites from any menu.`);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page">
      <PageIntro eyebrow="Snack plan" title="How much do you want to spend tonight?">
        Pick a budget. As you add bites, we keep count of what is left and suggest dishes that still fit.
      </PageIntro>
      <div className="card max-w-xl p-6">
        <p className="field-label">Quick picks</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p} type="button" className="btn btn-secondary tabular" disabled={busy} onClick={() => void save(p)}>
              {formatNT(p)}
            </button>
          ))}
        </div>
        <form
          className="mt-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save(Number(value));
          }}
        >
          <label htmlFor="start-budget" className="field-label">
            Or enter your own (NT$)
          </label>
          <div className="flex gap-2">
            <input
              id="start-budget"
              className="input tabular"
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ''))}
              aria-invalid={!!error}
              aria-describedby={error ? 'start-budget-error' : undefined}
            />
            <button className="btn btn-primary shrink-0" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Start plan'}
            </button>
          </div>
          {error && (
            <p id="start-budget-error" className="mt-1.5 text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

function Summary({ state, onEditBudget, onClear }: { state: CartState; onEditBudget: () => void; onClear: () => void }) {
  const budget = state.cart!.budget_ntd;
  const used = Math.min(100, budget ? (state.subtotal / budget) * 100 : 0);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl">Your budget</h2>
        <button type="button" className="btn btn-quiet btn-sm" onClick={onEditBudget}>
          <PencilLine size={15} aria-hidden="true" /> Change
        </button>
      </div>
      <dl className="mt-3 space-y-2 text-[0.95rem]">
        <div className="flex justify-between">
          <dt className="text-muted">Budget</dt>
          <dd className="tabular font-semibold">{formatNT(budget)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Planned ({plural(state.item_count, 'item')})</dt>
          <dd className="tabular font-semibold">{formatNT(state.subtotal)}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-line pt-2">
          <dt className="font-semibold">{state.over_budget ? 'Over budget by' : 'Left to spend'}</dt>
          <dd className={`tabular text-2xl font-bold ${state.over_budget ? 'text-danger' : 'text-accent'}`} aria-live="polite">
            {/* The number is always the server's figure; only a short tint marks the change. */}
            <span key={state.remaining} className="anim-value inline-block">
              {formatNT(Math.abs(state.remaining))}
            </span>
          </dd>
        </div>
      </dl>
      <div
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-raised"
        role="progressbar"
        aria-label="Budget used"
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={Math.min(state.subtotal, budget)}
        aria-valuetext={`${formatNT(state.subtotal)} of ${formatNT(budget)}`}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-(--dur-feedback) ${state.over_budget ? 'bg-danger' : 'bg-accent'}`}
          style={{ width: `${state.over_budget ? 100 : used}%` }}
        />
      </div>
      {state.over_budget && (
        <p className="mt-3 text-sm text-danger">Remove something or raise your budget. New items can’t be added while you’re over.</p>
      )}
      {state.lines.length > 0 && (
        <button type="button" className="btn btn-quiet btn-sm mt-4 w-full text-muted" onClick={onClear}>
          <Trash2 size={15} aria-hidden="true" /> Clear plan
        </button>
      )}
    </div>
  );
}

function LineRow({ line, remaining, onError }: { line: CartLine; remaining: number; onError: (m: string) => void }) {
  const cart = useCart();
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const run = async (p: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await p();
    } catch (e) {
      onError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  const price = line.price_ntd;
  const canIncrease = line.available && !line.price_changed && line.quantity < MAX_QTY && price !== null && price <= remaining;
  const increaseHint =
    line.quantity >= MAX_QTY ? `Up to ${MAX_QTY} of one item` : price !== null && price > remaining ? `Another one costs ${formatNT(price)}; ${formatNT(remaining)} left` : undefined;

  return (
    <motion.li
      layout={reduce ? false : 'position'}
      exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0 }}
      transition={MOTION.rowExit}
      className={`card flex gap-4 overflow-hidden p-4 ${line.available ? '' : 'opacity-80'}`}
    >
      <div className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl ${line.available ? '' : 'grayscale'}`}>
        <ListingPhoto coverKey={line.cover_key} refPhoto={line.ref_photo} refCredit={line.ref_credit} alt={line.item_name} compact />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <Link to={`/menu-items/${line.menu_item_id}`} className="text-lg leading-snug font-bold hover:text-accent hover:underline">
              {line.item_name}
            </Link>
            <p className="text-sm text-muted">
              {line.stall_name} · {line.market_name.replace(' Night Market', '')} · {categoryLabel(line.category)}
            </p>
          </div>
          <p className="tabular text-lg font-bold">{line.available ? formatNT(line.line_total) : '—'}</p>
        </div>

        {!line.available ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="chip chip-warning">{line.unavailable_reason === 'sold_out' ? 'Sold out' : 'No longer listed'}</span>
            <span className="text-sm text-muted">Not counted in your total.</span>
          </div>
        ) : line.price_changed ? (
          <div role="status" className="mt-2 rounded-lg bg-warning-soft p-3 text-sm">
            <p className="font-semibold text-warning">
              Price changed from {formatNT(line.acknowledged_price_ntd)} to {formatNT(price)}.
            </p>
            <button type="button" className="btn btn-secondary btn-sm mt-2" disabled={busy} onClick={() => void run(() => cart.acknowledge(line.cart_item_id))}>
              Accept new price
            </button>
          </div>
        ) : (
          <p className="tabular mt-1 text-sm text-muted">
            {formatNT(price)} each
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {line.available && (
            <div className="inline-flex items-center rounded-full border border-line bg-surface" role="group" aria-label={`Quantity of ${line.item_name}`}>
              <button
                type="button"
                className="icon-btn h-10 w-10"
                aria-label={`One fewer ${line.item_name}`}
                disabled={busy || line.quantity <= 1}
                onClick={() => void run(() => cart.setQuantity(line.cart_item_id, line.quantity - 1))}
              >
                <Minus size={16} />
              </button>
              <span className="tabular w-8 text-center font-semibold" aria-live="polite">
                <span key={line.quantity} className="anim-value inline-block">
                  {line.quantity}
                </span>
              </span>
              <button
                type="button"
                className="icon-btn h-10 w-10"
                aria-label={`One more ${line.item_name}`}
                title={increaseHint}
                disabled={busy || !canIncrease}
                onClick={() => void run(() => cart.setQuantity(line.cart_item_id, line.quantity + 1))}
              >
                <Plus size={16} />
              </button>
            </div>
          )}
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            disabled={busy}
            onClick={() => void run(() => cart.remove(line.cart_item_id))}
            aria-label={`Remove ${line.item_name} from your plan`}
          >
            <Trash2 size={15} aria-hidden="true" /> Remove
          </button>
        </div>
      </div>
    </motion.li>
  );
}

const OFFER_PAGE_SIZE = 12;
const OFFER_SORT_LABELS = {
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  rating: 'Rating (unrated last)',
  name: 'Name',
} as const;
type OfferSort = keyof typeof OFFER_SORT_LABELS;

/**
 * Every eligible offer priced at or below what is left, with search and
 * filters applied on the server. Rating never decides who is listed:
 * unrated and low-rated items appear too.
 */
function AffordableOffers({ remaining }: { remaining: number }) {
  const markets = useApi<{ markets: Market[] }>('/markets');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [market, setMarket] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState<OfferSort>('price_asc');
  const [page, setPage] = useState(1);
  const listTop = useRef<HTMLHeadingElement>(null);

  // Search waits for a short pause in typing.
  useEffect(() => {
    const t = window.setTimeout(() => setQuery(q.trim()), 300);
    return () => window.clearTimeout(t);
  }, [q]);
  // Any change of scope starts again at page 1.
  useEffect(() => setPage(1), [query, market, category, sort, remaining]);

  const path =
    remaining > 0
      ? `/offers${qs({ max_price: remaining, market, category, q: query, sort, page, pageSize: OFFER_PAGE_SIZE })}`
      : null;
  const { data, error, loading, reload } = useApi<{ offers: Offer[]; total: number; page: number }>(path, { refreshMs: LIVE_REFRESH_MS });
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / OFFER_PAGE_SIZE));
  // If listings disappear while you browse, stay on a page that exists.
  useEffect(() => {
    if (data && page > pages) setPage(pages);
  }, [data, page, pages]);

  if (remaining <= 0)
    return (
      <section aria-labelledby="fits-title" className="mt-10">
        <h2 id="fits-title" className="text-2xl">
          All bites within your budget
        </h2>
        <p className="mt-4 rounded-xl bg-raised p-4 text-muted">
          Your budget is fully planned. Remove something or raise your budget to see more bites.
        </p>
      </section>
    );

  const filtered = !!(query || market || category);
  const first = (page - 1) * OFFER_PAGE_SIZE + 1;
  const last = Math.min(total, page * OFFER_PAGE_SIZE);

  return (
    <section aria-labelledby="fits-title" className="mt-10">
      <h2 id="fits-title" ref={listTop} tabIndex={-1} className="flex items-center gap-2 text-2xl">
        <Sparkles size={20} className="text-accent" aria-hidden="true" /> All bites within your budget
      </h2>
      <p className="mt-1 text-sm text-muted">
        Every available menu item at <strong className="tabular text-fg">{formatNT(remaining)}</strong> or less, from every stall. Ratings are shown
        but never decide what is listed.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Search
          <span className="relative">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input className="input pl-9" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dish or stall" />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Market
          <select className="input" value={market} onChange={(e) => setMarket(e.target.value)}>
            <option value="">All markets</option>
            {(markets.data?.markets ?? []).map((m) => (
              <option key={m.market_id} value={m.market_id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Category
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {categoryLabel(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Sort
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value as OfferSort)}>
            {Object.entries(OFFER_SORT_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="tabular mt-4 text-sm text-muted" role="status" aria-live="polite">
        {!data ? 'Loading bites…' : total === 0 ? 'No matching bites.' : `${plural(total, 'bite')} fit · showing ${first}–${last}`}
      </p>

      {error && !data ? (
        <div className="mt-4">
          <ErrorState error={error} onRetry={reload} title="Bites could not load" />
        </div>
      ) : !data ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : data.offers.length === 0 ? (
        <div className="mt-4 rounded-xl bg-raised p-4 text-muted">
          <p>
            {filtered ? `No bites match these filters at ${formatNT(remaining)} or less.` : `Nothing else is priced at ${formatNT(remaining)} or less right now.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {filtered && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setQ('');
                  setMarket('');
                  setCategory('');
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <ul key={`${query}|${market}|${category}|${sort}|${page}`} className={`anim-results mt-3 grid gap-3 sm:grid-cols-2 ${loading ? 'opacity-70' : ''}`}>
          {data.offers.map((o) => (
            <li key={o.menu_item_id} className="card card-interactive flex gap-3 p-3">
              <div className="card-media h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                <ListingPhoto coverKey={o.cover_key} alt={o.cover_alt || o.item_name} refPhoto={o.ref_photo} refCredit={o.ref_credit} compact />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/menu-items/${o.menu_item_id}`} className="leading-snug font-bold hover:text-accent hover:underline">
                    {o.item_name}
                  </Link>
                  <span className="tabular font-bold">{formatNT(o.price_ntd)}</span>
                </div>
                <p className="truncate text-sm text-muted">
                  {o.stall_name} · {o.market_name.replace(' Night Market', '')}
                </p>
                <RatingSummary avg={o.avg_rating} count={o.review_count} />
                <div className="mt-2">
                  <AddToPlanButton menuItemId={o.menu_item_id} itemName={o.item_name} available={!!o.is_available} small />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={page}
        total={total}
        pageSize={OFFER_PAGE_SIZE}
        onPage={(p) => {
          setPage(p);
          listTop.current?.focus({ preventScroll: true });
          listTop.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }}
      />
    </section>
  );
}

function ActivePlan({ state }: { state: CartState }) {
  const cart = useCart();
  const toast = useToast();
  const [editBudget, setEditBudget] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const budget = state.cart!.budget_ntd;
  const unavailable = state.lines.filter((l) => !l.available).length;
  const changed = state.lines.filter((l) => l.available && l.price_changed).length;
  const onError = (m: string) => toast(m, 'error');

  const summary = (
    <Summary
      state={state}
      onEditBudget={() => {
        setSheet(false);
        setEditBudget(true);
      }}
      onClear={() => {
        setSheet(false);
        setConfirmClear(true);
      }}
    />
  );

  const clear = async () => {
    setClearing(true);
    try {
      await cart.clear();
      setConfirmClear(false);
      toast('Your plan is empty. Your budget is kept.');
    } catch (e) {
      onError((e as ApiError).message);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="container-page pb-28 lg:pb-0">
      <PageIntro eyebrow="Snack plan" title="Tonight’s snack plan">
        Prices come from each stall’s current menu. Sold-out items stay in your list but don’t count toward the total.
      </PageIntro>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <div>
          {(unavailable > 0 || changed > 0) && (
            <div role="alert" className="mb-5 flex flex-wrap items-start gap-3 rounded-[16px] border border-line bg-warning-soft p-4">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">Some items need a look</p>
                <p className="text-muted">
                  {[changed ? `${plural(changed, 'price')} changed` : '', unavailable ? `${plural(unavailable, 'item')} no longer available` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              {unavailable > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    cart
                      .removeUnavailable()
                      .then(() => toast('Removed unavailable items.'))
                      .catch((e: ApiError) => onError(e.message))
                  }
                >
                  Remove unavailable
                </button>
              )}
            </div>
          )}

          {state.lines.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-line bg-raised/60 p-8 text-center">
              <ShoppingBasket size={30} className="mx-auto text-accent" aria-hidden="true" />
              <p className="mt-3 text-2xl font-bold">Your plan is empty</p>
              <p className="mt-1 text-muted">
                You have {formatNT(budget)} to spend. Add bites from any stall’s menu, or pick from the suggestions below.
              </p>
              <Link to="/explore" className="btn btn-primary mt-5">
                Explore the food
              </Link>
            </div>
          ) : (
            <ul className="space-y-3" aria-label="Items in your plan">
              <AnimatePresence initial={false}>
                {state.lines.map((l) => (
                  <LineRow key={l.cart_item_id} line={l} remaining={state.remaining} onError={onError} />
                ))}
              </AnimatePresence>
            </ul>
          )}

          <AffordableOffers remaining={state.remaining} />
        </div>

        {/* Desktop: sticky summary */}
        <aside className="card sticky top-24 hidden p-6 lg:block" aria-label="Budget summary">
          {summary}
        </aside>
      </div>

      {/* Mobile: bottom bar that opens a sheet */}
      <Dialog.Root open={sheet} onOpenChange={setSheet}>
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(0_0_0/0.08)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <Wallet size={22} className="shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">
                {formatNT(state.subtotal)} of {formatNT(budget)}
              </p>
              <p className={`tabular font-bold ${state.over_budget ? 'text-danger' : ''}`}>
                {state.over_budget ? `${formatNT(-state.remaining)} over budget` : `${formatNT(state.remaining)} left`}
              </p>
            </div>
            <Dialog.Trigger className="btn btn-secondary btn-sm">
              Summary <ChevronUp size={16} aria-hidden="true" />
            </Dialog.Trigger>
          </div>
        </div>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/60 lg:hidden" />
          <Dialog.Content className="sheet-bottom fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-[20px] border border-line bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:hidden">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            <Dialog.Title className="sr-only">Budget summary</Dialog.Title>
            <Dialog.Description className="sr-only">Your budget, what you have planned, and what is left.</Dialog.Description>
            {summary}
            <Dialog.Close className="icon-btn absolute top-3 right-3" aria-label="Close summary">
              <X size={18} />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <BudgetDialog
        open={editBudget}
        onOpenChange={setEditBudget}
        initial={budget}
        title="Change your budget"
        onSaved={() => toast('Budget updated.')}
      />
      <ConfirmDialog open={confirmClear} onOpenChange={setConfirmClear} title="Clear your plan?" confirmLabel="Clear plan" onConfirm={() => void clear()} busy={clearing}>
        This removes every item from your plan. Your budget of {formatNT(budget)} stays.
      </ConfirmDialog>
    </div>
  );
}

export default function Plan() {
  const { user, ready } = useAuth();
  const cart = useCart();

  if (!ready || (user && cart.state === null && !cart.failed))
    return (
      <div className="container-page py-16" role="status" aria-label="Loading your plan">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="mt-6 h-40" />
      </div>
    );
  if (!user) return <GuestPlan />;
  if (cart.state === null)
    return (
      <div className="container-page py-16">
        <ErrorState error={new Error('Your plan could not load.')} onRetry={() => void cart.refresh()} />
      </div>
    );
  if (!cart.state.cart) return <StartPlan />;
  return <ActivePlan state={cart.state} />;
}
