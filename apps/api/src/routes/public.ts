import { Router } from 'express';
import { select, selectOne } from '../db.js';
import { notFound } from '../errors.js';
import {
  COVER_SUBQUERY,
  MENU_ITEM_RATINGS_SUBQUERY,
  MIN_REVIEWS_FOR_RANKING,
  PUBLIC_LISTING,
  LISTING_PHOTO_COLUMNS,
  LISTING_PHOTO_JOIN,
  REF_PHOTO_JOIN,
  listingPhoto,
  compareDish,
  compareDishOptions,
  dishesWithinBudget,
  dishesWithoutPeanutsInMarket,
  exploreDishes,
  moreToExplore,
  offers,
  topDishesPerMarket,
  topRatedBites,
} from '../sql/queries.js';
import { budgetQuery, exploreQuery, idParam, marketScopeQuery, offersQuery, pageQuery } from '../validate.js';

/**
 * Public, read-only API. Guests may use every route here. Only approved
 * stalls and published listings are ever returned.
 */
export const publicRouter = Router();

const REVIEWS_PAGE_SIZE = 8;

/** A dish's reference photo for a page header (alias rp, from REF_PHOTO_JOIN). */
const DISH_REF_PHOTO = `rp.file_base AS ref_photo, rp.alt_text AS ref_alt, rp.credit AS ref_credit, rp.source_url AS ref_source,
  rp.width AS ref_width, rp.height AS ref_height`;

/** Columns for a listing card (aliases mi, d, r, c). */
const LISTING_CARD = `
  mi.menu_item_id, mi.stall_id, mi.price_ntd, mi.is_available,
  COALESCE(mi.display_name, d.dish_name) AS item_name,
  COALESCE(mi.description, d.description) AS description,
  d.dish_id, d.dish_name, d.category, d.illustration_key,
  r.avg_rating, COALESCE(r.review_count, 0) AS review_count,
  c.storage_key AS cover_key, c.alt_text AS cover_alt,
  ${LISTING_PHOTO_COLUMNS}`;

// ---------------------------------------------------------------- markets
publicRouter.get('/markets', async (_req, res) => {
  const markets = await select(
    `SELECT m.*,
            (SELECT COUNT(*) FROM Stall s WHERE s.market_id = m.market_id AND s.status = 'approved') AS stall_count,
            (SELECT COUNT(*) FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
              WHERE s.market_id = m.market_id AND ${PUBLIC_LISTING}) AS listing_count
     FROM Market m
     ORDER BY m.market_id`,
  );
  res.json({ markets });
});

publicRouter.get('/markets/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const market = await selectOne(`SELECT * FROM Market WHERE market_id = ?`, [id]);
  if (!market) throw notFound('Market');

  const stalls = await select<{ stall_id: number }>(
    `SELECT stall_id, stall_name, location_note, description
     FROM Stall WHERE market_id = ? AND status = 'approved' ORDER BY stall_name`,
    [id],
  );
  const items = await select<{ stall_id: number }>(
    `SELECT ${LISTING_CARD}
     FROM Menu_Item mi
     JOIN Stall s ON s.stall_id = mi.stall_id
     JOIN Dish d  ON d.dish_id  = mi.dish_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
     WHERE s.market_id = ? AND ${PUBLIC_LISTING}
     ORDER BY item_name`,
    [id],
  );
  const stallsWithItems = stalls.map((s) => ({ ...s, menu_items: items.filter((i) => i.stall_id === s.stall_id) }));

  const [topDishes, topBites, more, noPeanutDishes] = await Promise.all([
    topDishesPerMarket(id),
    topRatedBites(id),
    moreToExplore(id),
    dishesWithoutPeanutsInMarket(id),
  ]);
  res.json({
    market,
    stalls: stallsWithItems,
    topDishes,
    topBites,
    moreToExplore: more,
    noPeanutDishes,
    minReviews: MIN_REVIEWS_FOR_RANKING,
  });
});

