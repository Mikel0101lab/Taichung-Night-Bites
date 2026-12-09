/**
 * The important read queries, kept in one file so they are easy to show
 * in the database presentation. See database/queries.sql and
 * docs/DATABASE.md for the plain-SQL versions and explanations.
 *
 * Rules used everywhere:
 *  - Price statistics and rating statistics are computed in SEPARATE
 *    subqueries and joined afterwards, so joining reviews can never repeat
 *    a price row and bias an average.
 *  - Only PUBLIC listings count: the stall is approved and the menu item
 *    is published. Draft, pending, rejected, suspended, and archived data
 *    never reaches public pages, rankings, or the budget planner.
 */
import { select } from '../db.js';

export const PEANUT = 'peanut'; // canonical Ingredient.ingredient_name

/** SQL condition for a publicly visible listing (aliases s = Stall, mi = Menu_Item). */
export const PUBLIC_LISTING = `s.status = 'approved' AND mi.status = 'published'`;

/** First photo (the cover) of every menu item. */
export const COVER_SUBQUERY = `
  SELECT menu_item_id, storage_key, alt_text, width, height
  FROM (
    SELECT img.menu_item_id, img.storage_key, img.alt_text, img.width, img.height,
           ROW_NUMBER() OVER (PARTITION BY img.menu_item_id ORDER BY img.sort_order, img.image_id) AS rn
    FROM Menu_Item_Image img
  ) ranked_images
  WHERE rn = 1`;

/**
 * One representative real photo per dish within a scope: the cover of the
 * first public listing that has photos. Returned with the stall's name so
 * the page can say whose photo it is.
 */
function dishPhotoSubquery(scope: string) {
  return `
    SELECT dish_id, storage_key AS photo_key, stall_name AS photo_stall
    FROM (
      SELECT mi.dish_id, c.storage_key, s.stall_name,
             ROW_NUMBER() OVER (PARTITION BY mi.dish_id ORDER BY mi.menu_item_id) AS rn
      FROM Menu_Item mi
      JOIN Stall s ON s.stall_id = mi.stall_id
      JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
      WHERE ${PUBLIC_LISTING} ${scope}
    ) dish_photos
    WHERE rn = 1`;
}

// ---------------------------------------------------------------------
// Query A — highest-rated dish per market (min. 3 reviews, ties kept)
// ---------------------------------------------------------------------
export interface TopDishRow {
  market_id: number;
  market_name: string;
  dish_id: number;
  dish_name: string;
  category: string;
  illustration_key: string | null;
  avg_rating: number;
  review_count: number;
  listing_count: number;
  avg_price: number;
}

export const MIN_REVIEWS_FOR_RANKING = 3;

export function topDishesPerMarket(marketId?: number) {
  const params: unknown[] = [];
  let marketFilter = '';
  if (marketId) {
    marketFilter = 'AND m.market_id = ?';
    params.push(marketId);
  }
  params.push(MIN_REVIEWS_FOR_RANKING);
  return select<TopDishRow>(
    `
    WITH dish_market_ratings AS (
      SELECT m.market_id, m.name AS market_name, d.dish_id, d.dish_name, d.category, d.illustration_key,
             AVG(r.rating * 1e0) AS avg_rating,          -- unrounded, floating point
             COUNT(r.review_id)  AS review_count
      FROM Market m
      JOIN Stall s      ON s.market_id    = m.market_id
      JOIN Menu_Item mi ON mi.stall_id    = s.stall_id
      JOIN Dish d       ON d.dish_id      = mi.dish_id
      JOIN Review r     ON r.menu_item_id = mi.menu_item_id
      WHERE ${PUBLIC_LISTING} ${marketFilter}
      GROUP BY m.market_id, m.name, d.dish_id, d.dish_name, d.category, d.illustration_key
      HAVING COUNT(r.review_id) >= ?
    ),
    ranked AS (
      SELECT dmr.*,
             DENSE_RANK() OVER (PARTITION BY dmr.market_id ORDER BY dmr.avg_rating DESC) AS rating_rank
      FROM dish_market_ratings dmr
    ),
    market_prices AS (                                  -- prices aggregated on their own
      SELECT s.market_id, mi.dish_id, AVG(mi.price_ntd) AS avg_price, COUNT(*) AS listing_count
      FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
      WHERE ${PUBLIC_LISTING}
      GROUP BY s.market_id, mi.dish_id
    )
    SELECT ranked.market_id, ranked.market_name, ranked.dish_id, ranked.dish_name, ranked.category,
           ranked.illustration_key, ranked.avg_rating, ranked.review_count, mp.avg_price, mp.listing_count
    FROM ranked
    JOIN market_prices mp ON mp.market_id = ranked.market_id AND mp.dish_id = ranked.dish_id
    WHERE ranked.rating_rank = 1
    ORDER BY ranked.market_name, ranked.dish_name`,
    params,
  );
}

