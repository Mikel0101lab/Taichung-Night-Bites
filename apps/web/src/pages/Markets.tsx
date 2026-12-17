import { useParams } from 'react-router';
import { Link } from '../components/AppLink';
import { ArrowRight, Bus, CreditCard, Info, MapPin, Navigation, Sparkles, Trophy } from 'lucide-react';
import { ListingPhoto } from '../components/Photo';
import { Breadcrumbs, EmptyState, ErrorState, MarketHours, PageIntro, PageSkeleton, Reveal, Skeleton } from '../components/ui';
import { marketPhoto } from '../content/assets';
import { noteFor } from '../content/marketNotes';
import { directionsUrl } from '../content/site';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT, formatRating, plural } from '../lib/format';
import type { Market, MenuItemPreview, RatedBite, TopDish } from '../lib/types';

function MarketImage({ marketId, className = '' }: { marketId: number; className?: string }) {
  const photo = marketPhoto(marketId);
  if (!photo) return <div className={`photo-placeholder ${className}`} />;
  return <img src={photo.src} width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
}

export function Markets() {
  const { data, error, loading, reload } = useApi<{ markets: Market[] }>('/markets');
  return (
    <div className="container-page">
      <PageIntro eyebrow="Markets" title="Three night markets, three moods">
        Where each market is, how to get there, and every stall we list. Hours and transport details are approximate.
      </PageIntro>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-96 rounded-[20px]" />
          ))}
        </div>
      ) : (
        <ul className="grid gap-6 md:grid-cols-3">
          {data!.markets.map((m, i) => (
            <li key={m.market_id}>
              <Reveal delay={i * 0.05} className="h-full">
                <article className="card card-interactive relative flex h-full flex-col overflow-hidden">
                  <div className="card-media aspect-[16/10] overflow-hidden bg-raised">
                    <MarketImage marketId={m.market_id} />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-sm text-muted">
                      <span lang="zh-Hant">{noteFor(m.market_id).localName}</span> · {m.district}
                    </p>
                    <h2 className="mt-1 text-[1.75rem]">
                      <Link to={`/markets/${m.market_id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                        {m.name}
                      </Link>
                    </h2>
                    <p className="mt-2 line-clamp-3 text-muted">{m.description}</p>
                    {m.address && (
                      <p className="mt-3 flex gap-1.5 text-sm text-muted">
                        <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span>
                          {m.address}
                          {m.address_zh && <span lang="zh-Hant" className="block">{m.address_zh}</span>}
                        </span>
                      </p>
                    )}
                    <div className="mt-4">
                      <MarketHours market={m} compact />
                    </div>
                    <p className="mt-auto pt-5 text-sm font-semibold text-accent">
                      {plural(m.stall_count ?? 0, 'stall')} · {plural(m.listing_count ?? 0, 'menu listing')} <ArrowRight className="inline" size={15} aria-hidden="true" />
                    </p>
                  </div>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface MarketDetailData {
  market: Market;
  stalls: { stall_id: number; stall_name: string; location_note: string | null; menu_items: MenuItemPreview[] }[];
  topDishes: TopDish[];
  topBites: RatedBite[];
  moreToExplore: RatedBite[];
  noPeanutDishes: { dish_id: number; dish_name: string; category: string }[];
  minReviews: number;
}

export function MarketDetail() {
  const { marketId } = useParams();
  const { data, error, loading, reload } = useApi<MarketDetailData>(`/markets/${Number(marketId) || 0}`);
  if (error) return <div className="container-page"><ErrorState error={error} onRetry={reload} /></div>;
  if (loading && !data) return <PageSkeleton />;
  const { market, stalls, topDishes, topBites, moreToExplore, noPeanutDishes, minReviews } = data!;
  const note = noteFor(market.market_id);
  const topIds = new Set(topDishes.map((t) => t.dish_id));

  return (
    <>
      <section className="on-night relative overflow-hidden bg-night text-on-night">
        <div className="absolute inset-0 opacity-75">
          <MarketImage marketId={market.market_id} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/70 to-night/30" />
        <div className="container-page relative pb-12">
          <div className="[&_a:hover]:text-on-night [&_a]:text-on-night/75 [&_nav]:text-on-night/75 [&_span[aria-current]]:text-on-night">
            <Breadcrumbs items={[{ label: 'Markets', to: '/markets' }, { label: market.name }]} />
          </div>
          <p className="mt-16 text-night-accent">
            <span lang="zh-Hant">{note.localName}</span> · {market.district}
          </p>
          <h1 className="mt-2 text-5xl md:text-6xl" tabIndex={-1} data-page-heading>
            {market.name}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-on-night/85">{market.description ?? 'No description recorded yet.'}</p>
        </div>
      </section>

      <div className="container-page mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-12">
          <section aria-labelledby="top-title">
            <div className="flex items-center gap-2">
              <Trophy className="text-accent" size={22} aria-hidden="true" />
              <h2 id="top-title" className="text-3xl">
                Top-rated bites
              </h2>
            </div>
            <p className="mt-1 text-sm text-muted">At least {minReviews} reviews · reviews pooled across all stalls here · ties share a rank</p>
            {topBites.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No dish qualifies yet">A dish needs at least {minReviews} reviews in this market to be ranked.</EmptyState>
              </div>
            ) : (
              <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {topBites.map((t) => (
                  <li key={t.dish_id}>
                    <Link to={`/dishes/${t.dish_id}?market=${market.market_id}`} className="card card-interactive flex h-full items-center gap-4 p-3">
                      <span className="card-media h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                        <ListingPhoto coverKey={t.photo_key} refPhoto={t.ref_photo} refCredit={t.ref_credit} alt={`${t.dish_name}${t.photo_stall ? ` from ${t.photo_stall}` : ''}`} compact />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-lg leading-snug font-bold">{t.dish_name}</span>
                        <span className="tabular block text-sm text-muted">
                          <strong className="text-fg">{formatRating(t.avg_rating)} ★</strong> · {plural(t.review_count, 'review')}
                        </span>
                        <span className="tabular block text-sm text-muted">avg {formatNT(t.avg_price)}</span>
                        {topIds.has(t.dish_id) && (
                          <span className="chip chip-accent mt-1">
                            <Trophy size={12} aria-hidden="true" /> Top dish
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {moreToExplore.length > 0 && (
              <div className="mt-6">
                <h3 className="flex items-center gap-2 text-lg font-bold">
                  <Sparkles size={18} className="text-accent" aria-hidden="true" /> More to explore
                </h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {moreToExplore.map((d) => (
                    <li key={d.dish_id}>
                      <Link to={`/dishes/${d.dish_id}?market=${market.market_id}`} className="chip min-h-10 border border-line bg-surface px-4 text-[0.92rem] hover:border-fg">
                        {d.dish_name} <span className="font-normal text-muted">· {d.review_count ? plural(d.review_count, 'review') : 'new'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section aria-labelledby="stalls-title">
            <h2 id="stalls-title" className="text-3xl">
              Stalls <span className="tabular text-muted">({stalls.length})</span>
            </h2>
            <p className="mt-1 text-sm text-muted">Market hours do not guarantee each stall is open.</p>
            {stalls.length === 0 ? (
              <div className="mt-4"><EmptyState title="No stalls listed yet" /></div>
            ) : (
              <ul className="mt-5 grid gap-4 md:grid-cols-2">
                {stalls.map((s) => (
                  <li key={s.stall_id} className="card flex flex-col p-5">
                    <h3 className="text-2xl">
                      <Link to={`/stalls/${s.stall_id}`} className="hover:text-accent">
                        {s.stall_name}
                      </Link>
                    </h3>
                    {s.location_note && <p className="mt-0.5 text-sm text-muted">{s.location_note}</p>}
                    <ul className="mt-3 divide-y divide-line text-[0.95rem]">
                      {s.menu_items.slice(0, 4).map((mi) => (
                        <li key={mi.menu_item_id} className="flex items-center justify-between gap-3 py-2">
                          <Link to={`/menu-items/${mi.menu_item_id}`} className="hover:text-accent hover:underline">
                            {mi.item_name}
                          </Link>
                          <span className="tabular font-semibold">
                            {!mi.is_available && <span className="chip chip-warning mr-2">Sold out</span>}
                            {formatNT(mi.price_ntd)}
                          </span>
                        </li>
                      ))}
                      {s.menu_items.length === 0 && <li className="py-2 text-muted">No menu items yet.</li>}
                    </ul>
                    <Link to={`/stalls/${s.stall_id}`} className="link mt-auto pt-3 text-sm">
                      View stall{s.menu_items.length > 4 ? ` (${s.menu_items.length} items)` : ''}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="peanut-title">
            <h2 id="peanut-title" className="text-3xl">
              No peanuts listed here
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Dishes sold in this market whose recorded ingredients do not include peanut. Dishes with unknown ingredients are left out. Ingredients are
              recorded per dish and may vary by stall — always check with the seller if you have an allergy.
            </p>
            {noPeanutDishes.length === 0 ? (
              <p className="mt-4 text-muted">No dishes qualify.</p>
            ) : (
              <ul className="mt-4 flex flex-wrap gap-2">
                {noPeanutDishes.map((d) => (
                  <li key={d.dish_id}>
                    <Link to={`/dishes/${d.dish_id}?market=${market.market_id}`} className="chip min-h-10 border border-line bg-surface px-4 text-[0.92rem] hover:border-fg">
                      {d.dish_name} <span className="font-normal text-muted">· {categoryLabel(d.category)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Visiting information">
          <div className="card space-y-5 p-6">
            <h2 className="text-2xl">Visiting</h2>
            <MarketHours market={market} />
            <dl className="space-y-4 text-[0.95rem]">
              <div className="flex gap-3">
                <MapPin size={19} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <dt className="font-semibold">Address</dt>
                  <dd className="text-muted">
                    {market.address ?? 'Unknown'}
                    {market.address_zh && <span lang="zh-Hant" className="block">{market.address_zh}</span>}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Bus size={19} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <dt className="font-semibold">Transport</dt>
                  <dd className="text-muted">{market.transport_info ?? 'Unknown'}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <CreditCard size={19} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <dt className="font-semibold">Payment</dt>
                  <dd className="text-muted">{market.payment_info ?? 'Unknown'}</dd>
                </div>
              </div>
            </dl>
            {market.address && (
              <a className="btn btn-primary w-full" href={directionsUrl(market.address_zh || market.address)} target="_blank" rel="noopener noreferrer">
                <Navigation size={16} aria-hidden="true" /> Directions
                <span className="sr-only"> to {market.name} (opens Google Maps in a new tab)</span>
              </a>
            )}
            {!note.verified && (
              <p className="flex gap-2 rounded-xl bg-raised p-3 text-sm text-muted">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                Addresses are given at street level. Hours, transport, and payment details are approximate — check a current source before you go.
              </p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
