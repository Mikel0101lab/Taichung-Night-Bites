/**
 * Redesign: the Dessert category and the all-markets ranking used by the new
 * Home page (Top Rated Dishes, More to Explore).
 *
 * Extra rows are inserted here, after the shared fixtures, so the expected
 * answers in the other test files do not change:
 *   Market 2 'Tunghai Night Market' with one approved stall (7).
 *   Dish 10 'Split Dessert' (category 'dessert'):
 *     stall 1 (market 1) NT$70 with reviews 5, 5   -> 2 reviews in market 1
 *     stall 7 (market 2) NT$90 with review 5       -> 1 review in market 2
 *   Pooled over all markets it has 3 reviews at 5.0, so it is ranked first
 *   across all markets but is not ranked inside either market alone.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { resetDatabase } from '../src/scripts/db-reset.js';

process.env.NODE_ENV = 'test';

let app: import('express').Express;
let pool: import('mysql2/promise').Pool;
let q: typeof import('../src/sql/queries.js');

beforeAll(async () => {
  await resetDatabase({ test: true, quiet: true });
  ({ pool } = await import('../src/db.js'));
  app = (await import('../src/app.js')).createApp();
  q = await import('../src/sql/queries.js');

  await pool.query(`INSERT INTO Market (market_id, name, district, open_time, close_time, open_days)
                    VALUES (2, 'Tunghai Night Market', 'Longjing District', '17:00:00', '00:00:00', 'Daily')`);
  await pool.query(`INSERT INTO Stall (stall_id, market_id, stall_name, status) VALUES (7, 2, 'Tunghai Test Stall', 'approved')`);
  await pool.query(`INSERT INTO Dish (dish_id, dish_name, description, category, illustration_key)
                    VALUES (10, 'Split Dessert', 'Sold in two markets.', 'dessert', 'mango-shaved-ice')`);
  await pool.query(`INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd, status, is_available) VALUES
                    (20, 1, 10, 70, 'published', TRUE), (21, 7, 10, 90, 'published', TRUE)`);
  await pool.query(`INSERT INTO Review (menu_item_id, user_id, rating) VALUES (20, 1, 5), (20, 2, 5), (21, 3, 5)`);
  // A dessert whose only listing is a draft: three reviews, but never public.
  await pool.query(`INSERT INTO Dish (dish_id, dish_name, description, category) VALUES (11, 'Hidden Treat', 'Draft only.', 'dessert')`);
  await pool.query(`INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd, status) VALUES (22, 1, 11, 55, 'draft')`);
  await pool.query(`INSERT INTO Review (menu_item_id, user_id, rating) VALUES (22, 1, 5), (22, 2, 5), (22, 3, 5)`);
});

afterAll(async () => {
  await pool?.end();
});

describe('Dessert category', () => {
  it('is a stored category value', async () => {
    const [rows] = await pool.query(`SHOW COLUMNS FROM Dish LIKE 'category'`);
    expect((rows as { Type: string }[])[0].Type).toContain("'dessert'");
  });

  it('filters Explore to dessert dishes', async () => {
    const res = await request(app).get('/api/dishes?category=dessert');
    expect(res.status).toBe(200);
    expect(res.body.dishes.map((d: { dish_name: string }) => d.dish_name)).toEqual(['Split Dessert']);
  });

  it('still rejects an unknown category', async () => {
    const res = await request(app).get('/api/dishes?category=cake');
    expect(res.status).toBe(400);
  });
});

describe('Ranking across all markets', () => {
  it('pools reviews from every market when no market is given', async () => {
    const bites = await q.topRatedBites();
    const split = bites.find((b) => b.dish_name === 'Split Dessert');
    expect(split).toMatchObject({ review_count: 3, rating_rank: 1, category: 'dessert' });
    expect(Number(split!.avg_price)).toBe(80);
  });

  it('keeps the per-market rule unchanged', async () => {
    const inMarket1 = await q.topRatedBites(1);
    expect(inMarket1.map((b) => b.dish_name)).not.toContain('Split Dessert');
    expect(inMarket1.map((b) => b.dish_name).sort()).toEqual(['Dish A', 'Dish B']);
  });

  it('lists dishes under the review minimum across all markets', async () => {
    const more = await q.moreToExplore(undefined, 50);
    const names = more.map((m) => m.dish_name);
    expect(names).toContain('Dish C');
    expect(names).not.toContain('Split Dessert');
    expect(names).not.toContain('Dish A');
  });

  it('serves the all-markets ranking at /api/top-bites', async () => {
    const res = await request(app).get('/api/top-bites');
    expect(res.status).toBe(200);
    expect(res.body.minReviews).toBe(3);
    expect(res.body.bites[0]).toMatchObject({ dish_name: 'Split Dessert', rating_rank: 1 });
    expect(Array.isArray(res.body.moreToExplore)).toBe(true);
  });

  it('never shows a dish whose only listing is hidden', async () => {
    const res = await request(app).get('/api/top-bites');
    const names = [...res.body.bites, ...res.body.moreToExplore].map((b: { dish_name: string }) => b.dish_name);
    expect(names).not.toContain('Hidden Treat');
  });
});

/**
 * Round 2: the Home Top 10 story panel reads everything from /api/top-bites
 * (decision D22), and Compare's dish row and picker carry the poster key.
 * Rows added here are removed again, so earlier expectations hold.
 */
