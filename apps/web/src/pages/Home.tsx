import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight, Bus, CreditCard, MapPin, Search, Trophy, Wallet } from 'lucide-react';
import { NightStreet } from '../components/Art';
import { DishMedia, EASE, ErrorState, MarketHours, Reveal, Skeleton } from '../components/ui';
import { noteFor } from '../content/marketNotes';
import { useApi } from '../lib/useApi';
import { formatNT, formatRating, plural } from '../lib/format';
import type { Market, TopDish } from '../lib/types';

const BUDGETS = [
  { label: 'Under NT$50', min: 0, max: 50, note: 'Snacks and small bites' },
  { label: 'NT$50 – 80', min: 50, max: 80, note: 'Most classic dishes' },
  { label: 'NT$80 and up', min: 80, max: 300, note: 'Grills and bigger plates' },
];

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
    <section className="relative overflow-hidden bg-ink text-paper" aria-labelledby="hero-title">
      {/* Art: right side on desktop, top band on mobile */}
      <div className="absolute inset-0 md:left-[38%]">
        <NightStreet seed={2} dense className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/30 via-ink/40 to-ink md:bg-gradient-to-r md:from-ink md:via-ink/55 md:to-ink/10" />
      </div>
      <div className="container-page relative grid min-h-[640px] items-end pt-28 pb-14 md:min-h-[700px] md:items-center md:pb-20">
        <div className="max-w-[640px]">
          {/* Hero entrance (~550ms total). Text only rises; it is never hidden. */}
          <p className="anim-fade-up mb-4 text-sm font-semibold tracking-[0.18em] text-lantern uppercase">Tunghai · Fengjia · Yizhong</p>
          <h1
            id="hero-title"
            data-page-heading
            tabIndex={-1}
            className="anim-rise text-[2.75rem] leading-[1.02] font-semibold sm:text-6xl lg:text-[4.6rem]"
            style={{ animationDelay: '40ms' }}
          >
            Your next favorite bite is <em className="text-lantern not-italic">after dark.</em>
          </h1>
          <p className="anim-rise mt-5 max-w-xl text-lg text-paper/85 md:text-xl" style={{ animationDelay: '100ms', animationDuration: '450ms' }}>
            Explore Taichung’s night markets, compare stall prices, and find dishes worth trying.
          </p>

          {/* Search is usable immediately; its fade is only a light polish. */}
          <form
            onSubmit={submit}
            role="search"
            aria-label="Search dishes"
            className="anim-rise on-light mt-8 rounded-[18px] bg-paper p-2 text-ink shadow-2xl"
            style={{ animationDelay: '150ms', animationDuration: '400ms' }}
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">Dish or stall name</span>
                <Search className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" size={19} aria-hidden="true" />
                <input
                  className="input border-transparent pl-11"
                  placeholder="Try “oyster omelette” or “bubble tea”"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  type="search"
                  enterKeyHint="search"
                />
              </label>
              <label className="sm:w-48">
                <span className="sr-only">Market</span>
                <select className="input border-transparent bg-paper-deep" value={market} onChange={(e) => setMarket(e.target.value)}>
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
            <a href="#markets" className="btn btn-ghost-light">
              Choose a market
            </a>
            <Link to="/compare" className="btn btn-ghost-light">
              Compare prices
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function MarketSelector({ markets, topDishes, minReviews }: { markets: Market[]; topDishes: TopDish[]; minReviews: number }) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const active = markets.find((m) => m.market_id === activeId) ?? markets[0];
  if (!active) return null;
  const top = topDishes.filter((t) => t.market_id === active.market_id);
  const note = noteFor(active.market_id);

  return (
    <section id="markets" className="container-page scroll-mt-24 pt-20" aria-labelledby="markets-title">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-[0.14em] text-ember uppercase">Three markets</p>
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
              className={`group relative h-44 overflow-hidden rounded-[20px] text-left transition-transform duration-200 md:h-60 ${
                selected ? '' : 'hover:-translate-y-0.5'
              }`}
            >
              <NightStreet seed={m.market_id} className="absolute inset-0 h-full w-full transition-transform duration-300 group-hover:scale-[1.03]" />
              <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
              <span className="relative flex h-full flex-col justify-end p-5 text-paper">
                <span className="text-sm text-paper/80">
                  {noteFor(m.market_id).localName} · {m.district}
                </span>
                <span className="font-display text-2xl font-semibold md:text-[1.75rem]">{m.name}</span>
                <span className="text-sm text-paper/80">
                  {plural(m.stall_count ?? 0, 'stall')} · {plural(m.listing_count ?? 0, 'listing')}
                </span>
              </span>
              {selected && (
                <motion.span
                  layoutId="market-active"
                  className="absolute inset-0 rounded-[20px] ring-4 ring-lantern ring-inset"
                  transition={{ duration: 0.22, ease: EASE }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div id="market-panel" role="tabpanel" aria-labelledby={`market-tab-${active.market_id}`} className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div key={active.market_id} className="anim-fade-up card p-6 md:p-7">
          <div className="flex items-center gap-2">
            <Trophy size={20} className="text-ember" aria-hidden="true" />
            <h3 className="text-2xl">Top-rated dishes in this market</h3>
          </div>
          <p className="mt-1 text-sm text-muted">Minimum {minReviews} reviews, pooled across this market’s stalls. Ties are all shown.</p>
          {top.length === 0 ? (
            <p className="mt-6 rounded-xl bg-cream p-4 text-muted">No dish here has {minReviews} or more reviews yet.</p>
          ) : (
            <ul className="mt-5 divide-y divide-line">
              {top.map((t) => (
                <li key={t.dish_id}>
                  <Link to={`/dishes/${t.dish_id}?market=${t.market_id}`} className="group flex items-center gap-4 py-3">
                    <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                      <DishMedia dishId={t.dish_id} dishName={t.dish_name} category={t.category} />
                    </span>
                    <span className="flex-1">
                      <span className="block font-display text-xl group-hover:text-ember">{t.dish_name}</span>
                      <span className="text-sm text-muted">
                        <span className="tabular font-semibold text-ink">{formatRating(t.avg_rating)} ★</span> from {plural(t.review_count, 'review')} ·
                        avg {formatNT(t.avg_price)}
                      </span>
                    </span>
                    <ArrowRight size={18} className="text-muted transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div key={`g${active.market_id}`} className="anim-fade-up rounded-[20px] bg-ink p-6 text-paper md:p-7" style={{ animationDelay: '40ms' }}>
          <h3 className="text-2xl">First visit to {active.name.replace(' Night Market', '')}?</h3>
          <div className="mt-4">
            <MarketHours market={active} light />
          </div>
          <dl className="mt-5 space-y-4 text-[0.95rem]">
            <div className="flex gap-3">
              <Bus size={20} className="mt-0.5 shrink-0 text-lantern" aria-hidden="true" />
              <div>
                <dt className="font-semibold">Getting there</dt>
                <dd className="text-paper/80">{active.transport_info ?? 'Transport information unknown.'}</dd>
              </div>
            </div>
            <div className="flex gap-3">
              <CreditCard size={20} className="mt-0.5 shrink-0 text-lantern" aria-hidden="true" />
              <div>
                <dt className="font-semibold">Paying</dt>
                <dd className="text-paper/80">{active.payment_info ?? 'Payment information unknown.'}</dd>
              </div>
            </div>
            <div className="flex gap-3">
              <MapPin size={20} className="mt-0.5 shrink-0 text-lantern" aria-hidden="true" />
              <div>
                <dt className="font-semibold">Where</dt>
                <dd className="text-paper/80">{active.address ?? 'Address unknown.'}</dd>
              </div>
            </div>
          </dl>
          {!note.verified && <p className="mt-5 text-sm text-paper/60">These details are approximate and have not been verified. Check a current source before visiting.</p>}
          <Link to={`/markets/${active.market_id}`} className="btn btn-ghost-light mt-6">
            Open market guide <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function BudgetSection() {
  return (
    <section className="mt-24 bg-paper-deep py-20" aria-labelledby="budget-title">
      <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="text-sm font-semibold tracking-[0.14em] text-ember uppercase">Eat on a budget</p>
          <h2 id="budget-title" className="mt-2 text-4xl md:text-5xl">
            How much do you want to spend?
          </h2>
          <p className="mt-4 max-w-md text-lg text-muted">
            Ranges use each dish’s <strong className="text-ink">average price</strong> across the stalls that sell it. Individual stalls may be cheaper or
            pricier.
          </p>
          <Link to="/compare#budget" className="link mt-5 inline-block">
            Set an exact budget
          </Link>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-3">
          {BUDGETS.map((b, i) => (
            <Reveal key={b.label} delay={i * 0.05}>
              <Link
                to={`/explore?min=${b.min}&max=${b.max}&sort=price_asc`}
                className="card card-interactive flex h-full flex-col p-6"
              >
                <Wallet className="text-ember" size={24} aria-hidden="true" />
                <span className="tabular mt-6 font-display text-2xl leading-tight whitespace-nowrap">{b.label}</span>
                <span className="mt-1 text-sm text-muted">{b.note}</span>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-ember">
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
    { n: '01', t: 'Find a dish', d: 'Search by dish or stall, then filter by market, category, price, or “No peanuts listed”.' },
    { n: '02', t: 'Compare stalls', d: 'The same dish is sold by different stalls at different prices. See them side by side.' },
    { n: '03', t: 'Rate what you ate', d: 'Reviews belong to one dish at one stall, so your rating helps the next visitor choose.' },
  ];
  return (
    <section className="container-page pt-24" aria-labelledby="how-title">
      <Reveal>
        <h2 id="how-title" className="max-w-xl text-4xl md:text-5xl">
          Three steps from curious to full
        </h2>
      </Reveal>
      <ol className="mt-10 grid gap-8 md:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.05}>
            <li className="border-t-2 border-ink pt-5">
              <span className="tabular font-display text-lg text-ember">{s.n}</span>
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
        <div className="container-page grid gap-4 pt-20 md:grid-cols-3" role="status" aria-label="Loading markets">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-60 rounded-[20px]" />
          ))}
        </div>
      ) : (
        <MarketSelector markets={list} topDishes={top.data?.topDishes ?? []} minReviews={top.data?.minReviews ?? 3} />
      )}
      <BudgetSection />
      <HowItWorks />
    </>
  );
}
