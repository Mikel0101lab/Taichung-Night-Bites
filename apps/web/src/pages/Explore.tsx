import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Info, SlidersHorizontal, X } from 'lucide-react';
import { DishCard } from '../components/DishCard';
import { CardGridSkeleton, EmptyState, ErrorState, PageIntro, Pagination } from '../components/ui';
import { qs } from '../lib/api';
import { useApi } from '../lib/useApi';
import { CATEGORIES, type ExploreDish, type Ingredient, type Market } from '../lib/types';
import { categoryLabel, plural } from '../lib/format';

interface Filters {
  q: string;
  market: string;
  category: string;
  min: string;
  max: string;
  exclude: string[]; // ingredient ids
  sort: string;
}

const DEFAULTS: Filters = { q: '', market: '', category: '', min: '', max: '', exclude: [], sort: 'rating' };
const SORTS = [
  { value: 'rating', label: 'Highest rated' },
  { value: 'price_asc', label: 'Average price: low to high' },
  { value: 'price_desc', label: 'Average price: high to low' },
  { value: 'name', label: 'Name (A–Z)' },
];

function readFilters(sp: URLSearchParams): Filters {
  return {
    q: sp.get('q') ?? '',
    market: sp.get('market') ?? '',
    category: sp.get('category') ?? '',
    min: sp.get('min') ?? '',
    max: sp.get('max') ?? '',
    exclude: (sp.get('exclude') ?? '').split(',').filter(Boolean),
    sort: sp.get('sort') ?? 'rating',
  };
}

