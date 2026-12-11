import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Star, Trophy } from 'lucide-react';
import { DishArt } from './DishArt';
import { formatNT, formatRating, plural } from '../lib/format';
import type { Category } from '../lib/types';

export interface PosterDish {
  dish_id: number;
  dish_name: string;
  category: Category;
  illustration_key: string | null;
  avg_rating: number | null;
  review_count: number;
}

/**
 * One dish as an illustrated poster (Home and Explore Food). The whole card
 * is one link named after the dish; name, rating and price are live text.
 * Photos are never shown here: the dish and item pages keep them.
 */
export function PosterCard({
  dish,
  to,
  price,
  priceKind = 'from',
  badge,
  note,
  eager = false,
  describedBy,
  action,
  children,
}: {
  dish: PosterDish;
  to: string;
  price?: number | null;
  priceKind?: 'from' | 'avg';
  badge?: string;
  note?: string;
  eager?: boolean;
  /** Id of text read after the dish name (the Home Top 10 story). */
  describedBy?: string;
  /** A control on the art, above the card link (the "About this dish" button). */
  action?: ReactNode;
  /** Extra content under the name, above the card link (the expanded story). */
  children?: ReactNode;
}) {
  const rated = dish.avg_rating != null && dish.review_count > 0;
  return (
    <article className="poster card card-interactive group relative flex h-full flex-col" data-testid="poster-card">
      <div className="poster-plate">
        <DishArt illustrationKey={dish.illustration_key} category={dish.category} eager={eager} />
        {badge && (
          <span className="poster-badge chip chip-accent shadow-sm">
            <Trophy size={13} aria-hidden="true" /> {badge}
          </span>
        )}
        {action}
      </div>
      <h3 className="poster-title">
        <Link to={to} aria-describedby={describedBy} className="after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none">
          {dish.dish_name}
        </Link>
      </h3>
      {children}
      {note && <p className="mx-1 mb-1 line-clamp-1 text-xs text-muted">{note}</p>}
      <p className="poster-meta mt-auto">
        {rated ? (
          <span className="inline-flex items-center gap-1" aria-label={`${formatRating(dish.avg_rating)} out of 5 from ${plural(dish.review_count, 'review')}`}>
            <Star size={14} className="fill-star text-star" aria-hidden="true" />
            <span className="tabular font-semibold text-fg">{formatRating(dish.avg_rating)}</span>
            <span className="tabular">({dish.review_count})</span>
          </span>
        ) : (
          <span className="chip">New</span>
        )}
        {price != null && (
          <span className="poster-price">
            {priceKind === 'avg' ? 'Avg ' : 'from '}
            {formatNT(price)}
          </span>
        )}
      </p>
    </article>
  );
}
