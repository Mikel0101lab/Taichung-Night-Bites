import { useState } from 'react';
import { Link } from '../AppLink';
import { ChevronDown, CircleCheck, Star } from 'lucide-react';
import { AnimatedNumber } from '../controls/AnimatedNumber';
import { DishThumb } from '../DishThumb';
import { ListingPhoto } from '../Photo';
import { StallBanner } from '../StallSign';
import { AddToPlanButton } from '../AddToPlan';
import { marketArt } from '../MarketCards';
import { formatNT, formatRating, plural, stallCountLabel } from '../../lib/format';
import type { Category, Offer } from '../../lib/types';

export interface CompareDish {
  dish_id: number;
  dish_name: string;
  category: Category;
  description: string | null;
  illustration_key: string | null;
  /** The dish's general reference photo. The dish page and this summary show the cartoon instead; kept for other pages. */
  ref_photo?: string | null;
  ref_alt?: string | null;
  ref_credit?: string | null;
  ref_source?: string | null;
}
export interface CompareStats {
  stall_count: number;
  listing_count: number;
  min_price: number | null;
  max_price: number | null;
  avg_price: number | null;
}
export interface MarketCount {
  market_id: number;
  name: string;
  stall_count: number;
}

const short = (name: string) => name.replace(' Night Market', '');
const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

/** A price that tints briefly when a live refresh changes it (not on first show). */
function Price({ value, className = '' }: { value: number | null; className?: string }) {
  const [seen, setSeen] = useState(value);
  const [changes, setChanges] = useState(0);
  if (seen !== value) {
    setSeen(value);
    setChanges((n) => n + 1);
  }
  return (
    <span key={changes} className={`${className} ${changes ? 'anim-value' : ''}`}>
      <AnimatedNumber value={value ?? 0} format={() => formatNT(value)} />
    </span>
  );
}

/**
 * The wide summary row (the reference's "À la carte" box): the dish, how many
 * stalls sell it where, and Query C's price summary. The status line keeps the
 * old page's wording and is announced politely when it changes.
 */
