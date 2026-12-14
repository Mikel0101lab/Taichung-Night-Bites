import { useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Link } from '../components/AppLink';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronUp } from 'lucide-react';
import { ErrorState, PageIntro, Skeleton } from '../components/ui';
import { BudgetFinder } from '../components/compare/BudgetFinder';
import { Dropdown, type DropdownOption } from '../components/controls/Dropdown';
import { EndCard, OfferCard, SummaryBox, type CompareDish, type CompareStats, type MarketCount } from '../components/compare/CompareCards';
import { categoryEmblemUrl, hasOwnArt, posterUrl } from '../components/DishArt';
import { marketArt } from '../components/MarketCards';
import { qs } from '../lib/api';
import { LIVE_REFRESH_MS, useApi } from '../lib/useApi';
import { categoryLabel, stallCountLabel } from '../lib/format';
import { MOTION } from '../lib/motion';
import type { Category, Market, Offer } from '../lib/types';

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
