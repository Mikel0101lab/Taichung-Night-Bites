import { useState, type CSSProperties, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowDownAZ, ArrowDownWideNarrow, ArrowUpNarrowWide, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { PosterCard } from '../components/PosterCard';
import { CategoryPicker } from '../components/CategoryPicker';
import { MarketPicker } from '../components/MarketCards';
import { IngredientRail } from '../components/IngredientRail';
import { AnimatedNumber } from '../components/controls/AnimatedNumber';
import { Dropdown, type DropdownOption } from '../components/controls/Dropdown';
import { EmptyState, ErrorState, Pagination, Skeleton } from '../components/ui';
import { useApi } from '../lib/useApi';
import { SORTS, useExploreState } from '../lib/useExploreState';
import { plural } from '../lib/format';
import type { ExploreDish, Ingredient, Market } from '../lib/types';

// The sort box (Update 3 follow-up): the site's animated picker, an icon per order, and a short
// name on the closed box so "Average price: low to high" is never cut off there.
const SORT_ICON: Record<string, ReactNode> = {
  rating: <Star size={17} />,
  price_asc: <ArrowUpNarrowWide size={18} />,
  price_desc: <ArrowDownWideNarrow size={18} />,
  name: <ArrowDownAZ size={18} />,
};
const SORT_SHORT: Record<string, string> = { price_asc: 'Lowest price', price_desc: 'Highest price' };
const SORT_OPTIONS: DropdownOption[] = SORTS.map((o) => ({ ...o, short: SORT_SHORT[o.value], icon: SORT_ICON[o.value] }));

function Toolbar({ s }: { s: ReturnType<typeof useExploreState> }) {
  return (
    <div className="card flex flex-col gap-3 rounded-[24px] p-2.5 md:flex-row md:flex-wrap md:items-end lg:flex-nowrap" role="search" aria-label="Search and price">
      <label className="flex-1 md:basis-full lg:basis-0">
        <span className="sr-only">Search dishes, descriptions, or stall names</span>
        <span className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" size={19} aria-hidden="true" />
          <input
            type="search"
            maxLength={80}
            className="input !rounded-full pl-11"
            placeholder="Search dishes, descriptions, or stall names"
            value={s.query}
            onChange={(e) => s.setQuery(e.target.value)}
          />
        </span>
      </label>
      <fieldset className="md:w-[300px]" aria-describedby="avg-help">
        <legend className="sr-only">Average price (NT$)</legend>
        <div className="flex items-center gap-2">
          <span className="pl-2 text-sm font-semibold whitespace-nowrap text-muted">Average NT$</span>
          <label className="flex-1">
            <span className="sr-only">Minimum average price</span>
            <input
              className="input tabular !rounded-full"
              inputMode="numeric"
              type="number"
              min={0}
              max={100000}
              placeholder="Min"
              value={s.min}
              onChange={(e) => s.setMin(e.target.value)}
            />
          </label>
          <span aria-hidden="true">–</span>
          <label className="flex-1">
            <span className="sr-only">Maximum average price</span>
            <input
              className="input tabular !rounded-full"
              inputMode="numeric"
              type="number"
              min={0}
              max={100000}
              placeholder="Max"
              value={s.max}
              onChange={(e) => s.setMax(e.target.value)}
            />
          </label>
        </div>
      </fieldset>
      <Dropdown
        id="explore-sort"
        label="Sort by"
        size="compact"
        options={SORT_OPTIONS}
        value={s.applied.sort}
        onChange={(v) => s.set({ sort: v })}
        className="explore-sort md:min-w-[260px] md:flex-1 lg:w-[272px] lg:flex-none"
      />
    </div>
  );
}

export default function Explore() {
  const markets = useApi<{ markets: Market[] }>('/markets');
  const ingredients = useApi<{ ingredients: Ingredient[] }>('/ingredients');
  const marketList = markets.data?.markets ?? [];
  const s = useExploreState(markets.data?.markets);
  const result = useApi<{ dishes: ExploreDish[]; total: number; page: number; pageSize: number }>(s.path);
  const peanut = ingredients.data?.ingredients.find((i) => i.ingredient_name === 'peanut');
  const peanutId = peanut ? String(peanut.ingredient_id) : null;
  const marketName = marketList.find((m) => String(m.market_id) === s.applied.market)?.name;
  const scopeLabel = marketName ? marketName.replace(' Night Market', '') : 'all markets';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const data = result.data;

  const rail = (headingId: string) => (
    <IngredientRail
      ingredients={ingredients.data?.ingredients ?? []}
      exclude={s.applied.exclude}
      onToggle={s.toggleExclude}
      onClear={() => s.set({ exclude: [] })}
      peanutId={peanutId}
      headingId={headingId}
    />
  );

  return (
    <div className="container-wide pb-6">
      <header className="pt-10 pb-6 md:pt-14">
        <h1 data-page-heading tabIndex={-1} className="section-title !text-[clamp(2.3rem,4vw,3.4rem)]">
          What are you hungry for?
        </h1>
        <p className="mt-3 max-w-2xl text-[1.02rem] text-muted">One card per dish. Prices and ratings come from the stalls in the market you choose.</p>
      </header>

      <Toolbar s={s} />
      <p id="avg-help" className="mt-2 px-2 text-xs text-muted">
        Average price is the mean of the stall prices for a dish in the selected market. Both ends are included.
      </p>

      <section className="mt-7" aria-label="Choose a market">
        {markets.error ? (
          <ErrorState error={markets.error} onRetry={markets.reload} title="Markets could not load" />
        ) : !markets.data ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[136px] rounded-[20px]" />
            ))}
          </div>
        ) : (
          <MarketPicker markets={marketList} selected={s.applied.market} onSelect={(market) => s.set({ market })} />
        )}
      </section>

      <div className="mt-8">
        <CategoryPicker mode="radio" value={s.applied.category} onChange={(category) => s.set({ category })} name="explore-category" />
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rail sticky hidden p-5 lg:block" style={{ top: 'calc(var(--header-h) + 16px)' }} aria-labelledby="rail-title">
          {rail('rail-title')}
        </aside>

        <section aria-labelledby="results-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="results-title" className="font-sans text-base font-semibold" aria-live="polite">
              {result.loading && !data ? (
                'Loading dishes…'
              ) : data ? (
                <>
                  <AnimatedNumber value={data.total} /> {data.total === 1 ? 'dish' : 'dishes'} in {scopeLabel}
                </>
              ) : (
                ''
              )}
            </h2>
            <button className="btn btn-secondary btn-sm lg:hidden" onClick={() => setDrawerOpen(true)} aria-haspopup="dialog">
              <SlidersHorizontal size={17} aria-hidden="true" /> Leave out{s.applied.exclude.length ? ` (${s.applied.exclude.length})` : ''}
            </button>
          </div>

          {result.error ? (
            <ErrorState error={result.error} onRetry={result.reload} title="Dishes could not load" />
          ) : !data ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5" role="status" aria-label="Loading dishes">
              {Array.from({ length: 10 }, (_, i) => (
                <Skeleton key={i} className="aspect-[4/5] rounded-[20px]" />
              ))}
            </div>
          ) : data.dishes.length === 0 ? (
            <EmptyState
              title={s.page > 1 && data.total === 0 ? 'This page is empty' : 'No dishes match these filters'}
              action={
                <button className="btn btn-primary" onClick={s.clearAll}>
                  Clear all filters
                </button>
              }
            >
              Try a wider price range, another market or category, or fewer ingredients to leave out.
            </EmptyState>
          ) : (
            // Update 3: a new set of dishes (another category, market, price or page) falls in card by
            // card; while the next set loads, the current cards dip and fade a little and keep their place.
            <ul
              key={data.dishes.map((d) => d.dish_id).join('-')}
              className={`cascade grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5 ${result.loading ? 'cascade-waiting' : ''}`}
              aria-busy={result.loading}
              aria-label={`Dishes in ${scopeLabel}`}
            >
              {data.dishes.map((d, i) => (
                <li key={d.dish_id} className="h-full" style={{ '--i': i } as CSSProperties}>
                  <PosterCard
                    dish={d}
                    to={`/dishes/${d.dish_id}${s.applied.market ? `?market=${s.applied.market}` : ''}`}
                    price={d.avg_price}
                    priceKind="avg"
                    note={d.matched_stalls?.length ? `Matched stall: ${d.matched_stalls.join(', ')}` : undefined}
                  />
                </li>
              ))}
            </ul>
          )}
          {data && <Pagination page={s.page} total={data.total} pageSize={data.pageSize} onPage={s.setPage} />}
          <p className="mt-10 text-sm text-muted">
            <strong className="text-fg">Average price</strong> is the mean of the stall prices for a dish in scope. Open a dish to see each stall’s own
            price, range, and reviews.
          </p>
        </section>
      </div>

      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/50" />
          <Dialog.Content className="sheet-bottom fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-[24px] bg-canvas">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <Dialog.Title className="text-2xl font-semibold">Ingredients</Dialog.Title>
              <Dialog.Close className="icon-btn" aria-label="Close ingredients">
                <X size={20} />
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">Pressed ingredients hide dishes that list them. Changes apply at once.</Dialog.Description>
            <div className="overflow-y-auto px-5 py-5">{rail('drawer-rail-title')}</div>
            <div className="safe-bottom border-t border-line px-5 pt-3">
              <button className="btn btn-primary w-full" onClick={() => setDrawerOpen(false)}>
                Show {data ? plural(data.total, 'dish', 'dishes') : 'dishes'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