function FilterControls({
  value,
  onChange,
  markets,
  ingredients,
  peanutId,
  idPrefix,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  markets: Market[];
  ingredients: Ingredient[];
  peanutId: string | null;
  idPrefix: string;
}) {
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });
  const toggleExclude = (id: string) =>
    set({ exclude: value.exclude.includes(id) ? value.exclude.filter((x) => x !== id) : [...value.exclude, id] });
  const otherIngredients = ingredients.filter((i) => String(i.ingredient_id) !== peanutId);

  return (
    <div className="space-y-6">
      <div>
        <label className="field-label" htmlFor={`${idPrefix}-market`}>
          Market
        </label>
        <select id={`${idPrefix}-market`} className="input" value={value.market} onChange={(e) => set({ market: e.target.value })}>
          <option value="">All markets</option>
          {markets.map((m) => (
            <option key={m.market_id} value={m.market_id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="field-label">Category</legend>
        <div className="flex flex-wrap gap-2">
          {['', ...CATEGORIES].map((c) => (
            <label key={c || 'all'} className="cursor-pointer">
              <input type="radio" name={`${idPrefix}-category`} className="peer sr-only" checked={value.category === c} onChange={() => set({ category: c })} />
              <span className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-3.5 text-sm font-semibold transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-3 peer-focus-visible:outline-accent">
                {c ? categoryLabel(c) : 'All'}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="field-label">Average price (NT$)</legend>
        <div className="flex items-center gap-2">
          <label className="flex-1">
            <span className="sr-only">Minimum average price</span>
            <input className="input tabular" inputMode="numeric" type="number" min={0} placeholder="Min" value={value.min} onChange={(e) => set({ min: e.target.value })} />
          </label>
          <span aria-hidden="true">–</span>
          <label className="flex-1">
            <span className="sr-only">Maximum average price</span>
            <input className="input tabular" inputMode="numeric" type="number" min={0} placeholder="Max" value={value.max} onChange={(e) => set({ max: e.target.value })} />
          </label>
        </div>
        <p className="mt-1.5 text-xs text-muted">Inclusive. Uses the dish’s average across stalls in the selected market.</p>
      </fieldset>

      <fieldset>
        <legend className="field-label">Ingredients</legend>
        {peanutId && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3">
            <input type="checkbox" className="h-5 w-5 accent-[var(--tnb-accent)]" checked={value.exclude.includes(peanutId)} onChange={() => toggleExclude(peanutId)} />
            <span className="font-semibold">No peanuts listed</span>
          </label>
        )}
        <details className="mt-2 group">
          <summary className="cursor-pointer py-2 text-sm font-semibold text-accent">Exclude other ingredients</summary>
          <div className="mt-1 grid max-h-56 grid-cols-2 gap-1 overflow-auto pr-1">
            {otherIngredients.map((i) => (
              <label key={i.ingredient_id} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-[var(--tnb-accent)]" checked={value.exclude.includes(String(i.ingredient_id))} onChange={() => toggleExclude(String(i.ingredient_id))} />
                <span>{i.ingredient_name}</span>
              </label>
            ))}
          </div>
        </details>
        {value.exclude.length > 0 && (
          <p className="mt-2 flex gap-1.5 rounded-lg bg-raised p-2.5 text-xs text-muted">
            <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            Based on each dish’s recorded ingredients. Recipes may vary by stall — always check with the seller. Dishes with unknown ingredients are hidden.
          </p>
        )}
      </fieldset>
    </div>
  );
}

export default function Explore() {
  const [sp, setSp] = useSearchParams();
  const applied = useMemo(() => readFilters(sp), [sp]);
  const page = Math.max(1, Number(sp.get('page') ?? 1) || 1);

  const markets = useApi<{ markets: Market[] }>('/markets');
  const ingredients = useApi<{ ingredients: Ingredient[] }>('/ingredients');
  const peanut = ingredients.data?.ingredients.find((i) => i.ingredient_name === 'peanut');
  const peanutId = peanut ? String(peanut.ingredient_id) : null;

  const path = `/dishes${qs({
    q: applied.q,
    market: applied.market,
    category: applied.category,
    min: applied.min,
    max: applied.max,
    exclude: applied.exclude.join(','),
    sort: applied.sort,
    page,
  })}`;
  const result = useApi<{ dishes: ExploreDish[]; total: number; page: number; pageSize: number }>(path);

  const apply = (f: Filters, nextPage = 1) => {
    const next = new URLSearchParams();
    if (f.q.trim()) next.set('q', f.q.trim());
    if (f.market) next.set('market', f.market);
    if (f.category) next.set('category', f.category);
    if (f.min) next.set('min', f.min);
    if (f.max) next.set('max', f.max);
    if (f.exclude.length) next.set('exclude', f.exclude.join(','));
    if (f.sort !== 'rating') next.set('sort', f.sort);
    if (nextPage > 1) next.set('page', String(nextPage));
    setSp(next);
  };

  // Search box: debounced, keeps typing smooth.
  const [query, setQuery] = useState(applied.q);
  useEffect(() => setQuery(applied.q), [applied.q]);
  useEffect(() => {
    if (query === applied.q) return;
    const t = window.setTimeout(() => apply({ ...applied, q: query }), 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Mobile drawer edits a DRAFT; only Apply changes the URL.
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(applied);
  useEffect(() => {
    if (drawerOpen) setDraft(applied);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  const marketList = markets.data?.markets ?? [];
  const marketName = marketList.find((m) => String(m.market_id) === applied.market)?.name;
  const scopeLabel = marketName ? marketName.replace(' Night Market', '') : 'all markets';
  const activeCount = [applied.market, applied.category, applied.min, applied.max].filter(Boolean).length + applied.exclude.length;
  const data = result.data;

  return (
    <div className="container-page">
      <PageIntro eyebrow="Explore food" title="What are you hungry for?">
        One card per dish. Prices and ratings are calculated from the stalls in the market you choose.
      </PageIntro>

      <div className="sticky top-[72px] z-30 -mx-4 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur-md md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex-1">
            <span className="sr-only">Search dishes, descriptions, or stall names</span>
            <input
              type="search"
              className="input"
              placeholder="Search dishes, descriptions, or stall names"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <label className="flex-1 sm:w-64">
              <span className="sr-only">Sort by</span>
              <select className="input" value={applied.sort} onChange={(e) => apply({ ...applied, sort: e.target.value })}>
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-secondary lg:hidden" onClick={() => setDrawerOpen(true)} aria-haspopup="dialog">
              <SlidersHorizontal size={18} aria-hidden="true" /> Filters{activeCount ? ` (${activeCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="card sticky top-24 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-sans text-base font-bold">Filters</h2>
              {activeCount > 0 && (
                <button className="text-sm font-semibold text-accent hover:underline" onClick={() => apply({ ...DEFAULTS, q: applied.q, sort: applied.sort })}>
                  Reset
                </button>
              )}
            </div>
            <FilterControls value={applied} onChange={(f) => apply(f)} markets={marketList} ingredients={ingredients.data?.ingredients ?? []} peanutId={peanutId} idPrefix="desk" />
          </div>
        </aside>

        <section aria-labelledby="results-title">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="results-title" className="font-sans text-base font-semibold" aria-live="polite">
              {result.loading && !data ? 'Loading dishes…' : data ? `${plural(data.total, 'dish', 'dishes')} · ${scopeLabel}` : ''}
            </h2>
            <p className="text-sm text-muted">Rating = all reviews of this dish at stalls in {scopeLabel}.</p>
          </div>

          {result.error ? (
            <ErrorState error={result.error} onRetry={result.reload} title="Dishes could not load" />
          ) : !data ? (
            <CardGridSkeleton />
          ) : data.dishes.length === 0 ? (
            <EmptyState
              title={page > 1 && data.total === 0 ? 'This page is empty' : 'No dishes match these filters'}
              action={
                <button className="btn btn-primary" onClick={() => apply({ ...DEFAULTS })}>
                  Clear all filters
                </button>
              }
            >
              Try a wider price range, another market, or fewer excluded ingredients.
            </EmptyState>
          ) : (
            <div
              key={data.dishes.map((d) => d.dish_id).join('-')}
              className={`anim-results grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${result.loading ? 'opacity-60 transition-opacity' : ''}`}
              aria-busy={result.loading}
            >
              {data.dishes.map((d) => (
                <DishCard key={d.dish_id} dish={d} scopeLabel={scopeLabel} marketId={applied.market ? Number(applied.market) : undefined} />
              ))}
            </div>
          )}
          {data && <Pagination page={page} total={data.total} pageSize={data.pageSize} onPage={(p) => apply(applied, p)} />}
          <p className="mt-10 text-sm text-muted">
            <strong className="text-fg">Average price</strong> is the mean of the stall prices for a dish in scope. <strong className="text-fg">Price range</strong>{' '}
            runs from the cheapest (“from” price) to the most expensive stall. Open a dish to see each stall’s own price.
          </p>
        </section>
      </div>

      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/50" />
          <Dialog.Content className="sheet-bottom fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-[24px] bg-canvas">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <Dialog.Title className="text-2xl font-bold">Filters</Dialog.Title>
            <Dialog.Close className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised" aria-label="Close filters">
              <X size={20} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Changes apply when you press Apply.</Dialog.Description>
          <div className="overflow-y-auto px-5 py-5">
            <FilterControls value={draft} onChange={setDraft} markets={marketList} ingredients={ingredients.data?.ingredients ?? []} peanutId={peanutId} idPrefix="drawer" />
          </div>
          <div className="safe-bottom flex gap-3 border-t border-line px-5 pt-3">
            <button className="btn btn-secondary flex-1" onClick={() => setDraft({ ...DEFAULTS, q: applied.q, sort: applied.sort })}>
              Reset
            </button>
            <button
              className="btn btn-primary flex-[2]"
              onClick={() => {
                apply(draft);
                setDrawerOpen(false);
              }}
            >
              Apply filters
            </button>
          </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
