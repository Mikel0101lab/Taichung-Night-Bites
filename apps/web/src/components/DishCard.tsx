import { Link } from 'react-router';
import { Store } from 'lucide-react';
import type { ExploreDish } from '../lib/types';
import { categoryLabel, formatNT, plural } from '../lib/format';
import { ListingPhoto } from './Photo';
import { RatingSummary } from './ui';

/** One card per dish for the current market scope. */
export function DishCard({ dish, scopeLabel, marketId }: { dish: ExploreDish; scopeLabel: string; marketId?: number }) {
  const href = `/dishes/${dish.dish_id}${marketId ? `?market=${marketId}` : ''}`;
  const showRange = dish.listing_count > 1 && dish.min_price !== dish.max_price;
  return (
    <article className="card card-interactive group relative flex flex-col overflow-hidden">
      <div className="card-media relative aspect-[4/3] overflow-hidden bg-raised">
        <ListingPhoto coverKey={dish.photo_key} refPhoto={dish.ref_photo} refCredit={dish.ref_credit} alt={`${dish.dish_name}${dish.photo_stall ? ` from ${dish.photo_stall}` : ''}`} />
        <span className="chip absolute top-3 left-3 border border-line bg-surface/95">{categoryLabel(dish.category)}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-[1.35rem]">
          <Link to={href} className="after:absolute after:inset-0 focus-visible:outline-none">
            {dish.dish_name}
          </Link>
        </h3>
        {dish.matched_stalls.length > 0 && (
          <p className="mt-1 text-sm text-muted">
            Matched stall: <span className="font-semibold text-fg">{dish.matched_stalls.join(', ')}</span>
          </p>
        )}
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <div>
            <dt className="text-muted">Average price</dt>
            <dd className="tabular text-lg font-semibold">{formatNT(dish.avg_price)}</dd>
          </div>
          <div>
            <dt className="text-muted">{showRange ? 'Price range' : 'Stall price'}</dt>
            <dd className="tabular text-lg font-semibold">
              {showRange ? `${formatNT(dish.min_price)}–${dish.max_price}` : formatNT(dish.min_price)}
            </dd>
          </div>
        </dl>
        <div className="mt-3">
          <RatingSummary avg={dish.avg_rating} count={dish.review_count} />
        </div>
        <p className="mt-auto flex items-center gap-1.5 pt-4 text-sm text-muted">
          <Store size={15} aria-hidden="true" /> {plural(dish.listing_count, 'stall listing')} · {scopeLabel}
        </p>
      </div>
    </article>
  );
}
