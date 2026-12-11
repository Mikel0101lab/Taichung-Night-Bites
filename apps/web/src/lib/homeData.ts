import { plural } from './format';
import type { RatedBite, TopDish } from './types';

export const TOP_COUNT = 10; // two rows of five
export const MORE_COUNT = 5; // one row of five

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

/** "Sold by 5 stalls in Tunghai, Fengjia, and Yizhong Street" (counted like Compare), or '' when no stall sells it now. */
export function soldWhere(b: RatedBite) {
  if (!b.stall_count) return '';
  return `Sold by ${plural(b.stall_count, 'stall')} in ${listFormat.format((b.market_names ?? []).map((n) => n.replace(' Night Market', '')))}`;
}

/**
 * The Top 10 story as a screen reader hears it with the card: one sentence
 * per part. A part that already ends a sentence (".", "!", "?", "…", even
 * inside closing quotes) gets no second full stop.
 */
export function storyText(b: RatedBite) {
  const ingredients = b.ingredients ?? [];
  return [b.description, ingredients.length ? `Main ingredients: ${listFormat.format(ingredients)}` : '', soldWhere(b)]
    .map((s) => s?.trim() ?? '')
    .filter(Boolean)
    .map((s) => (/[.!?…]['"”’)]*$/.test(s) ? s : `${s}.`))
    .join(' ');
}

/**
 * Home page selections from the all-markets ranking (GET /api/top-bites):
 *  - Top Rated Dishes: the first ten ranked dishes (>= 3 reviews pooled).
 *  - tiedOut: dishes after the tenth that share its exact rank (a tie note).
 *  - More to Explore: dishes with fewer than 3 reviews first, then the next
 *    ranked dishes after the top ten, until there are five.
 */
export function homeSelections(bites: RatedBite[], underReviewed: RatedBite[]) {
  const top = bites.slice(0, TOP_COUNT);
  const cutoff = top[top.length - 1];
  const tiedOut = cutoff ? bites.slice(TOP_COUNT).filter((b) => b.rating_rank === cutoff.rating_rank).length : 0;
  const seen = new Set(top.map((b) => b.dish_id));
  const more = [...underReviewed, ...bites.slice(TOP_COUNT)].filter((b) => !seen.has(b.dish_id)).slice(0, MORE_COUNT);
  return { top, tiedOut, cutoffRating: cutoff?.avg_rating ?? null, more };
}

/**
 * "Top at <market>" label for dishes ranked first in a market (Query A,
 * GET /api/top-dishes, ties kept). Two markets read "Top at A and B";
 * more read "Top at A +2".
 */
export function topBadges(topDishes: TopDish[]) {
  const byDish = new Map<number, string[]>();
  for (const t of topDishes) {
    const name = t.market_name.replace(' Night Market', '').replace(' Street', '');
    byDish.set(t.dish_id, [...(byDish.get(t.dish_id) ?? []), name]);
  }
  const labels = new Map<number, string>();
  for (const [id, names] of byDish) {
    labels.set(id, names.length === 1 ? `Top at ${names[0]}` : names.length === 2 ? `Top at ${names[0]} and ${names[1]}` : `Top at ${names[0]} +${names.length - 1}`);
  }
  return labels;
}