/** The fuller "Top-rated bites" panel for one market (home page selector). */
publicRouter.get('/markets/:id/top-bites', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const [bites, more] = await Promise.all([topRatedBites(id), moreToExplore(id)]);
  res.json({ bites, moreToExplore: more, minReviews: MIN_REVIEWS_FOR_RANKING });
});

/** Home page "Top Rated Dishes" and "More to Explore": reviews pooled across every market. */
publicRouter.get('/top-bites', async (_req, res) => {
  const [bites, more] = await Promise.all([topRatedBites(), moreToExplore(undefined, 5)]);
  res.json({ bites, moreToExplore: more, minReviews: MIN_REVIEWS_FOR_RANKING });
});

// Query A for all markets.
publicRouter.get('/top-dishes', async (_req, res) => {
  res.json({ topDishes: await topDishesPerMarket(), minReviews: MIN_REVIEWS_FOR_RANKING });
});

// Query B for one market.
publicRouter.get('/markets/:id/no-peanuts', async (req, res) => {
  const id = idParam.parse(req.params.id);
  res.json({ dishes: await dishesWithoutPeanutsInMarket(id) });
});

// ----------------------------------------------------------------- stalls
publicRouter.get('/stalls/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  // Only PUBLIC business contacts are selected; applicant details stay private.
  const stall = await selectOne(
    `SELECT s.stall_id, s.stall_name, s.location_note, s.description, s.public_phone, s.public_email,
            (s.owner_user_id IS NOT NULL) AS owner_managed,
            m.market_id, m.name AS market_name, m.address, m.address_zh, m.open_time, m.close_time, m.open_days
     FROM Stall s JOIN Market m ON m.market_id = s.market_id
     WHERE s.stall_id = ? AND s.status = 'approved'`,
    [id],
  );
  if (!stall) throw notFound('Stall');
  const menuItems = await select(
    `SELECT ${LISTING_CARD}
     FROM Menu_Item mi
     JOIN Stall s ON s.stall_id = mi.stall_id
     JOIN Dish d ON d.dish_id = mi.dish_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
     WHERE mi.stall_id = ? AND ${PUBLIC_LISTING}
     ORDER BY mi.is_available DESC, item_name`,
    [id],
  );
  res.json({ stall, menuItems });
});

// ----------------------------------------------------------------- dishes
publicRouter.get('/dishes', async (req, res) => {
  const f = exploreQuery.parse(req.query);
  const rows = await exploreDishes({
    q: f.q || undefined,
    marketId: f.market,
    category: f.category,
    minAvg: f.min,
    maxAvg: f.max,
    excludeIngredientIds: f.exclude,
    sort: f.sort,
    page: f.page,
    pageSize: f.pageSize,
  });
  const total = rows[0]?.total_count ?? 0;
  res.json({
    dishes: rows.map(({ total_count: _t, matched_stalls, ...d }) => ({
      ...d,
      matched_stalls: matched_stalls ? matched_stalls.split('||') : [],
    })),
    total,
    page: f.page,
    pageSize: f.pageSize,
  });
});