export function SummaryBox({ dish, stats, markets, market, scope }: { dish: CompareDish; stats: CompareStats; markets: MarketCount[]; market: string; scope: string }) {
  const n = stats.stall_count;
  const status =
    n === 0
      ? market
        ? `No stalls in ${scope} sell this dish right now`
        : 'No stalls sell this dish right now'
      : `${stallCountLabel(n, !!market)}${market ? ` in ${scope}` : ' across all markets'}`;
  return (
    <section className="cmp-summary" aria-labelledby="cmp-dish-title">
      {/* The dish in general is its cartoon, as on the dish page; the real photos belong to the stall cards below. */}
      <div className="cmp-summary-art">
        <DishThumb illustrationKey={dish.illustration_key} category={dish.category} alt="" priority className="cmp-summary-thumb" />
      </div>
      <div className="cmp-summary-main">
        <h2 id="cmp-dish-title">{dish.dish_name}</h2>
        {dish.description && <p className="cmp-summary-desc">{dish.description}</p>}
        <div className="cmp-summary-chips">
          <p className="chip chip-accent" role="status" aria-live="polite">
            {status}
          </p>
          <ul className="cmp-market-chips" aria-label="Stalls per market">
            {markets.map((m) => (
              <li key={m.market_id} className={`chip ${String(m.market_id) === market ? 'chip-accent' : ''} ${m.stall_count === 0 ? 'opacity-60' : ''}`}>
                {short(m.name)} · {m.stall_count}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {n > 0 && (
        <div className="cmp-price">
          <span className="cmp-price-label">Mean listing price</span>
          <Price value={stats.avg_price} className="cmp-price-big tabular" />
          <span className="cmp-price-range tabular">
            Lowest {formatNT(stats.min_price)}, highest {formatNT(stats.max_price)}
          </span>
          <p className="cmp-price-note">
            Mean of {plural(stats.listing_count, 'listing')} from {plural(stats.stall_count, 'stall')} in {scope}. Reviews do not affect prices.
          </p>
          {/* D6: an outline pill, so it never competes with the cards' ink "Add to plan". */}
          <Link to={`/dishes/${dish.dish_id}${market ? `?market=${market}` : ''}`} className="btn btn-secondary">
            Open the full dish page
          </Link>
        </div>
      )}
    </section>
  );
}

/**
 * One stall's offer, styled after the product-card reference. Photo and name
 * open the listing (D7); "Stall details" says so for phones without hover.
 * Below 640px the same markup becomes a compact row (D14).
 *
 * Update 3: the picture is the stall's own photo; else the example photo
 * chosen for this stall's listing (each stall that sells the dish gets a
 * different one, labelled "Reference photo"); else its stall front (its
 * awning colour and initials). The dish's general reference photo is never
 * repeated card after card (`ref_own` from the API says whose photo it is).
 */
export function OfferCard({ offer: o, dish, lowest, best, many }: { offer: Offer; dish: CompareDish; lowest: number; best: number | null; many: boolean }) {
  const href = `/menu-items/${o.menu_item_id}`;
  const rated = o.avg_rating != null && o.review_count > 0;
  const rating = rated ? (
    <>
      <Star size={13} className="fill-star text-star" aria-hidden="true" /> {formatRating(o.avg_rating)} <small>({o.review_count})</small>
    </>
  ) : (
    'New'
  );
  const item = o.item_name && o.item_name !== dish.dish_name ? `${o.item_name}, ` : '';
  // Only a photo chosen for this listing; the dish's general photo would repeat on every card.
  const example = o.ref_own ? o.ref_photo : null;
  return (
    <article className="offer-card" data-plan-source data-offer={o.menu_item_id}>
      <Link to={href} className="offer-photo" tabIndex={-1} aria-hidden="true">
        {o.cover_key || example ? (
          <ListingPhoto coverKey={o.cover_key} refPhoto={example} refCredit={o.ref_credit} alt="" />
        ) : (
          <StallBanner stallId={o.stall_id} name={o.stall_name} className="offer-stall" />
        )}
        <span className="offer-tag">{short(o.market_name)}</span>
        <span className="offer-rate">{rating}</span>
      </Link>
      <div className="offer-body">
        <h3 className="offer-title">
          <Link to={href}>{o.stall_name}</Link>
        </h3>
        <p className="offer-meta">
          {short(o.market_name)} · <span className="offer-meta-rate">{rating}</span>
        </p>
        <p className="offer-sub">
          {item}
          {o.location_note || o.market_name}
        </p>
        <Link to={href} className="offer-details">
          Stall details<span className="sr-only"> for {o.stall_name}</span>
        </Link>
        {(o.price_ntd === lowest || (many && rated && o.avg_rating === best)) && (
          <p className="offer-chips">
            {o.price_ntd === lowest && <span className="chip chip-accent">Lowest price</span>}
            {many && rated && o.avg_rating === best && <span className="chip">Best rated</span>}
          </p>
        )}
        <div className="offer-foot">
          <Price value={o.price_ntd} className="offer-price tabular" />
          <AddToPlanButton menuItemId={o.menu_item_id} itemName={`${o.item_name} (${o.stall_name})`} available={!!o.is_available} toggle />
        </div>
      </div>
    </article>
  );
}

/**
 * The fourth box. With more than three listings it offers the rest ("+N" counts
 * listings, C7); otherwise it says honestly that every stall is already shown.
 */
export function EndCard({
  offers,
  stallCount,
  dish,
  market,
  scope,
  listId,
  onMore,
  onTryMarket,
}: {
  offers: Offer[];
  stallCount: number;
  dish: CompareDish;
  market: string;
  scope: string;
  listId: string;
  onMore: () => void;
  onTryMarket: () => void;
}) {
  const rest = offers.slice(3);
  if (rest.length) {
    const stalls = new Set(rest.map((o) => o.stall_id)).size;
    const markets = [...new Set(rest.map((o) => o.market_name))];
    return (
      <article className="offer-card offer-end offer-more">
        <div className="offer-stack" aria-hidden="true">
          {markets.slice(0, 2).map((m) => (
            <img key={m} src={marketArt({ name: m })} alt="" loading="lazy" decoding="async" />
          ))}
          <span className="offer-count">+{rest.length}</span>
        </div>
        <div className="offer-body">
          <h3 className="offer-title">{rest.length === stalls ? plural(stalls, 'more stall') : `${plural(rest.length, 'more listing')} from ${plural(stalls, 'stall')}`}</h3>
          <p className="offer-sub">
            From {formatNT(Math.min(...rest.map((o) => o.price_ntd)))} in {listFormat.format(markets.map(short))}
          </p>
          <div className="offer-foot offer-foot-end">
            <button type="button" className="btn btn-secondary" aria-expanded={false} aria-controls={listId} onClick={onMore}>
              View more <ChevronDown size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    );
  }
  const cheapest = offers[0];
  return (
    <article className="offer-card offer-end offer-done">
      <span className="offer-done-icon" aria-hidden="true">
        <CircleCheck size={24} />
      </span>
      <div className="offer-body">
        <h3 className="offer-title">That’s every stall</h3>
        <p className="offer-sub">
          {plural(stallCount, 'stall sells', 'stalls sell')} {dish.dish_name} {market ? `in ${scope}` : 'across all markets'}. The lowest price is{' '}
          {formatNT(cheapest.price_ntd)} at {cheapest.stall_name}.
        </p>
        <div className="offer-foot offer-foot-end">
          <button type="button" className="btn btn-secondary" onClick={onTryMarket}>
            Try another market
          </button>
        </div>
      </div>
    </article>
  );
}