// ---------------------------------------------------------------------
// "Top-rated bites" panel — every QUALIFYING dish in one market, ranked.
// Same rules as Query A (pooled reviews, >= 3, unrounded average), but it
// returns all qualifying dishes with their rank, so the page can show a
// fuller grid. Only rank 1 is ever labelled the market's top dish.
// ---------------------------------------------------------------------
export interface RatedBiteRow {
  dish_id: number;
  dish_name: string;
  category: string;
  illustration_key: string | null;
  avg_rating: number;
  review_count: number;
  rating_rank: number;
  avg_price: number;
  min_price: number;
  listing_count: number;
  photo_key: string | null;
  photo_stall: string | null;
}

export function topRatedBites(marketId: number) {
  return select<RatedBiteRow>(
    `
    WITH pooled AS (
      SELECT d.dish_id, d.dish_name, d.category, d.illustration_key,
             AVG(r.rating * 1e0) AS avg_rating, COUNT(r.review_id) AS review_count
      FROM Stall s
      JOIN Menu_Item mi ON mi.stall_id    = s.stall_id
      JOIN Dish d       ON d.dish_id      = mi.dish_id
      JOIN Review r     ON r.menu_item_id = mi.menu_item_id
      WHERE s.market_id = ? AND ${PUBLIC_LISTING}
      GROUP BY d.dish_id, d.dish_name, d.category, d.illustration_key
      HAVING COUNT(r.review_id) >= ?
    ),
    prices AS (
      SELECT mi.dish_id, AVG(mi.price_ntd) AS avg_price, MIN(mi.price_ntd) AS min_price, COUNT(*) AS listing_count
      FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
      WHERE s.market_id = ? AND ${PUBLIC_LISTING}
      GROUP BY mi.dish_id
    )
    SELECT p.dish_id, p.dish_name, p.category, p.illustration_key, p.avg_rating, p.review_count,
           DENSE_RANK() OVER (ORDER BY p.avg_rating DESC) AS rating_rank,
           pr.avg_price, pr.min_price, pr.listing_count,
           ph.photo_key, ph.photo_stall
    FROM pooled p
    JOIN prices pr ON pr.dish_id = p.dish_id
    LEFT JOIN (${dishPhotoSubquery('AND s.market_id = ?')}) ph ON ph.dish_id = p.dish_id
    ORDER BY p.avg_rating DESC, p.review_count DESC, p.dish_name`,
    [marketId, MIN_REVIEWS_FOR_RANKING, marketId, marketId],
  );
}