publicRouter.get('/dishes/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { market } = marketScopeQuery.parse(req.query);

  // The dish's reference photo comes with it: the page shows it once, in the header (Update 3).
  const dish = await selectOne(
    `SELECT d.dish_id, d.dish_name, d.description, d.category, d.illustration_key, ${DISH_REF_PHOTO}
     FROM Dish d ${REF_PHOTO_JOIN} WHERE d.dish_id = ?`,
    [id],
  );
  if (!dish) throw notFound('Dish');

  const ingredients = await select(
    `SELECT i.ingredient_id, i.ingredient_name, i.allergen_flag
     FROM Dish_Ingredient di JOIN Ingredient i ON i.ingredient_id = di.ingredient_id
     WHERE di.dish_id = ? ORDER BY i.ingredient_name`,
    [id],
  );

  // Every PUBLIC stall offer of this dish, each with its OWN price, rating, and photo.
  const offerRows = await select<{ market_id: number }>(
    `SELECT mi.menu_item_id, mi.price_ntd, mi.is_available,
            COALESCE(mi.display_name, d.dish_name) AS item_name,
            s.stall_id, s.stall_name, s.location_note,
            m.market_id, m.name AS market_name,
            r.avg_rating, COALESCE(r.review_count, 0) AS review_count,
            c.storage_key AS cover_key, c.alt_text AS cover_alt,
            ${LISTING_PHOTO_COLUMNS}
     FROM Menu_Item mi
     JOIN Dish d   ON d.dish_id   = mi.dish_id
     JOIN Stall s  ON s.stall_id  = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
     WHERE mi.dish_id = ? AND ${PUBLIC_LISTING}
     ORDER BY mi.price_ntd, s.stall_name`,
    [id],
  );

  const scope = market ? 'AND s.market_id = ?' : '';
  const scopeParams = market ? [id, market] : [id];
  const priceStats = await selectOne<Record<string, number>>(
    `SELECT AVG(mi.price_ntd) AS avg_price, MIN(mi.price_ntd) AS min_price,
            MAX(mi.price_ntd) AS max_price, COUNT(*) AS listing_count
     FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE mi.dish_id = ? AND ${PUBLIC_LISTING} ${scope}`,
    scopeParams,
  );
  const ratingStats = await selectOne<Record<string, number>>(
    `SELECT AVG(rv.rating * 1e0) AS avg_rating, COUNT(*) AS review_count
     FROM Review rv
     JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
     JOIN Stall s      ON s.stall_id      = mi.stall_id
     WHERE mi.dish_id = ? AND ${PUBLIC_LISTING} ${scope}`,
    scopeParams,
  );

  const markets = [...new Map(offerRows.map((o: any) => [o.market_id, { market_id: o.market_id, name: o.market_name }])).values()];
  res.json({ dish, ingredients, offers: offerRows, stats: { ...priceStats, ...ratingStats, market_id: market ?? null }, markets });
});

// ------------------------------------------------------------- menu items
async function loadPublicItem(id: number) {
  return selectOne<Record<string, any>>(
    `SELECT mi.menu_item_id, mi.price_ntd, mi.is_available,
            COALESCE(mi.display_name, d.dish_name) AS item_name,
            mi.description AS listing_description,
            d.dish_id, d.dish_name, d.description, d.category, d.illustration_key,
            s.stall_id, s.stall_name, s.location_note, s.owner_user_id,
            m.market_id, m.name AS market_name,
            ${listingPhoto('file_base')} AS ref_photo, ${listingPhoto('alt_text')} AS ref_alt,
            ${listingPhoto('width')} AS ref_width, ${listingPhoto('height')} AS ref_height,
            ${listingPhoto('credit')} AS ref_credit, ${listingPhoto('source_url')} AS ref_source
     FROM Menu_Item mi
     JOIN Dish d   ON d.dish_id   = mi.dish_id
     JOIN Stall s  ON s.stall_id  = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id
     ${LISTING_PHOTO_JOIN}
     WHERE mi.menu_item_id = ? AND ${PUBLIC_LISTING}`,
    [id],
  );
}

publicRouter.get('/menu-items/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const row = await loadPublicItem(id);
  if (!row) throw notFound('Menu item');
  const { owner_user_id, ...item } = row;

  const [ingredients, images, summary, distributionRows] = await Promise.all([
    select(
      `SELECT i.ingredient_id, i.ingredient_name, i.allergen_flag
       FROM Dish_Ingredient di JOIN Ingredient i ON i.ingredient_id = di.ingredient_id
       WHERE di.dish_id = ? ORDER BY i.ingredient_name`,
      [item.dish_id],
    ),
    select(
      `SELECT image_id, storage_key, alt_text, width, height
       FROM Menu_Item_Image WHERE menu_item_id = ? ORDER BY sort_order, image_id`,
      [id],
    ),
    selectOne(`SELECT AVG(rating * 1e0) AS avg_rating, COUNT(*) AS review_count FROM Review WHERE menu_item_id = ?`, [id]),
    select<{ rating: number; n: number }>(`SELECT rating, COUNT(*) AS n FROM Review WHERE menu_item_id = ? GROUP BY rating`, [id]),
  ]);
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    rating: star,
    count: distributionRows.find((r) => r.rating === star)?.n ?? 0,
  }));
  const myReview = req.user
    ? await selectOne(`SELECT review_id, rating, comment, created_at FROM Review WHERE menu_item_id = ? AND user_id = ?`, [id, req.user.user_id])
    : null;
  // Owners may not review their own stall; the UI explains instead of showing the form.
  const isOwnStall = !!req.user && owner_user_id !== null && owner_user_id === req.user.user_id;

  res.json({ item, ingredients, images, summary, distribution, myReview, isOwnStall });
});

