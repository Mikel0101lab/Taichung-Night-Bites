import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight, Bus, CreditCard, MapPin, Navigation, Search, ShoppingBasket, Sparkles, Trophy, Wallet } from 'lucide-react';
import { DishArt } from '../components/DishArt';
import { ListingPhoto } from '../components/Photo';
import { ErrorState, MarketHours, Reveal, Skeleton } from '../components/ui';
import { MOTION } from '../lib/motion';
import { heroIllustration, marketPhoto } from '../content/assets';
import { noteFor } from '../content/marketNotes';
import { BRAND_LINE, directionsUrl } from '../content/site';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT, formatRating, plural } from '../lib/format';
import type { Market, RatedBite, TopDish } from '../lib/types';

const GRID_SIZE = 6; // 3 × 2 on desktop

function Hero({ markets }: { markets: Market[] }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [market, setMarket] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (market) p.set('market', market);
    navigate(`/explore${p.toString() ? `?${p}` : ''}`);
  };

  return (
    <section className="on-night relative overflow-hidden bg-night text-on-night" aria-labelledby="hero-title">
      <picture>
        <source media="(max-width: 767px)" srcSet={heroIllustration.narrow.srcSet} sizes="100vw" />
        <img
          src={heroIllustration.wide.src}
          srcSet={heroIllustration.wide.srcSet}
          sizes="100vw"
          width={heroIllustration.wide.width}
          height={heroIllustration.wide.height}
          alt=""
          className="anim-hero-art absolute inset-0 h-full w-full object-cover object-[70%_center] md:object-right"
          fetchPriority="high"
        />
      </picture>
      <div className="absolute inset-0 bg-gradient-to-t from-night via-night/60 to-transparent md:bg-gradient-to-r md:from-night/85 md:via-night/40 md:to-transparent" />
      <div className="container-page relative grid min-h-[560px] items-end pt-20 pb-12 md:min-h-[620px] md:items-center md:pb-16">
        <div className="max-w-[660px]">
          <p className="anim-fade-up mb-4 text-sm font-semibold tracking-[0.16em] text-night-accent uppercase">Tunghai · Fengjia · Yizhong</p>
          <h1
            id="hero-title"
            data-page-heading
            tabIndex={-1}
            className="anim-rise hero-step-1 text-[2.6rem] leading-[1.04] sm:text-6xl lg:text-[4.2rem]"
          >
            Find your next favorite bite in <span className="text-night-accent">Taichung.</span>
          </h1>
          <p className="anim-rise hero-step-2 mt-5 max-w-xl text-lg text-on-night/85 md:text-xl">
            Explore the markets, compare menus, and build a snack plan that fits your budget.
          </p>
          <form
            onSubmit={submit}
            role="search"
            aria-label="Search dishes"
            className="anim-rise hero-step-3 mt-8 rounded-[16px] border border-line bg-surface p-2 text-fg shadow-2xl"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">Dish or stall name</span>
                <Search className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" size={19} aria-hidden="true" />
                <input
                  className="input border-transparent pl-11"
                  placeholder="Try “oyster omelette” or “milk tea”"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  type="search"
                  enterKeyHint="search"
                />
              </label>
              <label className="sm:w-48">
                <span className="sr-only">Market</span>
                <select className="input border-transparent bg-raised" value={market} onChange={(e) => setMarket(e.target.value)}>
                  <option value="">All markets</option>
                  {markets.map((m) => (
                    <option key={m.market_id} value={m.market_id}>
                      {m.name.replace(' Night Market', '')}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn btn-primary" type="submit">
                Explore the food <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          </form>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="#markets" className="btn btn-on-night">
              Choose a market
            </a>
            <Link to="/plan" className="btn btn-on-night">
              <ShoppingBasket size={17} aria-hidden="true" /> Build a snack plan
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function BiteCard({ bite, marketId, isTop }: { bite: RatedBite; marketId: number; isTop: boolean }) {
  return (
    <li>
      <Link
        to={`/dishes/${bite.dish_id}?market=${marketId}`}
        className="card card-interactive group flex h-full items-center gap-4 p-3 sm:flex-col sm:items-stretch sm:p-0"
      >
        <span className="card-media relative block h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-raised sm:aspect-[4/3] sm:h-auto sm:w-full sm:rounded-t-[15px] sm:rounded-b-none">
          {bite.photo_key || bite.ref_photo ? (
            <ListingPhoto
              coverKey={bite.photo_key}
              refPhoto={bite.ref_photo}
              refCredit={bite.ref_credit}
              alt=""
              compact
              className="card-media-img"
            />
          ) : (
            <DishArt illustrationKey={bite.illustration_key} category={bite.category} className="h-full w-full" />
          )}
          {isTop && (
            <span className="chip chip-accent absolute top-2 left-2 hidden shadow-sm sm:inline-flex">
              <Trophy size={13} aria-hidden="true" /> Top dish
            </span>
          )}
        </span>
        <span className="block min-w-0 flex-1 sm:p-4 sm:pt-3">
          <span className="flex items-start justify-between gap-2">
            <span className="block text-lg leading-snug font-bold group-hover:text-accent">{bite.dish_name}</span>
            {isTop && (
              <span className="chip chip-accent shrink-0 sm:hidden">
                <Trophy size={12} aria-hidden="true" /> Top
              </span>
            )}
          </span>
          <span className="mt-1 block text-sm text-muted">
            <span className="tabular font-semibold text-fg">{formatRating(bite.avg_rating)} ★</span> · {plural(bite.review_count, 'review')}
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {categoryLabel(bite.category)} · from <span className="tabular">{formatNT(bite.min_price)}</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

function TopRatedBites({ market, firstPlace }: { market: Market; firstPlace: TopDish[] }) {
  const { data, error, loading, reload } = useApi<{ bites: RatedBite[]; moreToExplore: RatedBite[]; minReviews: number }>(
    `/markets/${market.market_id}/top-bites`,
  );
  // "Top dish" badges come from the original first-place query (all ties kept).
  const topIds = new Set(firstPlace.filter((t) => t.market_id === market.market_id).map((t) => t.dish_id));
  const bites = data?.bites ?? [];
  const shown = bites.slice(0, GRID_SIZE);
  const cutoff = shown[shown.length - 1];
  // Dishes beyond the grid that share the last card's exact rank (a tie at the cutoff).
  const tiedOut = cutoff ? bites.slice(GRID_SIZE).filter((b) => b.rating_rank === cutoff.rating_rank).length : 0;
  const more = data?.moreToExplore ?? [];
  const minReviews = data?.minReviews ?? 3;
  const seeAll = `/explore?market=${market.market_id}&sort=rating`;

  return (
    <div className="card p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Trophy size={20} className="text-accent" aria-hidden="true" />
            <h3 className="text-2xl">Top-rated bites</h3>
          </div>
          <p className="mt-1 text-sm text-muted">
            Dishes with at least {minReviews} reviews, pooled across {market.name.replace(' Night Market', '')}’s stalls.
          </p>
        </div>
        <Link to={seeAll} className="btn btn-secondary btn-sm">
          See all <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      {error ? (
        <div className="mt-5">
          <ErrorState error={error} onRetry={reload} title="We could not load the ratings" />
        </div>
      ) : loading && !data ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading top-rated bites">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24 sm:h-56" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="mt-6 rounded-xl bg-raised p-4 text-muted">No dish here has {minReviews} or more reviews yet.</p>
      ) : (
        <>
          <ul key={market.market_id} className="anim-fade-up mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={`Top-rated bites at ${market.name}`}>
            {shown.map((b) => (
              <BiteCard key={b.dish_id} bite={b} marketId={market.market_id} isTop={topIds.has(b.dish_id)} />
            ))}
          </ul>
          {tiedOut > 0 && (
            <p className="mt-3 text-sm text-muted">
              {plural(tiedOut, 'more dish', 'more dishes')} also {tiedOut === 1 ? 'has' : 'have'} {formatRating(cutoff.avg_rating)} ★.{' '}
              <Link to={seeAll} className="link">
                See all
              </Link>
            </p>
          )}
        </>
      )}

      {more.length > 0 && (
        <div className="mt-7 border-t border-line pt-5">
          <h4 className="flex items-center gap-2 text-lg font-bold">
            <Sparkles size={18} className="text-accent" aria-hidden="true" /> More to explore
          </h4>
          <p className="mt-0.5 text-sm text-muted">Fewer than {minReviews} reviews so far — be one of the first to rate them.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {more.map((m) => (
              <li key={m.dish_id}>
                <Link
                  to={`/dishes/${m.dish_id}?market=${market.market_id}`}
                  className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3.5 pl-1 text-sm font-semibold transition-colors hover:border-accent"
                >
                  <span className="h-8 w-8 overflow-hidden rounded-full bg-raised">
                    {m.photo_key || m.ref_photo ? (
                      <ListingPhoto coverKey={m.photo_key} refPhoto={m.ref_photo} refCredit={m.ref_credit} alt="" compact />
                    ) : (
                      <DishArt illustrationKey={m.illustration_key} category={m.category} className="h-full w-full" />
                    )}
                  </span>
                  {m.dish_name}
                  <span className="font-normal text-muted">{m.review_count ? `· ${plural(m.review_count, 'review')}` : '· new'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function MarketSelector({ markets, topDishes }: { markets: Market[]; topDishes: TopDish[] }) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const active = markets.find((m) => m.market_id === activeId) ?? markets[0];
  if (!active) return null;
  const note = noteFor(active.market_id);

  return (
    <section id="markets" className="container-page scroll-mt-24 pt-16" aria-labelledby="markets-title">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-[0.12em] text-accent uppercase">Three markets</p>
            <h2 id="markets-title" className="mt-2 text-4xl md:text-5xl">
              Pick where tonight starts
            </h2>
          </div>
          <Link to="/markets" className="link">
            All market details
          </Link>
        </div>
      </Reveal>

      <div role="tablist" aria-label="Markets" className="mt-8 grid gap-4 md:grid-cols-3">
        {markets.map((m) => {
          const selected = m.market_id === active.market_id;
          const photo = marketPhoto(m.market_id);
          return (
            <button
              key={m.market_id}
              role="tab"
              id={`market-tab-${m.market_id}`}
              aria-selected={selected}
              aria-controls="market-panel"
              onClick={() => setActiveId(m.market_id)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                const i = markets.findIndex((x) => x.market_id === m.market_id);
                const next = markets[(i + (e.key === 'ArrowRight' ? 1 : markets.length - 1)) % markets.length];
                setActiveId(next.market_id);
                document.getElementById(`market-tab-${next.market_id}`)?.focus();
              }}
              tabIndex={selected ? 0 : -1}
              className={`on-night group relative h-40 overflow-hidden rounded-[18px] bg-night text-left transition-transform duration-200 md:h-56 ${
                selected ? '' : 'hover:-translate-y-0.5'
              }`}
            >
              {photo && (
                <img
                  src={photo.src}
                  alt=""
                  width={photo.width}
                  height={photo.height}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-night via-night/50 to-transparent" />
              <span className="relative flex h-full flex-col justify-end p-5 text-on-night">
                <span className="text-sm text-on-night/85">
                  <span lang="zh-Hant">{noteFor(m.market_id).localName}</span> · {m.district}
                </span>
                <span className="text-2xl font-bold md:text-[1.6rem]">{m.name}</span>
                <span className="text-sm text-on-night/85">
                  {plural(m.stall_count ?? 0, 'stall')} · {plural(m.listing_count ?? 0, 'listing')}
                </span>
              </span>
              {selected && (
                <motion.span
                  layoutId="market-active"
                  className="absolute inset-0 rounded-[18px] ring-4 ring-night-accent ring-inset"
                  transition={MOTION.control}
                />
              )}
            </button>
          );
        })}
      </div>

      <div id="market-panel" role="tabpanel" aria-labelledby={`market-tab-${active.market_id}`} className="mt-6 grid gap-6 xl:grid-cols-[1.75fr_1fr]">
        <TopRatedBites market={active} firstPlace={topDishes} />

        <div key={`g${active.market_id}`} className="anim-fade-up rounded-[16px] border border-line bg-raised p-6 md:p-7" style={{ animationDelay: '40ms' }}>
          <h3 className="text-2xl">First visit to {active.name.replace(' Night Market', '')}?</h3>
          <div className="mt-4">
            <MarketHours market={active} />
          </div>
          <dl className="mt-5 space-y-4 text-[0.95rem]">
            <div className="flex gap-3">
              <MapPin size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <dt className="font-semibold">Where</dt>
                <dd className="text-muted">
                  {active.address ?? 'Address unknown.'}
                  {active.address_zh && (
                    <span lang="zh-Hant" className="block">
                      {active.address_zh}
                    </span>
                  )}
                </dd>
                {active.address && (
                  <a
                    className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
                    href={directionsUrl(active.address_zh || active.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation size={14} aria-hidden="true" /> Directions
                    <span className="sr-only"> (opens Google Maps in a new tab)</span>
                  </a>
                )}
              </div>
            </div>
            <div className="flex gap-3">
              <Bus size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <dt className="font-semibold">Getting there</dt>
                <dd className="text-muted">{active.transport_info ?? 'Transport information unknown.'}</dd>
              </div>
            </div>
            <div className="flex gap-3">
              <CreditCard size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <dt className="font-semibold">Paying</dt>
                <dd className="text-muted">{active.payment_info ?? 'Payment information unknown.'}</dd>
              </div>
            </div>
          </dl>
          {!note.verified && (
            <p className="mt-5 text-sm text-muted">Hours, transport, and payment details are approximate. Check a current source before visiting.</p>
          )}
          <Link to={`/markets/${active.market_id}`} className="btn btn-secondary mt-6">
            Open market guide <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

const BUDGETS = [
  { label: 'Under NT$50', min: 0, max: 50, note: 'Snacks, drinks, and small bites' },
  { label: 'NT$50 – 80', min: 50, max: 80, note: 'Most classic dishes' },
  { label: 'NT$80 and up', min: 80, max: 300, note: 'Grills and bigger plates' },
];

function BudgetSection() {
  return (
    <section className="mt-24 border-y border-line bg-raised py-20" aria-labelledby="budget-title">
      <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="text-sm font-semibold tracking-[0.12em] text-accent uppercase">Eat on a budget</p>
          <h2 id="budget-title" className="mt-2 text-4xl md:text-5xl">
            Build a snack plan that fits
          </h2>
          <p className="mt-4 max-w-md text-lg text-muted">
            Set a budget, add the bites you want, and see exactly how much is left — with suggestions that still fit.
          </p>
          <Link to="/plan" className="btn btn-primary mt-6">
            <ShoppingBasket size={18} aria-hidden="true" /> Start a snack plan
          </Link>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-3">
          {BUDGETS.map((b, i) => (
            <Reveal key={b.label} delay={i * 0.05}>
              <Link to={`/explore?min=${b.min}&max=${b.max}&sort=price_asc`} className="card card-interactive flex h-full flex-col p-6">
                <Wallet className="text-accent" size={24} aria-hidden="true" />
                <span className="tabular mt-6 text-2xl leading-tight font-bold whitespace-nowrap">{b.label}</span>
                <span className="mt-1 text-sm text-muted">{b.note}</span>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-accent">
                  See dishes <ArrowRight size={15} aria-hidden="true" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { n: '01', t: 'Find a bite', d: 'Search by dish or stall, then filter by market, category, price, or “No peanuts listed”.' },
    { n: '02', t: 'Compare stalls', d: 'The same dish is sold by different stalls at different prices. See them side by side.' },
    { n: '03', t: 'Plan and rate', d: 'Add bites to a plan that tracks your budget, then rate what you ate to help the next visitor.' },
  ];
  return (
    <section className="container-page pt-24" aria-labelledby="how-title">
      <Reveal>
        <h2 id="how-title" className="max-w-xl text-4xl md:text-5xl">
          Three steps from curious to full
        </h2>
        <p className="mt-3 max-w-xl text-muted">{BRAND_LINE}</p>
      </Reveal>
      <ol className="mt-10 grid gap-8 md:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.05}>
            <li className="border-t-2 border-accent pt-5">
              <span className="tabular text-lg font-bold text-accent">{s.n}</span>
              <h3 className="mt-2 text-2xl">{s.t}</h3>
              <p className="mt-2 text-muted">{s.d}</p>
            </li>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

export default function Home() {
  const markets = useApi<{ markets: Market[] }>('/markets');
  const top = useApi<{ topDishes: TopDish[]; minReviews: number }>('/top-dishes');
  const list = markets.data?.markets ?? [];

  return (
    <>
      <Hero markets={list} />
      {markets.error ? (
        <div className="container-page">
          <ErrorState error={markets.error} onRetry={markets.reload} />
        </div>
      ) : markets.loading && !markets.data ? (
        <div className="container-page grid gap-4 pt-16 md:grid-cols-3" role="status" aria-label="Loading markets">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 rounded-[18px]" />
          ))}
        </div>
      ) : (
        <MarketSelector markets={list} topDishes={top.data?.topDishes ?? []} />
      )}
      <BudgetSection />
      <HowItWorks />
    </>
  );
}
