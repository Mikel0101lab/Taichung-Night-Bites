import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Info, Search, ShoppingBasket, Wallet } from 'lucide-react';
import { PosterCard } from '../components/PosterCard';
import { CategoryPicker } from '../components/CategoryPicker';
import { MarketBento } from '../components/MarketCards';
import { ErrorState, Reveal, Skeleton } from '../components/ui';
import { useApi } from '../lib/useApi';
import { MORE_COUNT, TOP_COUNT, homeSelections, soldWhere, storyText, topBadges } from '../lib/homeData';
import { formatRating, plural } from '../lib/format';
import { BRAND_LINE } from '../content/site';
import type { Market, RatedBite, TopDish } from '../lib/types';

const SECTION = 'container-wide py-14 md:py-20';

function SectionHead({ id, title, children, action }: { id: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {children && <p className="mt-3 text-[1.02rem] text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------------------------------------------------------------- hero */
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
    <section aria-labelledby="hero-title" className="hero-band">
      {/* The page's largest image: a real <img> so the browser finds it at once (D25). Lit and vignetted in the file itself (D11). */}
      <img
        className="hero-bg"
        src="/images/hero/night-market-blur-1920.jpg"
        srcSet="/images/hero/night-market-blur-960.jpg 960w, /images/hero/night-market-blur-1920.jpg 1920w"
        sizes="100vw"
        alt=""
        width={1920}
        height={1000}
        fetchPriority="high"
        decoding="async"
      />
      <div className="container-wide hero-grid">
        <div className="hero-copy">
          <h1 id="hero-title" data-page-heading tabIndex={-1} className="anim-rise hero-step-1 hero-title">
            Find your next favorite bite in Taichung.
          </h1>
          <p className="anim-rise hero-step-2 hero-lede">Explore the markets, compare menus, and build a snack plan that fits your budget.</p>
          <form
            onSubmit={submit}
            role="search"
            aria-label="Search dishes"
            className="anim-rise hero-step-3 mt-8 rounded-[24px] border border-line bg-surface p-2 text-fg shadow-[0_10px_30px_-18px_rgb(43_34_28/0.3)]"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">Dish or stall name</span>
                <Search className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" size={19} aria-hidden="true" />
                <input
                  className="input !rounded-full border-transparent pl-11"
                  placeholder="Try “oyster omelette”"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  type="search"
                  enterKeyHint="search"
                />
              </label>
              <label className="sm:w-44">
                <span className="sr-only">Market</span>
                <select className="input !rounded-full border-transparent bg-raised" value={market} onChange={(e) => setMarket(e.target.value)}>
                  <option value="">All markets</option>
                  {markets.map((m) => (
                    <option key={m.market_id} value={m.market_id}>
                      {m.name.replace(' Night Market', '')}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn btn-primary btn-lead" type="submit">
                <span className="btn-lead-icon">
                  <Search size={16} aria-hidden="true" />
                </span>
                Explore the food
              </button>
            </div>
          </form>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="#markets" className="btn btn-on-night">
              Choose a market
            </a>
            <Link to="/plan" className="btn btn-lead btn-on-night">
              <span className="btn-lead-icon">
                <ShoppingBasket size={16} aria-hidden="true" />
              </span>
              Build a snack plan
            </Link>
          </div>
        </div>
        <HeroArt />
      </div>
    </section>
  );
}

/**
 * The fried chicken photo (brand print removed, see docs/SOURCES.md). It fades
 * in once decoded and then floats; if the file fails, the band keeps its
 * background, headline and search, with no broken-image icon.
 */
function HeroArt() {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (state === 'failed') return <div className="hero-art" aria-hidden="true" />;
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="hero-float">
        <img
          ref={(img) => {
            if (img?.complete && img.naturalWidth) setState('ready');
          }}
          src="/images/hero/chicken-cutout.webp"
          alt=""
          width={710}
          height={900}
          decoding="async"
          className="anim-hero-art hero-chicken"
          data-ready={state === 'ready'}
          onLoad={() => setState('ready')}
          onError={() => setState('failed')}
        />
      </div>
      <span className="hero-sticker hero-sticker-crispy anim-pop [animation-delay:500ms] [animation-fill-mode:backwards]">Crispy</span>
      <span className="hero-sticker hero-sticker-pepper anim-pop [animation-delay:620ms] [animation-fill-mode:backwards]">Peppery</span>
    </div>
  );
}

/* ------------------------------------------------------------ posters */
function PosterGrid({ dishes, badges, label, story = false }: { dishes: RatedBite[]; badges: Map<number, string>; label: string; story?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5" aria-label={label}>
      {dishes.map((d, i) =>
        story ? (
          <StoryItem key={d.dish_id} dish={d} badge={badges.get(d.dish_id)} index={i} />
        ) : (
          <li key={d.dish_id}>
            <Reveal delay={(i % 5) * 0.04} className="h-full">
              <PosterCard dish={d} to={`/dishes/${d.dish_id}`} price={d.min_price} badge={badges.get(d.dish_id)} />
            </Reveal>
          </li>
        ),
      )}
    </ul>
  );
}

/**
 * A Top 10 dish with its story (round 2, D15, D18, D23). From 1024px with a
 * mouse, hovering or focusing the card scales it and slides a panel out to
 * the side (left for the last two columns); Escape hides it. Everywhere else
 * an "About this dish" button opens the story inside the card. The story is
 * also the card link's description, so screen readers hear it without
 * hovering; the panel's text is a visual duplicate and is hidden from them.
 */
function StoryItem({ dish: d, badge, index }: { dish: RatedBite; badge?: string; index: number }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const ingredients = d.ingredients ?? [];
  const hasStory = !!d.description || ingredients.length > 0;
  const where = soldWhere(d);
  const spoken = storyText(d);
  const compareLink = (
    <Link to={`/compare?dish=${d.dish_id}`} className="story-link">
      Compare prices<span className="sr-only"> for {d.dish_name}</span>
    </Link>
  );

  useEffect(() => {
    if (!hovered || dismissed) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDismissed(true);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hovered, dismissed]);

  return (
    <li
      className="story-item"
      data-flip={index % 5 >= 3 || undefined}
      data-dismissed={dismissed || undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setDismissed(false);
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDismissed(false)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        // Focus inside the panel would be left on hidden links: move it back to the card.
        if ((e.target as HTMLElement).closest('.story-panel')) e.currentTarget.querySelector<HTMLElement>('.poster-title a')?.focus();
        setDismissed(true);
        setOpen(false);
      }}
    >
      <Reveal delay={(index % 5) * 0.04} className="h-full">
        <PosterCard
          dish={d}
          to={`/dishes/${d.dish_id}`}
          price={d.min_price}
          badge={badge}
          describedBy={hasStory ? `${id}-spoken` : undefined}
          action={
            hasStory && (
              <button type="button" className="story-toggle" aria-expanded={open} aria-controls={`${id}-inline`} onClick={() => setOpen((o) => !o)}>
                <Info size={18} aria-hidden="true" />
                <span className="sr-only">About {d.dish_name}</span>
              </button>
            )
          }
        >
          {hasStory && open && (
            <div id={`${id}-inline`} className="story-inline">
              <p className="story-inline-title">About this dish</p>
              {d.description && <p>{d.description}</p>}
              {where && <p className="story-inline-where">{where}</p>}
              {compareLink}
            </div>
          )}
        </PosterCard>
      </Reveal>
      {hasStory && (
        <>
          <p id={`${id}-spoken`} className="sr-only">
            {spoken}
          </p>
          <div className="story-panel">
            <div className="story-panel-body" aria-hidden="true">
              <p className="story-name">{d.dish_name}</p>
              {d.description && <p className="story-text">{d.description}</p>}
              {ingredients.length > 0 && (
                <p className="story-chips">
                  {ingredients.map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </p>
              )}
              {where && <p className="story-where">{where}</p>}
            </div>
            <p className="story-links">
              <Link to={`/dishes/${d.dish_id}`} className="story-link">
                Open the dish page<span className="sr-only"> for {d.dish_name}</span>
              </Link>
              {compareLink}
            </p>
          </div>
        </>
      )}
    </li>
  );
}

function PosterSkeleton({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5" role="status" aria-label="Loading dishes">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5] rounded-[20px]" />
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- plan */
const BUDGETS = [
  { label: 'Under NT$50', min: 0, max: 50, note: 'Snacks, drinks, and small bites' },
  { label: 'NT$50 – 80', min: 50, max: 80, note: 'Most classic dishes' },
  { label: 'NT$80 and up', min: 80, max: 300, note: 'Grills and bigger plates' },
];

function PlanBand() {
  return (
    <section className="container-wide" aria-labelledby="budget-title">
      <div className="card grid items-center gap-8 p-6 md:p-10 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <h2 id="budget-title" className="section-title">
            Build a snack plan that fits
          </h2>
          <p className="mt-3 max-w-md text-[1.02rem] text-muted">
            Set a budget, add the bites you want, and see exactly how much is left, with suggestions that still fit.
          </p>
          <Link to="/plan" className="btn btn-primary btn-lead mt-6">
            <span className="btn-lead-icon">
              <ShoppingBasket size={16} aria-hidden="true" />
            </span>
            Start a snack plan
          </Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-3">
          {BUDGETS.map((b) => (
            <li key={b.label}>
              <Link to={`/explore?min=${b.min}&max=${b.max}&sort=price_asc`} className="card card-interactive flex h-full flex-col p-5">
                <Wallet className="text-accent" size={22} aria-hidden="true" />
                <span className="tabular font-display mt-5 text-2xl leading-tight font-semibold whitespace-nowrap">{b.label}</span>
                <span className="mt-1 text-sm text-muted">{b.note}</span>
                <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-accent">
                  See dishes <ArrowRight size={15} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- steps */
const STEPS = [
  { n: '01', t: 'Find a bite', d: 'Search by dish or stall, then filter by market, category, price, or ingredients to leave out.' },
  { n: '02', t: 'Compare stalls', d: 'The same dish is sold by different stalls at different prices. See them side by side.' },
  { n: '03', t: 'Plan and rate', d: 'Add bites to a plan that tracks your budget, then rate what you ate to help the next visitor.' },
];

function Steps() {
  return (
    <section className={SECTION} aria-labelledby="how-title">
      <SectionHead id="how-title" title="Three steps from curious to full">
        {BRAND_LINE}
      </SectionHead>
      <ol className="grid gap-8 md:grid-cols-3">
        {STEPS.map((s) => (
          <li key={s.n} className="border-t-2 border-accent pt-5">
            <span className="tabular font-display text-lg font-semibold text-accent">{s.n}</span>
            <h3 className="mt-2 text-2xl">{s.t}</h3>
            <p className="mt-2 text-muted">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* --------------------------------------------------------------- page */
export default function Home() {
  const markets = useApi<{ markets: Market[] }>('/markets');
  const ranking = useApi<{ bites: RatedBite[]; moreToExplore: RatedBite[]; minReviews: number }>('/top-bites');
  const firsts = useApi<{ topDishes: TopDish[] }>('/top-dishes');
  const list = markets.data?.markets ?? [];
  const minReviews = ranking.data?.minReviews ?? 3;
  const sel = homeSelections(ranking.data?.bites ?? [], ranking.data?.moreToExplore ?? []);
  const badges = topBadges(firsts.data?.topDishes ?? []);

  return (
    <>
      <Hero markets={list} />

      <section className={`${SECTION} !pb-6`} aria-labelledby="categories-title">
        <SectionHead id="categories-title" title="Browse by category" />
        <CategoryPicker mode="link" label="Food categories" />
      </section>

      <section className={SECTION} aria-labelledby="top-title">
        <SectionHead
          id="top-title"
          title="Top Rated Dishes"
          action={
            <Link to="/explore?sort=rating" className="btn btn-secondary btn-sm">
              See all rated dishes
            </Link>
          }
        >
          Dishes with at least {minReviews} reviews, pooled across every stall that sells them.
        </SectionHead>
        {ranking.error ? (
          <ErrorState error={ranking.error} onRetry={ranking.reload} title="We could not load the ratings" />
        ) : !ranking.data ? (
          <PosterSkeleton count={TOP_COUNT} />
        ) : sel.top.length === 0 ? (
          <p className="rounded-2xl bg-raised p-5 text-muted">No dish has {minReviews} or more reviews yet.</p>
        ) : (
          <>
            <PosterGrid dishes={sel.top} badges={badges} label="Top rated dishes" story />
            {sel.tiedOut > 0 && (
              <p className="mt-4 text-sm text-muted">
                {plural(sel.tiedOut, 'more dish', 'more dishes')} also {sel.tiedOut === 1 ? 'has' : 'have'} {formatRating(sel.cutoffRating)} ★.{' '}
                <Link to="/explore?sort=rating" className="link">
                  See them in Food
                </Link>
              </p>
            )}
          </>
        )}
      </section>

      <PlanBand />

      <section className={SECTION} aria-labelledby="more-title">
        <SectionHead id="more-title" title="More to Explore">
          Fresh picks with few reviews so far, then the next favourites after the top ten.
        </SectionHead>
        {ranking.error ? null : !ranking.data ? (
          <PosterSkeleton count={MORE_COUNT} />
        ) : (
          <PosterGrid dishes={sel.more} badges={badges} label="More to explore" />
        )}
        <div className="mt-8 flex justify-center">
          <Link to="/explore" className="btn btn-primary btn-lead">
            <span className="btn-lead-icon">
              <ArrowRight size={16} aria-hidden="true" />
            </span>
            See more dishes
          </Link>
        </div>
      </section>

      <section id="markets" className={`${SECTION} scroll-mt-[calc(var(--header-h)+16px)]`} aria-labelledby="markets-title">
        <SectionHead id="markets-title" title="Three night markets">
          Pick a market to see what its stalls sell, with prices and ratings from that market only.
        </SectionHead>
        {markets.error ? (
          <ErrorState error={markets.error} onRetry={markets.reload} />
        ) : !markets.data ? (
          <div className="grid gap-4 md:grid-cols-3" role="status" aria-label="Loading markets">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-56 rounded-[20px]" />
            ))}
          </div>
        ) : (
          <Reveal>
            <MarketBento markets={list} />
          </Reveal>
        )}
      </section>

      <Steps />
    </>
  );
}