/** Public dishes in a market that do NOT meet the ranking threshold yet. */
export function moreToExplore(marketId: number, limit = 6) {
  return select<Omit<RatedBiteRow, 'rating_rank'> & { avg_rating: number | null }>(
    `
    SELECT d.dish_id, d.dish_name, d.category, d.illustration_key,
           r.avg_rating, COALESCE(r.review_count, 0) AS review_count,
           p.avg_price, p.min_price, p.listing_count, ph.photo_key, ph.photo_stall
    FROM Dish d
    JOIN (
      SELECT mi.dish_id, AVG(mi.price_ntd) AS avg_price, MIN(mi.price_ntd) AS min_price, COUNT(*) AS listing_count
      FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
      WHERE s.market_id = ? AND ${PUBLIC_LISTING}
      GROUP BY mi.dish_id
    ) p ON p.dish_id = d.dish_id
    LEFT JOIN (
      SELECT mi.dish_id, AVG(rv.rating * 1e0) AS avg_rating, COUNT(*) AS review_count
      FROM Review rv JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id JOIN Stall s ON s.stall_id = mi.stall_id
      WHERE s.market_id = ? AND ${PUBLIC_LISTING}
      GROUP BY mi.dish_id
    ) r ON r.dish_id = d.dish_id
    LEFT JOIN (${dishPhotoSubquery('AND s.market_id = ?')}) ph ON ph.dish_id = d.dish_id
    WHERE COALESCE(r.review_count, 0) < ?
    ORDER BY COALESCE(r.review_count, 0) DESC, d.dish_name
    LIMIT ?`,
    [marketId, marketId, marketId, MIN_REVIEWS_FOR_RANKING, limit],
  );
}

// ---------------------------------------------------------------------
// Query B — dishes sold in a market whose recorded ingredients exclude
// peanuts. Dishes with NO ingredient records are excluded (unknown).
// ---------------------------------------------------------------------
export interface NoPeanutRow {
  dish_id: number;
  dish_name: string;
  category: string;
}

export function dishesWithoutPeanutsInMarket(marketId: number) {
  return select<NoPeanutRow>(
    `
    SELECT d.dish_id, d.dish_name, d.category
    FROM Dish d
    WHERE EXISTS (SELECT 1
                  FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
                  WHERE mi.dish_id = d.dish_id AND s.market_id = ? AND ${PUBLIC_LISTING})
      AND EXISTS (SELECT 1 FROM Dish_Ingredient di WHERE di.dish_id = d.dish_id)
      AND NOT EXISTS (SELECT 1
                      FROM Dish_Ingredient di JOIN Ingredient i ON i.ingredient_id = di.ingredient_id
                      WHERE di.dish_id = d.dish_id AND i.ingredient_name = ?)
    ORDER BY d.dish_name`,
    [marketId, PEANUT],
  );
}

// ---------------------------------------------------------------------
// Query C — dishes whose AVERAGE listing price is inside [min, max]
// ---------------------------------------------------------------------
export interface BudgetRow {
  dish_id: number;
  dish_name: string;
  category: string;
  avg_price: number;
  min_price: number;
  max_price: number;
  listing_count: number;
}

export function dishesWithinBudget(min: number, max: number, marketId?: number) {
  const params: unknown[] = [];
  let scope = '';
  if (marketId) {
    scope = 'AND s.market_id = ?';
    params.push(marketId);
  }
  params.push(min, max);
  return select<BudgetRow>(
    `
    SELECT d.dish_id, d.dish_name, d.category,
           AVG(mi.price_ntd)      AS avg_price,
           MIN(mi.price_ntd)      AS min_price,
           MAX(mi.price_ntd)      AS max_price,
           COUNT(mi.menu_item_id) AS listing_count
    FROM Dish d
    JOIN Menu_Item mi ON mi.dish_id = d.dish_id
    JOIN Stall s      ON s.stall_id = mi.stall_id
    WHERE ${PUBLIC_LISTING} ${scope}
    GROUP BY d.dish_id, d.dish_name, d.category
    HAVING AVG(mi.price_ntd) BETWEEN ? AND ?          -- inclusive, unrounded
    ORDER BY avg_price, d.dish_name`,
    params,
  );
}

// ---------------------------------------------------------------------
// Explore — one row per dish in scope, with independent aggregates
// ---------------------------------------------------------------------
export const EXPLORE_SORTS = {
  name: 'd.dish_name ASC',
  price_asc: 'p.avg_price ASC, d.dish_name ASC',
  price_desc: 'p.avg_price DESC, d.dish_name ASC',
  rating: '(r.avg_rating IS NULL) ASC, r.avg_rating DESC, review_count DESC, d.dish_name ASC',
} as const;
export type ExploreSort = keyof typeof EXPLORE_SORTS;

