import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronUp, Wallet } from 'lucide-react';
import { EmptyState, ErrorState, PageIntro, Skeleton } from '../components/ui';
import { Dropdown, type DropdownOption } from '../components/compare/Dropdown';
import { EndCard, OfferCard, SummaryBox, type CompareDish, type CompareStats, type MarketCount } from '../components/compare/CompareCards';
import { categoryEmblemUrl, hasOwnArt, posterUrl } from '../components/DishArt';
import { marketArt } from '../components/MarketCards';
import { qs } from '../lib/api';
import { LIVE_REFRESH_MS, useApi } from '../lib/useApi';
import { categoryLabel, formatNT, plural, stallCountLabel } from '../lib/format';
import { MOTION } from '../lib/motion';
import type { Category, ExploreDish, Market, Offer } from '../lib/types';

interface CompareOption {
  dish_id: number;
  dish_name: string;
  category: Category;
  illustration_key: string | null;
  stall_count: number;
  total_stall_count: number;
}
interface CompareData {
  dish: CompareDish;
  market_id: number | null;
  offers: Offer[];
  stats: CompareStats;
  markets: MarketCount[];
}

const short = (name: string) => name.replace(' Night Market', '');
const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

/** Summary skeleton plus four card-shaped skeletons in the same grid, so nothing jumps. */
function ResultsSkeleton() {
  return (
    <div className="cmp-results" aria-busy="true">
      <p className="sr-only" role="status">
        Loading prices…
      </p>
      <Skeleton className="cmp-summary-skeleton" />
      <div className="cmp-offers">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="cmp-offer-skeleton" />
        ))}
      </div>
    </div>
  );
}

/**
 * One dish in one scope. Mounted per dish + market (see the key in Compare),
 * so a new scope never shows the previous one's numbers and starts collapsed,
 * while the 10-second live refresh keeps cards, their order and "View more".
 */
