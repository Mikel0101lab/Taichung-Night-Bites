import { Router } from 'express';
import { select, selectOne } from '../db.js';
import { notFound } from '../errors.js';
import {
  MENU_ITEM_RATINGS_SUBQUERY,
  MIN_REVIEWS_FOR_RANKING,
  dishesWithinBudget,
  dishesWithoutPeanutsInMarket,
  exploreDishes,
  topDishesPerMarket,
} from '../sql/queries.js';
import { budgetQuery, exploreQuery, idParam, marketScopeQuery, pageQuery } from '../validate.js';

export const publicRouter = Router();

const REVIEWS_PAGE_SIZE = 8;

// ---------------------------------------------------------------- markets
publicRouter.get('/markets', async (_req, res) => {
  const markets = await select(
    `SELECT m.*,
            (SELECT COUNT(*) FROM Stall s WHERE s.market_id = m.market_id) AS stall_count,
            (SELECT COUNT(*) FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
              WHERE s.market_id = m.market_id) AS listing_count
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
    `SELECT stall_id, stall_name, location_note FROM Stall WHERE market_id = ? ORDER BY stall_name`,
    [id],
  );
  const items = await select<{ stall_id: number }>(
    `SELECT mi.menu_item_id, mi.stall_id, mi.price_ntd, d.dish_id, d.dish_name, d.category,
            r.avg_rating, COALESCE(r.review_count, 0) AS review_count
     FROM Menu_Item mi
     JOIN Stall s ON s.stall_id = mi.stall_id
     JOIN Dish d  ON d.dish_id  = mi.dish_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     WHERE s.market_id = ?
     ORDER BY d.dish_name`,
    [id],
  );
  const stallsWithItems = stalls.map((s) => ({ ...s, menu_items: items.filter((i) => i.stall_id === s.stall_id) }));

  const [topDishes, noPeanutDishes] = await Promise.all([topDishesPerMarket(id), dishesWithoutPeanutsInMarket(id)]);
  res.json({ market, stalls: stallsWithItems, topDishes, noPeanutDishes, minReviews: MIN_REVIEWS_FOR_RANKING });
});

// Query A for all markets (home page).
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
  const stall = await selectOne(
    `SELECT s.stall_id, s.stall_name, s.location_note, m.market_id, m.name AS market_name
     FROM Stall s JOIN Market m ON m.market_id = s.market_id
     WHERE s.stall_id = ?`,
    [id],
  );
  if (!stall) throw notFound('Stall');
  const menuItems = await select(
    `SELECT mi.menu_item_id, mi.price_ntd, d.dish_id, d.dish_name, d.description, d.category,
            r.avg_rating, COALESCE(r.review_count, 0) AS review_count
     FROM Menu_Item mi
     JOIN Dish d ON d.dish_id = mi.dish_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     WHERE mi.stall_id = ?
     ORDER BY d.dish_name`,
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

  const dish = await selectOne(`SELECT dish_id, dish_name, description, category FROM Dish WHERE dish_id = ?`, [id]);
  if (!dish) throw notFound('Dish');

  const ingredients = await select(
    `SELECT i.ingredient_id, i.ingredient_name, i.allergen_flag
     FROM Dish_Ingredient di JOIN Ingredient i ON i.ingredient_id = di.ingredient_id
     WHERE di.dish_id = ? ORDER BY i.ingredient_name`,
    [id],
  );

  // Every stall offer of this dish, each with its OWN price and rating.
  const offers = await select<{ market_id: number }>(
    `SELECT mi.menu_item_id, mi.price_ntd, s.stall_id, s.stall_name, s.location_note,
            m.market_id, m.name AS market_name,
            r.avg_rating, COALESCE(r.review_count, 0) AS review_count
     FROM Menu_Item mi
     JOIN Stall s  ON s.stall_id  = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     WHERE mi.dish_id = ?
     ORDER BY mi.price_ntd, s.stall_name`,
    [id],
  );

  const scope = market ? 'AND s.market_id = ?' : '';
  const scopeParams = market ? [id, market] : [id];
  const priceStats = await selectOne<Record<string, number>>(
    `SELECT AVG(mi.price_ntd) AS avg_price, MIN(mi.price_ntd) AS min_price,
            MAX(mi.price_ntd) AS max_price, COUNT(*) AS listing_count
     FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE mi.dish_id = ? ${scope}`,
    scopeParams,
  );
  const ratingStats = await selectOne<Record<string, number>>(
    `SELECT AVG(rv.rating * 1e0) AS avg_rating, COUNT(*) AS review_count
     FROM Review rv
     JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
     JOIN Stall s      ON s.stall_id      = mi.stall_id
     WHERE mi.dish_id = ? ${scope}`,
    scopeParams,
  );

  const markets = [...new Map(offers.map((o: any) => [o.market_id, { market_id: o.market_id, name: o.market_name }])).values()];
  res.json({ dish, ingredients, offers, stats: { ...priceStats, ...ratingStats, market_id: market ?? null }, markets });
});

// ------------------------------------------------------------- menu items
publicRouter.get('/menu-items/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const item = await selectOne(
    `SELECT mi.menu_item_id, mi.price_ntd,
            d.dish_id, d.dish_name, d.description, d.category,
            s.stall_id, s.stall_name, s.location_note,
            m.market_id, m.name AS market_name
     FROM Menu_Item mi
     JOIN Dish d   ON d.dish_id   = mi.dish_id
     JOIN Stall s  ON s.stall_id  = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id
     WHERE mi.menu_item_id = ?`,
    [id],
  );
  if (!item) throw notFound('Menu item');

  const ingredients = await select(
    `SELECT i.ingredient_id, i.ingredient_name, i.allergen_flag
     FROM Dish_Ingredient di JOIN Ingredient i ON i.ingredient_id = di.ingredient_id
     WHERE di.dish_id = ? ORDER BY i.ingredient_name`,
    [(item as any).dish_id],
  );
  const summary = await selectOne(
    `SELECT AVG(rating * 1e0) AS avg_rating, COUNT(*) AS review_count FROM Review WHERE menu_item_id = ?`,
    [id],
  );
  const distributionRows = await select<{ rating: number; n: number }>(
    `SELECT rating, COUNT(*) AS n FROM Review WHERE menu_item_id = ? GROUP BY rating`,
    [id],
  );
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    rating: star,
    count: distributionRows.find((r) => r.rating === star)?.n ?? 0,
  }));
  const myReview = req.user
    ? await selectOne(
        `SELECT review_id, rating, comment, created_at FROM Review WHERE menu_item_id = ? AND user_id = ?`,
        [id, req.user.user_id],
      )
    : null;

  res.json({ item, ingredients, summary, distribution, myReview });
});

publicRouter.get('/menu-items/:id/reviews', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { page } = pageQuery.parse(req.query);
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

// ------------------------------------------------------------ ingredients
publicRouter.get('/ingredients', async (_req, res) => {
  const ingredients = await select(
    `SELECT ingredient_id, ingredient_name, allergen_flag FROM Ingredient ORDER BY ingredient_name`,
  );
  res.json({ ingredients });
});

// ---------------------------------------------------------------- compare
publicRouter.get('/compare/budget', async (req, res) => {
  const { min, max, market } = budgetQuery.parse(req.query);
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  res.json({ dishes: await dishesWithinBudget(low, high, market), min: low, max: high, market: market ?? null });
});