publicRouter.get('/menu-items/:id/reviews', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { page } = pageQuery.parse(req.query);
  if (!(await loadPublicItem(id))) throw notFound('Menu item');
  // Only public fields: nickname, never email or phone.
  const reviews = await select(
    `SELECT rv.review_id, rv.rating, rv.comment, rv.created_at, u.nickname,
            (rv.user_id = ?) AS is_mine
     FROM Review rv JOIN Users u ON u.user_id = rv.user_id
     WHERE rv.menu_item_id = ?
     ORDER BY rv.created_at DESC, rv.review_id DESC
     LIMIT ? OFFSET ?`,
    [req.user?.user_id ?? 0, id, REVIEWS_PAGE_SIZE, (page - 1) * REVIEWS_PAGE_SIZE],
  );
  const count = await selectOne<{ total: number }>(`SELECT COUNT(*) AS total FROM Review WHERE menu_item_id = ?`, [id]);
  res.json({ reviews, total: count?.total ?? 0, page, pageSize: REVIEWS_PAGE_SIZE });
});

// ----------------------------------------------------------------- offers
/** Individual listings, optionally at or below a price (budget planner). */
publicRouter.get('/offers', async (req, res) => {
  const f = offersQuery.parse(req.query);
  const filters = { maxPrice: f.max_price, marketId: f.market, category: f.category, q: f.q || undefined, sort: f.sort };
  const rows = await offers({ ...filters, page: f.page, pageSize: f.pageSize });
  // A page past the end (the set shrank, or a stale link) still reports the
  // real total, so the client can step back instead of showing "no bites".
  const total = rows.length ? rows[0].total_count : f.page > 1 ? ((await offers({ ...filters, page: 1, pageSize: 1 }))[0]?.total_count ?? 0) : 0;
  res.json({
    offers: rows.map(({ total_count: _t, ...o }) => o),
    total,
    page: f.page,
    pageSize: f.pageSize,
  });
});

// ------------------------------------------------------------ ingredients
publicRouter.get('/ingredients', async (_req, res) => {
  const ingredients = await select(`SELECT ingredient_id, ingredient_name, allergen_flag FROM Ingredient ORDER BY ingredient_name`);
  res.json({ ingredients });
});

// ---------------------------------------------------------------- compare
/** Dish picker for Compare: stall counts follow the chosen market scope. */
publicRouter.get('/compare/dishes', async (req, res) => {
  const { market } = marketScopeQuery.parse(req.query);
  res.json({ dishes: await compareDishOptions(market), market_id: market ?? null });
});

/** One dish in one scope: rows, price summary and market badges agree. */
publicRouter.get('/compare/dishes/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { market } = marketScopeQuery.parse(req.query);
  const dish = await selectOne(
    `SELECT d.dish_id, d.dish_name, d.category, d.description, d.illustration_key, ${DISH_REF_PHOTO}
     FROM Dish d ${REF_PHOTO_JOIN} WHERE d.dish_id = ?`,
    [id],
  );
  if (!dish) throw notFound('Dish');
  res.json({ dish, market_id: market ?? null, ...(await compareDish(id, market)) });
});

publicRouter.get('/compare/budget', async (req, res) => {
  const { min, max, market } = budgetQuery.parse(req.query);
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  res.json({ dishes: await dishesWithinBudget(low, high, market), min: low, max: high, market: market ?? null });
});