function Results({ dishId, market, onAllMarkets, onTryMarket }: { dishId: string; market: string; onAllMarkets: () => void; onTryMarket: () => void }) {
  const { data, error, reload } = useApi<CompareData>(`/compare/dishes/${dishId}${qs({ market })}`, { refreshMs: LIVE_REFRESH_MS });
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  const current = data && String(data.dish.dish_id) === dishId && String(data.market_id ?? '') === market;
  if (!current) return <ResultsSkeleton />;

  const { dish, offers, stats, markets } = data;
  const scope = markets.find((m) => String(m.market_id) === market)?.name ?? 'All markets';
  const lowest = Math.min(...offers.map((o) => o.price_ntd));
  const ratings = offers.filter((o) => o.avg_rating != null && o.review_count > 0).map((o) => o.avg_rating!);
  const best = ratings.length ? Math.max(...ratings) : null;
  const showAll = expanded || offers.length <= 3;
  const visible = showAll ? offers : offers.slice(0, 3);
  const focusCard = (selector: string) => requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(selector)?.focus());
  const firstHidden = offers[3]?.menu_item_id;

  return (
    <div className="cmp-results">
      <SummaryBox dish={dish} stats={stats} markets={markets} market={market} scope={scope} />
      {offers.length === 0 ? (
        <div className="cmp-empty">
          <p>No stall in {scope} lists {dish.dish_name} at the moment. The count updates by itself when one does.</p>
          {market && (
            <button type="button" className="btn btn-secondary" onClick={onAllMarkets}>
              Compare across all markets
            </button>
          )}
        </div>
      ) : (
        <>
          <ul ref={listRef} id={listId} className="cmp-offers" aria-label={`Stalls selling ${dish.dish_name}, cheapest first`}>
            {/* popLayout: a card that leaves (live refresh, Show fewer) stops taking space at once. */}
            <AnimatePresence initial={false} mode="popLayout">
              {visible.map((o, i) => (
                <motion.li key={o.menu_item_id} exit={{ opacity: 0, transition: MOTION.rowExit }}>
                  <div className="anim-fade-up h-full" style={{ animationDelay: `${(i % 4) * 40}ms` }}>
                    <OfferCard offer={o} dish={dish} lowest={lowest} best={best} many={offers.length > 1} />
                  </div>
                </motion.li>
              ))}
              {!(expanded && offers.length > 3) && (
                <motion.li key="end" exit={{ opacity: 0, transition: MOTION.rowExit }}>
                  <div className="anim-fade-up h-full" style={{ animationDelay: `${Math.min(visible.length, 3) * 40}ms` }}>
                    <EndCard
                      offers={offers}
                      stallCount={stats.stall_count}
                      dish={dish}
                      market={market}
                      scope={scope}
                      listId={listId}
                      onMore={() => {
                        setExpanded(true);
                        focusCard(`[data-offer="${firstHidden}"] .offer-title a`); // the first newly shown stall
                      }}
                      onTryMarket={onTryMarket}
                    />
                  </div>
                </motion.li>
              )}
            </AnimatePresence>
          </ul>
          {expanded && offers.length > 3 && (
            <div className="cmp-fewer">
              <button
                type="button"
                className="btn btn-secondary"
                aria-expanded="true"
                aria-controls={listId}
                onClick={() => {
                  setExpanded(false);
                  focusCard('.offer-more button');
                }}
              >
                <ChevronUp size={16} aria-hidden="true" /> Show fewer stalls
              </button>
            </div>
          )}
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
        <h2 id="budget-title" className="section-title">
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
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--card-radius)] border border-line bg-surface">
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

/**
 * Price Comparison (round 2): Dish and Market boxes, a wide summary row with
 * Query C's prices, three stall cards cheapest first and a fourth box that
 * offers the rest or says every stall is shown. URL params: dish, market,
 * bmin, bmax, bmarket. The contract in e2e/compare.spec.ts guards the rest.
 */
export default function Compare() {
  const [sp, setSp] = useSearchParams();
  // Only a positive whole number reaches the API path; anything else falls back to the default dish.
  const rawDish = sp.get('dish') ?? '';
  const dishId = /^[1-9]\d*$/.test(rawDish) ? rawDish : '';
  const market = sp.get('market') ?? '';
  const dishes = useApi<{ dishes: CompareOption[]; market_id: number | null }>(`/compare/dishes${qs({ market })}`, { refreshMs: LIVE_REFRESH_MS });
  const markets = useApi<{ markets: Market[] }>('/markets');
  const list = dishes.data?.dishes ?? [];
  const marketList = markets.data?.markets ?? [];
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

  const dishOptions: DropdownOption[] = list.map((d) => {
    const count = countsCurrent ? stallCountLabel(d.stall_count, !!market) : '';
    return {
      value: String(d.dish_id),
      label: d.dish_name,
      sub: [categoryLabel(d.category), count].filter(Boolean).join(', '),
      detail: count || undefined,
      name: count ? `${d.dish_name}, ${count}` : d.dish_name,
      thumb: hasOwnArt(d.illustration_key) ? posterUrl(d.illustration_key!) : categoryEmblemUrl(d.category),
    };
  });
  if (selectedMissing) dishOptions.push({ value: selected, label: 'Selected dish (not listed right now)' });
  const marketOptions: DropdownOption[] = [
    { value: '', label: 'All markets', sub: listFormat.format(marketList.map((m) => short(m.name))), thumb: posterUrl('market-all') },
    ...marketList.map((m) => ({ value: String(m.market_id), label: m.name, sub: m.district ?? undefined, thumb: marketArt(m) })),
  ];
  const tryAnotherMarket = () => {
    const box = document.getElementById('cmp-market');
    box?.focus();
    box?.click();
  };

  return (
    <div className="container-page">
      <PageIntro title="Same dish, different stalls">Pick a dish and a market. Every stall that sells it lines up with its own price, cheapest first.</PageIntro>

      <div className="cmp-filters">
        <div className="cmp-filter">
          <Dropdown
            id="cmp-dish"
            label="Dish"
            searchable
            options={dishOptions}
            value={selected}
            onChange={(v) => update('dish', v)}
            status={dishes.error && !dishes.data ? 'error' : dishes.data ? 'ready' : 'loading'}
            emptyText="No dishes listed yet"
            errorText="Couldn’t load dishes"
            onRetry={dishes.reload}
          />
        </div>
        <div className="cmp-filter">
          <Dropdown
            id="cmp-market"
            label="Market"
            options={marketOptions}
            value={market}
            onChange={(v) => update('market', v)}
            status={markets.error && !markets.data ? 'error' : markets.data ? 'ready' : 'loading'}
            errorText="Couldn’t load markets"
            onRetry={markets.reload}
          />
        </div>
      </div>

      {selected ? (
        <Results key={`${selected}-${market}`} dishId={selected} market={market} onAllMarkets={() => update('market', '')} onTryMarket={tryAnotherMarket} />
      ) : (
        !dishes.error && <ResultsSkeleton />
      )}

      <BudgetFinder markets={marketList} />
    </div>
  );
}
