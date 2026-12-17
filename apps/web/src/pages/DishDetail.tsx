import { useMemo, useState, type CSSProperties } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { Info } from 'lucide-react';
import { OfferCard, type CompareDish } from '../components/compare/CompareCards';
import { AnimatedNumber } from '../components/controls/AnimatedNumber';
import { SegmentedControl } from '../components/controls/SegmentedControl';
import { DishHeroArt } from '../components/DishThumb';
import { Breadcrumbs, ErrorState, PageSkeleton } from '../components/ui';
import { usePageTitle } from '../lib/pageTitle';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT, formatRating, plural } from '../lib/format';
import type { Ingredient, Offer } from '../lib/types';

export interface DishDetailData {
  dish: CompareDish;
  ingredients: Ingredient[];
  offers: Offer[];
  stats: {
    avg_price: number | null;
    min_price: number | null;
    max_price: number | null;
    listing_count: number;
    avg_rating: number | null;
    review_count: number;
    market_id: number | null;
  };
  markets: { market_id: number; name: string }[];
}

type SortKey = 'price' | 'rating' | 'market';
const SORTS: { value: SortKey; label: string }[] = [
  { value: 'price', label: 'Lowest price' },
  { value: 'rating', label: 'Top rated' },
  { value: 'market', label: 'Market' },
];

function sortOffers(offers: Offer[], key: SortKey) {
  return [...offers].sort((a, b) => {
    const d =
      key === 'price'
        ? a.price_ntd - b.price_ntd
        : key === 'rating'
          ? (b.review_count ? (b.avg_rating ?? 0) : -1) - (a.review_count ? (a.avg_rating ?? 0) : -1)
          : a.market_name.localeCompare(b.market_name);
    return d || a.price_ntd - b.price_ntd || a.stall_name.localeCompare(b.stall_name);
  });
}

/** "Yizhong Street Night Market" → "Yizhong": short enough for four market buttons side by side. */
const short = (name: string) => name.replace(' Night Market', '').replace(' Street', '');

/**
 * One dish across every stall that sells it (Update 3): the dish's cartoon,
 * large (master prompt, Task 2: the same drawing as its card on Home); a
 * summary for the market you choose; then a card per stall in the Price
 * Comparison style, each with that stall's own, different photo. Changing
 * the market or the order lets the cards fall in again, one by one.
 */