export interface ExploreFilters {
  q?: string;
  marketId?: number;
  category?: string;
  minAvg?: number;
  maxAvg?: number;
  excludeIngredientIds?: number[];
  sort: ExploreSort;
  page: number;
  pageSize: number;
}

export interface ExploreRow {
  dish_id: number;
  dish_name: string;
  description: string | null;
  category: string;
  illustration_key: string | null;
  avg_price: number;
  min_price: number;
  max_price: number;
  listing_count: number;
  avg_rating: number | null;
  review_count: number;
  ingredient_count: number;
  has_peanut: number;
  matched_stalls: string | null;
  photo_key: string | null;
  photo_stall: string | null;
  total_count: number;
}

export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export function exploreDishes(f: ExploreFilters) {
  const scope = f.marketId ? 'AND s.market_id = ?' : '';
  const scopeParams = f.marketId ? [f.marketId] : [];
  const like = f.q ? `%${escapeLike(f.q)}%` : null;
  const params: unknown[] = [];

  // Prices, ratings, and photos in scope.
  params.push(...scopeParams, ...scopeParams, ...scopeParams);
  // Stall-name matches in scope (only when searching).
  const stallMatchJoin = like
    ? `LEFT JOIN (
         SELECT mi.dish_id, GROUP_CONCAT(DISTINCT s.stall_name ORDER BY s.stall_name SEPARATOR '||') AS matched_stalls
         FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
         WHERE s.stall_name LIKE ? AND ${PUBLIC_LISTING} ${scope}
         GROUP BY mi.dish_id
       ) sm ON sm.dish_id = d.dish_id`
    : '';
  if (like) params.push(like, ...scopeParams);

  const where: string[] = [];
  if (like) {
    where.push('(d.dish_name LIKE ? OR d.description LIKE ? OR sm.dish_id IS NOT NULL)');
    params.push(like, like);
  }
  if (f.category) {
    where.push('d.category = ?');
    params.push(f.category);
  }
  if (f.minAvg !== undefined) {
    where.push('p.avg_price >= ?');
    params.push(f.minAvg);
  }
  if (f.maxAvg !== undefined) {
    where.push('p.avg_price <= ?');
    params.push(f.maxAvg);
  }
  if (f.excludeIngredientIds?.length) {
    // Unknown ingredient lists cannot prove an exclusion, so they are left out.
    where.push('COALESCE(ing.ingredient_count, 0) > 0');
    where.push('NOT EXISTS (SELECT 1 FROM Dish_Ingredient dx WHERE dx.dish_id = d.dish_id AND dx.ingredient_id IN (?))');
    params.push(f.excludeIngredientIds);
  }

  params.push(f.pageSize, (f.page - 1) * f.pageSize);

  return select<ExploreRow>(
    `
    SELECT d.dish_id, d.dish_name, d.description, d.category, d.illustration_key,
           p.avg_price, p.min_price, p.max_price, p.listing_count,
           r.avg_rating, COALESCE(r.review_count, 0) AS review_count,
           COALESCE(ing.ingredient_count, 0) AS ingredient_count,
           COALESCE(ing.has_peanut, 0) AS has_peanut,
           ${like ? 'sm.matched_stalls' : 'NULL'} AS matched_stalls,
           ph.photo_key, ph.photo_stall,
           COUNT(*) OVER () AS total_count
    FROM Dish d
    JOIN (
      SELECT mi.dish_id, AVG(mi.price_ntd) AS avg_price, MIN(mi.price_ntd) AS min_price,
             MAX(mi.price_ntd) AS max_price, COUNT(*) AS listing_count
      FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
      WHERE ${PUBLIC_LISTING} ${scope}
      GROUP BY mi.dish_id
    ) p ON p.dish_id = d.dish_id
    LEFT JOIN (
      SELECT mi.dish_id, AVG(rv.rating * 1e0) AS avg_rating, COUNT(*) AS review_count
      FROM Review rv
      JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
      JOIN Stall s      ON s.stall_id      = mi.stall_id
      WHERE ${PUBLIC_LISTING} ${scope}
      GROUP BY mi.dish_id
    ) r ON r.dish_id = d.dish_id
    LEFT JOIN (${dishPhotoSubquery(scope)}) ph ON ph.dish_id = d.dish_id
    LEFT JOIN (
      SELECT di.dish_id, COUNT(*) AS ingredient_count,
             MAX(CASE WHEN i.ingredient_name = '${PEANUT}' THEN 1 ELSE 0 END) AS has_peanut
      FROM Dish_Ingredient di JOIN Ingredient i ON i.ingredient_id = di.ingredient_id
      GROUP BY di.dish_id
    ) ing ON ing.dish_id = d.dish_id
    ${stallMatchJoin}
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${EXPLORE_SORTS[f.sort]}
    LIMIT ? OFFSET ?`,
    params,
  );
}

