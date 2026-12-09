import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ArrowDown, ArrowUp, Info } from 'lucide-react';
import { AddToPlanButton } from '../components/AddToPlan';
import { ListingPhoto } from '../components/Photo';
import { Breadcrumbs, ErrorState, PageSkeleton, RatingSummary } from '../components/ui';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT, formatRating, plural } from '../lib/format';
import type { Category, Ingredient, Offer } from '../lib/types';

export interface DishDetailData {
  dish: { dish_id: number; dish_name: string; description: string | null; category: Category };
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

/** Sortable list of stall offers: table rows on desktop, cards on mobile. */
export function OffersList({ offers, compact = false }: { offers: Offer[]; compact?: boolean }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'price', dir: 1 });
  const sorted = useMemo(() => {
    const copy = [...offers];
    copy.sort((a, b) => {
      let d = 0;
      if (sort.key === 'price') d = a.price_ntd - b.price_ntd;
      if (sort.key === 'rating') d = (a.avg_rating ?? -1) - (b.avg_rating ?? -1);
      if (sort.key === 'market') d = a.market_name.localeCompare(b.market_name) || a.stall_name.localeCompare(b.stall_name);
      return d * sort.dir || a.stall_name.localeCompare(b.stall_name);
    });
    return copy;
  }, [offers, sort]);

  const header = (key: SortKey, label: string, align = 'text-left') => {
    const active = sort.key === key;
    return (
      <th scope="col" className={`py-3 font-semibold ${align}`} aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
        <button
          className="inline-flex min-h-9 items-center gap-1 rounded hover:text-accent"
          onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((s.dir * -1) as 1 | -1) : key === 'rating' ? -1 : 1 }))}
        >
          {label}
          {active ? sort.dir === 1 ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" /> : null}
        </button>
      </th>
    );
  };

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block">
        <table className="w-full border-collapse text-[0.95rem]">
          <caption className="sr-only">Stalls selling this dish. Column headers sort the list.</caption>
          <thead className="border-b-2 border-fg text-sm text-muted">
            <tr>
              {header('market', 'Market · Stall')}
              {header('price', 'Stall price', 'text-right')}
              {header('rating', 'Rating (this stall)')}
              <th scope="col" className="py-3 text-right font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((o) => (
              <tr key={o.menu_item_id} className="border-b border-dashed border-line align-middle">
                <td className="py-3.5 pr-4">
                  <span className="flex items-center gap-3">
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                      <ListingPhoto coverKey={o.cover_key} refPhoto={o.ref_photo} refCredit={o.ref_credit} alt={o.cover_alt || `${o.item_name} at ${o.stall_name}`} compact />
                    </span>
                    <span>
                      <span className="block text-sm text-muted">{o.market_name}</span>
                      <Link to={`/stalls/${o.stall_id}`} className="font-semibold hover:text-accent hover:underline">
                        {o.stall_name}
                      </Link>
                    </span>
                  </span>
                </td>
                <td className="tabular py-3.5 pr-6 text-right text-lg font-semibold">{formatNT(o.price_ntd)}</td>
                <td className="py-3.5 pr-4">
                  <RatingSummary avg={o.avg_rating} count={o.review_count} />
                </td>
                <td className="py-3.5 text-right whitespace-nowrap">
                  <Link to={`/menu-items/${o.menu_item_id}`} className="btn btn-secondary btn-sm">
                    Details<span className="sr-only"> for {o.stall_name}</span>
                  </Link>
                  {!compact && (
                    <span className="ml-2 inline-flex">
                      <AddToPlanButton menuItemId={o.menu_item_id} itemName={`${o.item_name} (${o.stall_name})`} available={!!o.is_available} small />
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden">
        <label className="mb-3 flex items-center gap-2 text-sm">
          <span className="font-semibold">Sort</span>
          <select
            className="input min-h-10 py-1"
            value={`${sort.key}:${sort.dir}`}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(':');
              setSort({ key: key as SortKey, dir: Number(dir) as 1 | -1 });
            }}
          >
            <option value="price:1">Price: low to high</option>
            <option value="price:-1">Price: high to low</option>
            <option value="rating:-1">Rating: high to low</option>
            <option value="market:1">Market</option>
          </select>
        </label>
        <ul className="space-y-3">
          {sorted.map((o) => (
            <li key={o.menu_item_id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg">
                  <ListingPhoto coverKey={o.cover_key} refPhoto={o.ref_photo} refCredit={o.ref_credit} alt={o.cover_alt || `${o.item_name} at ${o.stall_name}`} compact />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-muted">{o.market_name}</p>
                  <Link to={`/stalls/${o.stall_id}`} className="text-lg font-semibold hover:text-accent">
                    {o.stall_name}
                  </Link>
                </div>
                <p className="tabular text-xl font-semibold">{formatNT(o.price_ntd)}</p>
              </div>
              <div className="mt-2">
                <RatingSummary avg={o.avg_rating} count={o.review_count} scope="this stall" />
              </div>
              <div className="mt-3 flex gap-2">
                <Link to={`/menu-items/${o.menu_item_id}`} className="btn btn-secondary btn-sm flex-1">
                  Details
                </Link>
                {!compact && <AddToPlanButton menuItemId={o.menu_item_id} itemName={`${o.item_name} (${o.stall_name})`} available={!!o.is_available} small />}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export default function DishDetail() {
  const { dishId } = useParams();
  const [sp, setSp] = useSearchParams();
  const market = sp.get('market') ?? '';
  const { data, error, loading, reload } = useApi<DishDetailData>(`/dishes/${Number(dishId) || 0}${market ? `?market=${market}` : ''}`);

  if (error) return <div className="container-page"><ErrorState error={error} onRetry={reload} /></div>;
  if (loading && !data) return <PageSkeleton />;
  const { dish, ingredients, offers, stats, markets } = data!;
  const scopeName = markets.find((m) => String(m.market_id) === market)?.name ?? 'All markets';
  const visibleOffers = market ? offers.filter((o) => String(o.market_id) === market) : offers;
  const cover = visibleOffers.find((o) => o.cover_key) ?? offers.find((o) => o.cover_key);

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: 'Explore', to: '/explore' }, { label: dish.dish_name }]} />

      <div className="grid gap-8 pt-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-line">
            <ListingPhoto coverKey={cover?.cover_key} refPhoto={cover ? cover.ref_photo : offers[0]?.ref_photo} refCredit={cover ? cover.ref_credit : offers[0]?.ref_credit} alt={cover?.cover_alt || `${dish.dish_name} at ${cover?.stall_name ?? ''}`} size="full" priority />
          </div>
          {cover && <p className="mt-2 text-xs text-muted">Photo from {cover.stall_name}.</p>}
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

          <div className="mt-6 rounded-[16px] border border-line bg-raised p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold tracking-[0.12em] uppercase">Summary · {scopeName}</h2>
              <label className="flex items-center gap-2 text-sm">
                <span className="sr-only">Market scope for statistics</span>
                <select
                  className="input min-h-10 py-1"
                  value={market}
                  onChange={(e) => {
                    const next = new URLSearchParams(sp);
                    if (e.target.value) next.set('market', e.target.value);
                    else next.delete('market');
                    setSp(next, { replace: true });
                  }}
                >
                  <option value="">All markets</option>
                  {markets.map((m) => (
                    <option key={m.market_id} value={m.market_id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-muted">Average price</dt>
                <dd className="tabular text-3xl font-bold">{formatNT(stats.avg_price)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">From price</dt>
                <dd className="tabular text-3xl font-bold">{formatNT(stats.min_price)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Rating</dt>
                <dd className="tabular text-3xl font-bold">{stats.review_count ? `${formatRating(stats.avg_rating)} ★` : '—'}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-muted">
              From {plural(stats.listing_count, 'stall listing')} and {plural(stats.review_count, 'review')} in {scopeName.toLowerCase() === 'all markets' ? 'all markets' : scopeName}.
            </p>
          </div>
        </div>
      </div>

      <section className="mt-14" aria-labelledby="offers-title">
        <h2 id="offers-title" className="text-3xl md:text-4xl">
          Where to get it <span className="tabular text-muted">({visibleOffers.length})</span>
        </h2>
        <p className="mt-1 text-muted">Every price, photo, and rating below belongs to one stall’s version. Open the details to read or write reviews.</p>
        <div className="mt-6">
          {visibleOffers.length ? <OffersList offers={visibleOffers} /> : <p className="text-muted">No stalls sell this dish in {scopeName}.</p>}
        </div>
      </section>
    </div>
  );
}
