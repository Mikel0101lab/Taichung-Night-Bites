import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ReceiptText, Wallet } from 'lucide-react';
import { EmptyState, ErrorState, PageIntro, Skeleton } from '../components/ui';
import { OffersList } from './DishDetail';
import { qs } from '../lib/api';
import { LIVE_REFRESH_MS, useApi } from '../lib/useApi';
import { categoryLabel, formatNT, plural } from '../lib/format';
import type { Category, ExploreDish, Market, Offer } from '../lib/types';

interface CompareOption {
  dish_id: number;
  dish_name: string;
  category: string;
  stall_count: number;
  total_stall_count: number;
}
interface CompareData {
  dish: { dish_id: number; dish_name: string; category: Category };
  market_id: number | null;
  offers: Offer[];
  stats: { stall_count: number; listing_count: number; min_price: number | null; max_price: number | null; avg_price: number | null };
  markets: { market_id: number; name: string; stall_count: number }[];
}

/** "1 stall", "2 stalls", or the empty wording for a market with none. */
export function stallCountLabel(n: number, inMarket: boolean) {
  if (n === 0) return inMarket ? 'No stalls in this market' : 'No stalls';
  return plural(n, 'stall');
}

function Receipt({ dishId, market, onAllMarkets }: { dishId: string; market: string; onAllMarkets: () => void }) {
  const { data, error, reload } = useApi<CompareData>(`/compare/dishes/${dishId}${qs({ market })}`, { refreshMs: LIVE_REFRESH_MS });
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  // While a new dish or market loads, never show the previous scope's numbers.
  const current = data && String(data.dish.dish_id) === dishId && String(data.market_id ?? '') === market;
  if (!current)
    return (
      <div className="mt-6" aria-busy="true">
        <p className="sr-only" role="status">
          Loading prices…
        </p>
        <Skeleton className="h-80" />
      </div>
    );
  const { dish, offers, stats, markets } = data;
  const scope = markets.find((m) => String(m.market_id) === market)?.name ?? 'All markets';

  return (
    <div key={`${dishId}-${market}`} className="anim-fade-up receipt mt-6 px-5 py-8 md:px-10">
      <div className="text-center">
        <p className="font-mono text-xs tracking-[0.3em] text-muted uppercase">Price comparison</p>
        <h2 className="mt-2 text-4xl">{dish.dish_name}</h2>
        <p className="mt-1 text-sm text-muted">
          {categoryLabel(dish.category)} · scope: <strong className="text-fg">{scope}</strong>
        </p>
        <p className="mt-3 text-lg font-semibold" role="status" aria-live="polite">
          {stats.stall_count === 0 ? (market ? `No stalls in ${scope} sell this dish right now` : 'No stalls sell this dish right now') : `${stallCountLabel(stats.stall_count, !!market)}${market ? ` in ${scope}` : ' across all markets'}`}
        </p>
        <ul className="mt-3 flex flex-wrap justify-center gap-2" aria-label="Stalls per market">
          {markets.map((m) => (
            <li key={m.market_id} className={`chip ${String(m.market_id) === market ? 'chip-accent' : ''} ${m.stall_count === 0 ? 'opacity-60' : ''}`}>
              {m.name.replace(' Night Market', '')} · {m.stall_count}
            </li>
          ))}
        </ul>
      </div>
      <hr className="receipt-rule my-6" />
      {offers.length === 0 ? (
        <div className="text-center">
          <p className="text-muted">No stall in {scope} lists {dish.dish_name} at the moment. The count updates by itself when one does.</p>
          {market && (
            <button type="button" className="btn btn-secondary mt-4" onClick={onAllMarkets}>
              Compare across all markets
            </button>
          )}
        </div>
      ) : (
        <>
          <OffersList offers={offers} compact />
          <hr className="receipt-rule my-6" />
          <dl className="tabular mx-auto max-w-md space-y-2 text-[1.02rem]">
            <div className="flex justify-between">
              <dt className="text-muted">Lowest stall price</dt>
              <dd className="font-semibold">{formatNT(stats.min_price)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Highest stall price</dt>
              <dd className="font-semibold">{formatNT(stats.max_price)}</dd>
            </div>
            <div className="flex justify-between border-t-2 border-fg pt-2 text-lg">
              <dt className="font-semibold">Mean listing price</dt>
              <dd className="text-2xl font-bold">{formatNT(stats.avg_price)}</dd>
            </div>
            <p className="pt-1 text-center text-sm text-muted">
              Mean of {plural(stats.listing_count, 'listing')} from {plural(stats.stall_count, 'stall')} in {scope}. Reviews do not affect prices.
            </p>
          </dl>
          <div className="mt-6 text-center">
            <Link to={`/dishes/${dish.dish_id}${market ? `?market=${market}` : ''}`} className="link">
              Open the full dish page
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function BudgetFinder({ markets }: { markets: Market[] }) {
  const [sp, setSp] = useSearchParams();
  const applied = { min: sp.get('bmin') ?? '40', max: sp.get('bmax') ?? '70', market: sp.get('bmarket') ?? '' };
  const [draft, setDraft] = useState(applied);
  useEffect(() => setDraft(applied), [applied.min, applied.max, applied.market]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error, loading, reload } = useApi<{ dishes: (Omit<ExploreDish, 'avg_rating'> & { avg_price: number })[]; min: number; max: number }>(
    `/compare/budget${qs({ min: applied.min || 0, max: applied.max || 100000, market: applied.market })}`,
  );
  const scope = markets.find((m) => String(m.market_id) === applied.market)?.name ?? 'all markets';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(sp);
    next.set('bmin', draft.min || '0');
    next.set('bmax', draft.max || '0');
    if (draft.market) next.set('bmarket', draft.market);
    else next.delete('bmarket');
    setSp(next, { replace: true, preventScrollReset: true });
  };

  return (
    <section id="budget" className="mt-20 scroll-mt-24" aria-labelledby="budget-title">
      <div className="flex items-center gap-2">
        <Wallet className="text-accent" size={24} aria-hidden="true" />
        <h2 id="budget-title" className="text-3xl md:text-4xl">
          Dishes within your budget
        </h2>
      </div>
      <p className="mt-2 max-w-2xl text-muted">
        A separate view: dishes whose <strong className="text-fg">average price</strong> across stalls falls inside your range (inclusive). A dish can qualify
        even if one stall is above your budget.
      </p>
      <form onSubmit={submit} className="card mt-5 grid gap-4 p-5 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
        <div>
          <label htmlFor="bmin" className="field-label">
            Minimum (NT$)
          </label>
          <input id="bmin" className="input tabular" type="number" min={0} inputMode="numeric" value={draft.min} onChange={(e) => setDraft({ ...draft, min: e.target.value })} />
        </div>
        <div>
          <label htmlFor="bmax" className="field-label">
            Maximum (NT$)
          </label>
          <input id="bmax" className="input tabular" type="number" min={0} inputMode="numeric" value={draft.max} onChange={(e) => setDraft({ ...draft, max: e.target.value })} />
        </div>
        <div>
          <label htmlFor="bmarket" className="field-label">
            Market scope
          </label>
          <select id="bmarket" className="input" value={draft.market} onChange={(e) => setDraft({ ...draft, market: e.target.value })}>
            <option value="">All markets</option>
            {markets.map((m) => (
              <option key={m.market_id} value={m.market_id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-primary" type="submit">
          Show dishes
        </button>
      </form>

      <div className="mt-6" aria-live="polite">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          <Skeleton className="h-48" />
        ) : data.dishes.length === 0 ? (
          <EmptyState title="Nothing in that range">Try widening the range or choosing all markets.</EmptyState>
        ) : (
          <div className={loading ? 'opacity-60' : ''}>
            <p className="mb-3 text-sm text-muted">
              {plural(data.dishes.length, 'dish', 'dishes')} with an average price from {formatNT(data.min)} to {formatNT(data.max)} · {scope}
            </p>
            <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
              {data.dishes.map((d) => (
                <li key={d.dish_id}>
                  <Link
                    to={`/dishes/${d.dish_id}${applied.market ? `?market=${applied.market}` : ''}`}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 px-5 py-3.5 hover:bg-raised sm:grid-cols-[1fr_auto_auto]"
                  >
                    <span>
                      <span className="block font-semibold">{d.dish_name}</span>
                      <span className="text-sm text-muted">
                        {categoryLabel(d.category)} · {plural(d.listing_count, 'listing')}
                      </span>
                    </span>
                    <span className="tabular hidden text-sm text-muted sm:block">
                      {formatNT(d.min_price)}–{d.max_price}
                    </span>
                    <span className="tabular text-right">
                      <span className="block text-xs text-muted">avg</span>
                      <span className="text-lg font-semibold">{formatNT(d.avg_price)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Compare() {
  const [sp, setSp] = useSearchParams();
  const dishId = sp.get('dish') ?? '';
  const market = sp.get('market') ?? '';
  const dishes = useApi<{ dishes: CompareOption[]; market_id: number | null }>(`/compare/dishes${qs({ market })}`, { refreshMs: LIVE_REFRESH_MS });
  const markets = useApi<{ markets: Market[] }>('/markets');
  const list = dishes.data?.dishes ?? [];
  // Counts in the labels must belong to the market chosen right now.
  const countsCurrent = String(dishes.data?.market_id ?? '') === market;
  const selected = dishId || (list[0] ? String(list.find((d) => d.total_stall_count > 1)?.dish_id ?? list[0].dish_id) : '');
  const selectedMissing = !!selected && !!dishes.data && !list.some((d) => String(d.dish_id) === selected);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    setSp(next, { replace: true, preventScrollReset: true });
  };

  return (
    <div className="container-page">
      <PageIntro eyebrow="Compare prices" title="Same dish, different stalls">
        Pick a dish to line up every stall that sells it, with each stall’s own price. Counts follow the market you choose and refresh on their own
        when stalls add or change a listing.
      </PageIntro>

      <div className="grid gap-4 sm:grid-cols-2 lg:max-w-3xl">
        <div>
          <label htmlFor="cmp-dish" className="field-label">
            Dish
          </label>
          <select id="cmp-dish" className="input" value={selected} onChange={(e) => update('dish', e.target.value)} disabled={!list.length}>
            {list.map((d) => (
              <option key={d.dish_id} value={d.dish_id}>
                {countsCurrent ? `${d.dish_name} (${stallCountLabel(d.stall_count, !!market)})` : d.dish_name}
              </option>
            ))}
            {selectedMissing && <option value={selected}>Selected dish (not listed right now)</option>}
          </select>
        </div>
        <div>
          <label htmlFor="cmp-market" className="field-label">
            Market scope
          </label>
          <select id="cmp-market" className="input" value={market} onChange={(e) => update('market', e.target.value)}>
            <option value="">All markets</option>
            {(markets.data?.markets ?? []).map((m) => (
              <option key={m.market_id} value={m.market_id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="max-w-4xl">
        {dishes.error ? (
          <ErrorState error={dishes.error} onRetry={dishes.reload} />
        ) : selected ? (
          <Receipt dishId={selected} market={market} onAllMarkets={() => update('market', '')} />
        ) : (
          <div className="mt-6 flex items-center gap-3 text-muted">
            <ReceiptText aria-hidden="true" /> Loading dishes…
          </div>
        )}
      </div>

      <BudgetFinder markets={markets.data?.markets ?? []} />
    </div>
  );
}