// ---------------------------------------------------------------------
// Offers — individual stall listings (the budget planner works with
// these: a dish average cannot tell you what one stall charges).
// ---------------------------------------------------------------------
export const OFFER_SORTS = {
  price_asc: 'mi.price_ntd ASC, item_name ASC',
  price_desc: 'mi.price_ntd DESC, item_name ASC',
  rating: '(r.avg_rating IS NULL) ASC, r.avg_rating DESC, mi.price_ntd ASC',
  name: 'item_name ASC, mi.price_ntd ASC',
} as const;

export interface OfferFilters {
  maxPrice?: number;
  marketId?: number;
  category?: string;
  q?: string;
  sort: keyof typeof OFFER_SORTS;
  page: number;
  pageSize: number;
}

export const OFFER_COLUMNS = `
  mi.menu_item_id, mi.price_ntd, mi.is_available,
  COALESCE(mi.display_name, d.dish_name) AS item_name,
  d.dish_id, d.dish_name, d.category,
  s.stall_id, s.stall_name, m.market_id, m.name AS market_name,
  r.avg_rating, COALESCE(r.review_count, 0) AS review_count,
  c.storage_key AS cover_key, c.alt_text AS cover_alt`;

export function offers(f: OfferFilters) {
  const where = [PUBLIC_LISTING, 'mi.is_available = TRUE'];
  const params: unknown[] = [];
  if (f.maxPrice !== undefined) {
    where.push('mi.price_ntd <= ?');
    params.push(f.maxPrice);
  }
  if (f.marketId) {
    where.push('s.market_id = ?');
    params.push(f.marketId);
  }
  if (f.category) {
    where.push('d.category = ?');
    params.push(f.category);
  }
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    where.push('(d.dish_name LIKE ? OR mi.display_name LIKE ? OR s.stall_name LIKE ?)');
    params.push(like, like, like);
  }
  params.push(f.pageSize, (f.page - 1) * f.pageSize);
  return select<Record<string, any> & { total_count: number }>(
    `
    SELECT ${OFFER_COLUMNS}, COUNT(*) OVER () AS total_count
    FROM Menu_Item mi
    JOIN Stall s  ON s.stall_id  = mi.stall_id
    JOIN Market m ON m.market_id = s.market_id
    JOIN Dish d   ON d.dish_id   = mi.dish_id
    LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
    LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
    WHERE ${where.join(' AND ')}
    ORDER BY ${OFFER_SORTS[f.sort]}
    LIMIT ? OFFSET ?`,
    params,
  );
}

// ---------------------------------------------------------------------
// Per-menu-item rating summary (used by stall, dish, and item pages)
// ---------------------------------------------------------------------
export const MENU_ITEM_RATINGS_SUBQUERY = `
  SELECT rv.menu_item_id, AVG(rv.rating * 1e0) AS avg_rating, COUNT(*) AS review_count
  FROM Review rv
  GROUP BY rv.menu_item_id`;