describe('Top 10 story fields and Compare fields (round 2)', () => {
  it('top-bites carries the description, ingredients and where it is sold', async () => {
    await pool.query(`INSERT INTO Dish_Ingredient (dish_id, ingredient_id) VALUES (10, 2), (10, 1)`);
    try {
      const res = await request(app).get('/api/top-bites');
      const dish = res.body.bites.find((b: { dish_id: number }) => b.dish_id === 10);
      expect(dish).toMatchObject({
        description: 'Sold in two markets.',
        ingredients: ['egg', 'peanut'],
        stall_count: 2,
        market_names: ['Fengjia Night Market', 'Tunghai Night Market'],
      });
    } finally {
      await pool.query(`DELETE FROM Dish_Ingredient WHERE dish_id = 10`);
    }
  });

  it('counts stalls like Compare, so an unavailable listing is left out', async () => {
    await pool.query(`INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd, status, is_available) VALUES (23, 2, 10, 80, 'published', FALSE)`);
    try {
      const [top, cmp] = await Promise.all([request(app).get('/api/top-bites'), request(app).get('/api/compare/dishes/10')]);
      const dish = top.body.bites.find((b: { dish_id: number }) => b.dish_id === 10);
      expect(dish.listing_count).toBe(3); // the public listing still counts for prices and ranking
      expect(dish.stall_count).toBe(2);
      expect(dish.stall_count).toBe(cmp.body.stats.stall_count);
    } finally {
      await pool.query(`DELETE FROM Menu_Item WHERE menu_item_id = 23`);
    }
  });

  it('lists no ingredients when none are recorded', async () => {
    const res = await request(app).get('/api/top-bites');
    expect(res.body.bites.find((b: { dish_id: number }) => b.dish_id === 10).ingredients).toEqual([]);
  });

  it('Compare returns the dish description and the poster keys', async () => {
    const one = await request(app).get('/api/compare/dishes/10');
    expect(one.body.dish).toMatchObject({ dish_id: 10, description: 'Sold in two markets.', illustration_key: 'mango-shaved-ice' });
    const list = await request(app).get('/api/compare/dishes');
    expect(list.body.dishes.find((d: { dish_id: number }) => d.dish_id === 10)).toMatchObject({ illustration_key: 'mango-shaved-ice' });
  });

  it('lists at most five ingredients, the first five by name', async () => {
    await pool.query(`INSERT INTO Ingredient (ingredient_id, ingredient_name) VALUES (901, 'basil'), (902, 'chili'), (903, 'garlic'), (904, 'tofu')`);
    await pool.query(`INSERT INTO Dish_Ingredient (dish_id, ingredient_id) VALUES (10, 904), (10, 1), (10, 903), (10, 2), (10, 902), (10, 901)`);
    try {
      const res = await request(app).get('/api/top-bites');
      expect(res.body.bites.find((b: { dish_id: number }) => b.dish_id === 10).ingredients).toEqual(['basil', 'chili', 'egg', 'garlic', 'peanut']);
    } finally {
      await pool.query(`DELETE FROM Dish_Ingredient WHERE dish_id = 10`);
      await pool.query(`DELETE FROM Ingredient WHERE ingredient_id IN (901, 902, 903, 904)`);
    }
  });
});
