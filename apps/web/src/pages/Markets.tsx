import { Link, useParams } from 'react-router';
import { ArrowRight, Bus, CreditCard, ExternalLink, Info, MapPin, Trophy } from 'lucide-react';
import { NightStreet } from '../components/Art';
import { Breadcrumbs, DishMedia, EmptyState, ErrorState, MarketHours, PageIntro, PageSkeleton, Reveal, Skeleton } from '../components/ui';
import { noteFor } from '../content/marketNotes';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT, formatRating, plural } from '../lib/format';
import type { Market, MenuItemPreview, TopDish } from '../lib/types';

export function Markets() {
  const { data, error, loading, reload } = useApi<{ markets: Market[] }>('/markets');
  return (
    <div className="container-page">
      <PageIntro eyebrow="Markets" title="Three night markets, three moods">
        Hours, transport, payment, and every stall we list — with the honest caveat that market details are approximate.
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
                  <div className="card-media aspect-[16/10] overflow-hidden">
                    <NightStreet seed={m.market_id} className="h-full w-full" />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-sm text-muted">
                      {noteFor(m.market_id).localName} · {m.district}
                    </p>
                    <h2 className="mt-1 text-[1.75rem]">
                      <Link to={`/markets/${m.market_id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                        {m.name}
                      </Link>
                    </h2>
                    <p className="mt-2 line-clamp-3 text-muted">{m.description}</p>
                    <div className="mt-4">
                      <MarketHours market={m} compact />
                    </div>
                    <p className="mt-auto pt-5 text-sm font-semibold text-ember">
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
  noPeanutDishes: { dish_id: number; dish_name: string; category: string }[];
  minReviews: number;
}

export function MarketDetail() {
  const { marketId } = useParams();
  const { data, error, loading, reload } = useApi<MarketDetailData>(`/markets/${Number(marketId) || 0}`);
  if (error) return <div className="container-page"><ErrorState error={error} onRetry={reload} /></div>;
  if (loading && !data) return <PageSkeleton />;
  const { market, stalls, topDishes, noPeanutDishes, minReviews } = data!;
  const note = noteFor(market.market_id);
  const mapsQuery = encodeURIComponent(`${market.name}, Taichung`);

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-paper">
        <NightStreet seed={market.market_id} className="absolute inset-0 h-full w-full opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/30" />
        <div className="container-page relative pb-12">
          <div className="[&_a:hover]:text-paper [&_a]:text-paper/75 [&_nav]:text-paper/75 [&_span[aria-current]]:text-paper">
            <Breadcrumbs items={[{ label: 'Markets', to: '/markets' }, { label: market.name }]} />
          </div>
          <p className="mt-16 text-lantern">{note.localName} · {market.district}</p>
          <h1 className="mt-2 text-5xl md:text-6xl" tabIndex={-1} data-page-heading>
            {market.name}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-paper/85">{market.description ?? 'No description recorded yet.'}</p>
        </div>
      </section>

      <div className="container-page mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-12">
          <section aria-labelledby="top-title">
            <div className="flex items-center gap-2">
              <Trophy className="text-ember" size={22} aria-hidden="true" />
              <h2 id="top-title" className="text-3xl">
                Top-rated dishes in this market
              </h2>
            </div>
            <p className="mt-1 text-sm text-muted">Minimum {minReviews} reviews · reviews pooled across all stalls here · ties shown together</p>
            {topDishes.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No dish qualifies yet">A dish needs at least {minReviews} reviews in this market to be ranked.</EmptyState>
              </div>
            ) : (
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {topDishes.map((t) => (
                  <li key={t.dish_id}>
                    <Link to={`/dishes/${t.dish_id}?market=${market.market_id}`} className="card card-interactive flex items-center gap-4 p-4">
                      <span className="card-media h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                        <DishMedia dishId={t.dish_id} dishName={t.dish_name} category={t.category} />
                      </span>
                      <span>
                        <span className="block font-display text-xl">{t.dish_name}</span>
                        <span className="tabular text-sm text-muted">
                          <strong className="text-ink">{formatRating(t.avg_rating)} ★</strong> · {plural(t.review_count, 'review')} · avg {formatNT(t.avg_price)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="stalls-title">
            <h2 id="stalls-title" className="text-3xl">
              Stalls <span className="tabular text-muted">({stalls.length})</span>
            </h2>
            <p className="mt-1 text-sm text-muted">Market hours do not guarantee each stall is open. Stall names are fictional demo data.</p>
            {stalls.length === 0 ? (
              <div className="mt-4"><EmptyState title="No stalls listed yet" /></div>
            ) : (
              <ul className="mt-5 grid gap-4 md:grid-cols-2">
                {stalls.map((s) => (
                  <li key={s.stall_id} className="card flex flex-col p-5">
                    <h3 className="text-2xl">
                      <Link to={`/stalls/${s.stall_id}`} className="hover:text-ember">
                        {s.stall_name}
                      </Link>
                    </h3>
                    {s.location_note && <p className="mt-0.5 text-sm text-muted">{s.location_note}</p>}
                    <ul className="mt-3 divide-y divide-line text-[0.95rem]">
                      {s.menu_items.slice(0, 4).map((mi) => (
                        <li key={mi.menu_item_id} className="flex items-center justify-between gap-3 py-2">
                          <Link to={`/menu-items/${mi.menu_item_id}`} className="hover:text-ember hover:underline">
                            {mi.dish_name}
                          </Link>
                          <span className="tabular font-semibold">{formatNT(mi.price_ntd)}</span>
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
                    <Link to={`/dishes/${d.dish_id}?market=${market.market_id}`} className="chip min-h-10 border border-line bg-surface px-4 text-[0.92rem] hover:border-ink">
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
                <MapPin size={19} className="mt-0.5 shrink-0 text-ember" aria-hidden="true" />
                <div>
                  <dt className="font-semibold">Address</dt>
                  <dd className="text-muted">{market.address ?? 'Unknown'}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Bus size={19} className="mt-0.5 shrink-0 text-ember" aria-hidden="true" />
                <div>
                  <dt className="font-semibold">Transport</dt>
                  <dd className="text-muted">{market.transport_info ?? 'Unknown'}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <CreditCard size={19} className="mt-0.5 shrink-0 text-ember" aria-hidden="true" />
                <div>
                  <dt className="font-semibold">Payment</dt>
                  <dd className="text-muted">{market.payment_info ?? 'Unknown'}</dd>
                </div>
              </div>
            </dl>
            {note.verified && market.latitude !== null && market.longitude !== null ? (
              <a className="btn btn-primary w-full" href={`https://www.google.com/maps/dir/?api=1&destination=${market.latitude},${market.longitude}`} target="_blank" rel="noreferrer">
                Open directions <ExternalLink size={16} aria-hidden="true" />
              </a>
            ) : (
              <a className="btn btn-secondary w-full" href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`} target="_blank" rel="noreferrer">
                Search this market in Maps <ExternalLink size={16} aria-hidden="true" />
              </a>
            )}
            {!note.verified && (
              <p className="flex gap-2 rounded-xl bg-cream p-3 text-sm text-muted">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                Address, hours, transport, and coordinates are approximate and unverified, so we link to a map search instead of exact directions.
              </p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