export default function DishDetail() {
  const { dishId } = useParams();
  const [sp, setSp] = useSearchParams();
  const market = sp.get('market') ?? '';
  const { data, error, loading, reload } = useApi<DishDetailData>(`/dishes/${Number(dishId) || 0}${market ? `?market=${market}` : ''}`);
  const [sort, setSort] = useState<SortKey>('price');
  usePageTitle(data?.dish.dish_name);
  const offers = data?.offers;
  const visibleOffers = useMemo(() => {
    const list = offers ?? [];
    return sortOffers(market ? list.filter((o) => String(o.market_id) === market) : list, sort);
  }, [offers, market, sort]);

  if (error) return <div className="container-page"><ErrorState error={error} onRetry={reload} /></div>;
  if (loading && !data) return <PageSkeleton />;
  const { dish, ingredients, stats, markets } = data!;
  const scopeName = markets.find((m) => String(m.market_id) === market)?.name ?? 'All markets';
  const lowest = visibleOffers.length ? Math.min(...visibleOffers.map((o) => o.price_ntd)) : 0;
  const rated = visibleOffers.filter((o) => o.avg_rating != null && o.review_count > 0).map((o) => o.avg_rating!);
  const best = rated.length ? Math.max(...rated) : null;

  const setScope = (value: string) => {
    const next = new URLSearchParams(sp);
    if (value) next.set('market', value);
    else next.delete('market');
    setSp(next, { replace: true, preventScrollReset: true });
  };

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: 'Explore', to: '/explore' }, { label: dish.dish_name }]} />

      <div className="grid gap-8 pt-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12 [&>*]:min-w-0">
        {/* The dish in general is its cartoon, the same one as its card on Home and Food. The real
            photos (with their badge and credit) belong to the stall cards under "Where to get it". */}
        <div>
          <DishHeroArt name={dish.dish_name} illustrationKey={dish.illustration_key} category={dish.category} />
        </div>
        <div>
          <span className="chip">{categoryLabel(dish.category)}</span>
          <h1 className="mt-3 text-5xl md:text-6xl" tabIndex={-1} data-page-heading>
            {dish.dish_name}
          </h1>
          <p className="mt-4 text-lg text-muted">{dish.description ?? 'No description recorded yet.'}</p>

          <h2 className="mt-6 text-sm font-bold tracking-[0.12em] uppercase">Recorded ingredients</h2>
          {ingredients.length === 0 ? (
            <p className="mt-2 rounded-xl bg-raised p-3 text-sm text-muted">
              <strong className="text-fg">Ingredients unknown.</strong> No ingredients are recorded for this dish yet.
            </p>
          ) : (
            <>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {ingredients.map((i) => (
                  <li key={i.ingredient_id} className={`chip ${i.allergen_flag ? 'chip-danger' : ''}`}>
                    {i.ingredient_name}
                    {i.allergen_flag ? <span className="font-normal text-danger">· allergen</span> : null}
                  </li>
                ))}
              </ul>
              <p className="mt-2 flex gap-1.5 text-xs text-muted">
                <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> Recorded for the dish in general. Each stall’s recipe may differ — check with
                the seller.
              </p>
            </>
          )}

          <div className="dish-summary mt-6">
            <h2 className="text-sm font-bold tracking-[0.12em] uppercase">Summary · {scopeName}</h2>
            {markets.length > 1 && (
              <SegmentedControl
                label="Market scope for the summary and the stalls"
                hideLabel
                options={[{ value: '', label: 'All', ariaLabel: 'All markets' }, ...markets.map((m) => ({ value: String(m.market_id), label: short(m.name), ariaLabel: m.name }))]}
                value={market}
                onChange={setScope}
                className="mt-3"
              />
            )}
            <dl className="dish-stats">
              <div>
                <dt>Average price</dt>
                <dd className="tabular">{stats.avg_price != null ? <AnimatedNumber value={stats.avg_price} format={formatNT} /> : '—'}</dd>
              </div>
              <div>
                <dt>From price</dt>
                <dd className="tabular">{stats.min_price != null ? <AnimatedNumber value={stats.min_price} format={formatNT} /> : '—'}</dd>
              </div>
              <div>
                <dt>Rating</dt>
                <dd className="tabular">{stats.review_count ? <AnimatedNumber value={stats.avg_rating ?? 0} format={(n) => `${formatRating(n)} ★`} /> : '—'}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-muted">
              From {plural(stats.listing_count, 'stall listing')} and {plural(stats.review_count, 'review')} in {market ? scopeName : 'all markets'}.
            </p>
          </div>
        </div>
      </div>

      <section className="mt-14" aria-labelledby="offers-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="offers-title" className="text-3xl md:text-4xl">
              Where to get it <span className="tabular text-muted">({visibleOffers.length})</span>
            </h2>
            <p className="mt-1 text-muted">Every price, photo and rating below belongs to one stall’s version. Open the details to read or write reviews.</p>
          </div>
          {visibleOffers.length > 1 && (
            <SegmentedControl label="Order the stalls by" options={SORTS} value={sort} onChange={(v) => setSort(v as SortKey)} className="dish-sort" />
          )}
        </div>
        {visibleOffers.length ? (
          <ul key={`${market}:${sort}`} className="cmp-offers cascade" aria-label={`Stalls selling ${dish.dish_name}`}>
            {visibleOffers.map((o, i) => (
              <li key={o.menu_item_id} style={{ '--i': i } as CSSProperties}>
                <OfferCard offer={o} dish={dish} lowest={lowest} best={best} many={visibleOffers.length > 1} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-muted">No stalls sell this dish in {scopeName}.</p>
        )}
      </section>
    </div>
  );
}
