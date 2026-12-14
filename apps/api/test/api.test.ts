/**
 * Integration tests against a REAL MySQL test database
 * (TEST_DB_NAME, recreated from database/test-fixture.sql).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { resetDatabase } from '../src/scripts/db-reset.js';

process.env.NODE_ENV = 'test';

let app: import('express').Express;
let pool: import('mysql2/promise').Pool;
let q: typeof import('../src/sql/queries.js');

const PASSWORD = 'TestPassword123';

beforeAll(async () => {
  await resetDatabase({ test: true, quiet: true });
  ({ pool } = await import('../src/db.js'));
  app = (await import('../src/app.js')).createApp();
  q = await import('../src/sql/queries.js');
});

afterAll(async () => {
  await pool?.end();
});

/** A browser-like client: keeps cookies and sends the CSRF header. */
async function client(email?: string) {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.csrfToken as string;
  const c = {
    agent,
    csrf,
    get: (url: string) => agent.get(url),
    post: (url: string, body?: object) => agent.post(url).set('X-CSRF-Token', csrf).send(body),
    put: (url: string, body?: object) => agent.put(url).set('X-CSRF-Token', csrf).send(body),
    patch: (url: string, body?: object) => agent.patch(url).set('X-CSRF-Token', csrf).send(body),
    del: (url: string) => agent.delete(url).set('X-CSRF-Token', csrf),
  };
  if (email) {
    const res = await c.post('/api/auth/login', { email, password: PASSWORD });
    expect(res.status).toBe(200);
  }
  return c;
}

// ------------------------------------------------------------------------
describe('Query A: top-rated dish per market', () => {
  it('returns every dish tied for first and skips dishes with < 3 reviews', async () => {
    const rows = await q.topDishesPerMarket();
    expect(rows.map((r) => r.dish_name).sort()).toEqual(['Dish A', 'Dish B']);
    for (const r of rows) {
      expect(r.avg_rating).toBe(4);
      expect(r.review_count).toBe(3);
    }
    // Dish C has a perfect 5.0 but only two reviews.
    expect(rows.find((r) => r.dish_name === 'Dish C')).toBeUndefined();
  });

  it('reports price statistics that are not biased by reviews', async () => {
    const a = (await q.topDishesPerMarket()).find((r) => r.dish_name === 'Dish A')!;
    expect(a.avg_price).toBe(80);
    expect(a.listing_count).toBe(2);
  });
});

describe('Query B: recorded ingredients without peanuts', () => {
  it('separates peanut-linked, populated, and unknown ingredient lists', async () => {
    const rows = await q.dishesWithoutPeanutsInMarket(1);
    const names = rows.map((r) => r.dish_name);
    expect(names).toContain('Dish E Egg'); // populated, no peanut
    expect(names).not.toContain('Dish D Peanut'); // peanut-linked
    expect(names).not.toContain('Dish F Unknown'); // no ingredient records
    expect(names).not.toContain('Dish A'); // also unknown
  });

  it('the explore filter treats unknown ingredients the same way', async () => {
    const res = await request(app).get('/api/dishes?exclude=1&sort=name');
    const names = res.body.dishes.map((d: any) => d.dish_name);
    expect(names).toEqual(['Dish E Egg']);
  });
});

describe('Query C: average-price budget', () => {
  it('averages listing prices, not review rows (Dish A = NT$80)', async () => {
    const rows = await q.dishesWithinBudget(80, 80);
    const a = rows.find((r) => r.dish_name === 'Dish A');
    expect(a?.avg_price).toBe(80);
    expect(a?.listing_count).toBe(2);
    // A wrong join-reviews-first query would give 73.33 and fail the 80–80 range.
  });

  it('uses inclusive bounds', async () => {
    const names = (await q.dishesWithinBudget(40, 50)).map((r) => r.dish_name);
    expect(names).toEqual(expect.arrayContaining(['Dish C', 'Dish D Peanut', 'Dish E Egg', 'Dish F Unknown']));
  });

  it('explore returns one card per dish with independent aggregates', async () => {
    const res = await request(app).get('/api/dishes?sort=name');
    const a = res.body.dishes.find((d: any) => d.dish_name === 'Dish A');
    expect(a).toMatchObject({ avg_price: 80, min_price: 60, max_price: 100, listing_count: 2, review_count: 3 });
    expect(a.avg_rating).toBe(4);
  });
});

// ------------------------------------------------------------------------
describe('Database constraints', () => {
  it('rejects ratings outside 1–5 and NULL ratings', async () => {
    await expect(pool.query('INSERT INTO Review (menu_item_id, user_id, rating) VALUES (5, 3, 6)')).rejects.toThrow();
    await expect(pool.query('INSERT INTO Review (menu_item_id, user_id, rating) VALUES (5, 3, 0)')).rejects.toThrow();
    await expect(pool.query('INSERT INTO Review (menu_item_id, user_id, rating) VALUES (5, 3, NULL)')).rejects.toThrow();
  });

  it('rejects non-positive prices', async () => {
    await expect(pool.query('INSERT INTO Menu_Item (stall_id, dish_id, price_ntd) VALUES (2, 5, 0)')).rejects.toThrow();
    await expect(pool.query('INSERT INTO Menu_Item (stall_id, dish_id, price_ntd) VALUES (2, 5, -10)')).rejects.toThrow();
  });

  it('rejects duplicate stall/dish listings and duplicate reviews', async () => {
    await expect(pool.query('INSERT INTO Menu_Item (stall_id, dish_id, price_ntd) VALUES (1, 1, 70)')).rejects.toThrow(/Duplicate/);
    await expect(pool.query('INSERT INTO Review (menu_item_id, user_id, rating) VALUES (1, 1, 4)')).rejects.toThrow(/Duplicate/);
  });

  it('rejects broken foreign keys', async () => {
    await expect(pool.query('INSERT INTO Stall (market_id, stall_name) VALUES (999, "Ghost")')).rejects.toThrow();
    await expect(pool.query('INSERT INTO Review (menu_item_id, user_id, rating) VALUES (999, 1, 4)')).rejects.toThrow();
  });
});

// ------------------------------------------------------------------------
describe('Accounts and reviews', () => {
  it('requires a CSRF token for writes', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'one@test.local', password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('csrf');
  });

  it('registers ordinary users only and rejects self-assigned admin', async () => {
    const c = await client();
    const bad = await c.post('/api/auth/register', {
      first_name: 'Eve', last_name: 'X', nickname: 'eve_admin', email: 'eve@test.local', password: 'Password123', role: 'admin',
    });
    expect(bad.status).toBe(400);
    const ok = await c.post('/api/auth/register', {
      first_name: 'New', last_name: 'Person', nickname: 'new_person', email: 'NEW@test.local', password: 'Password123',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.user.role).toBe('user');
    expect(ok.body.user.email).toBe('new@test.local');
    expect(ok.body.user.password_hash).toBeUndefined();
    const me = await c.get('/api/auth/me');
    expect(me.body.user.nickname).toBe('new_person');
    const dup = await c.post('/api/auth/register', {
      first_name: 'A', last_name: 'B', nickname: 'NEW_PERSON', email: 'other@test.local', password: 'Password123',
    });
    expect(dup.status).toBe(409);
    // The duplicate names its field, so the sign-up form can show the error on it.
    expect(dup.body.error.fields.nickname).toEqual(['That nickname is taken. Try another.']);
    const dupEmail = await c.post('/api/auth/register', {
      first_name: 'A', last_name: 'B', nickname: 'someone_else', email: 'new@test.local', password: 'Password123',
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.fields.email).toEqual(['An account with this email already exists.']);
  });

  it('lets a user create, block duplicate, edit, and delete their own review', async () => {
    const c = await client('three@test.local');
    const created = await c.post('/api/menu-items/5/reviews', { rating: 4, comment: '<b>nice</b>' });
    expect(created.status).toBe(201);
    const id = created.body.review.review_id;

    const dup = await c.post('/api/menu-items/5/reviews', { rating: 2 });
    expect(dup.status).toBe(409);
    expect(dup.body.error.details.review.review_id).toBe(id);

    const invalid = await c.put(`/api/reviews/${id}`, { rating: 9 });
    expect(invalid.status).toBe(400);

    const edited = await c.put(`/api/reviews/${id}`, { rating: 5, comment: '' });
    expect(edited.status).toBe(200);
    expect(edited.body.review).toMatchObject({ rating: 5, comment: null });

    const removed = await c.del(`/api/reviews/${id}`);
    expect(removed.status).toBe(200);
  });

  it("blocks changing another user's review and calling admin APIs", async () => {
    const c = await client('two@test.local');
    expect((await c.put('/api/reviews/1', { rating: 1 })).status).toBe(403); // review 1 belongs to user 1
    expect((await c.del('/api/reviews/1')).status).toBe(403);
    expect((await c.get('/api/admin/summary')).status).toBe(403);
    expect((await request(app).get('/api/admin/users')).status).toBe(401);
  });

  it('does not expose emails in public reviews', async () => {
    const res = await request(app).get('/api/menu-items/1/reviews');
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/@test\.local/);
  });

  it('blocks deactivated users, including an already signed-in session', async () => {
    const off = await client();
    const login = await off.post('/api/auth/login', { email: 'off@test.local', password: PASSWORD });
    expect(login.status).toBe(403);

    const user = await client('two@test.local');
    const admin = await client('admin@test.local');
    expect((await admin.patch('/api/admin/users/2', { is_active: false })).status).toBe(200);
    const attempt = await user.post('/api/menu-items/6/reviews', { rating: 3 });
    expect(attempt.status).toBe(401);
    await admin.patch('/api/admin/users/2', { is_active: true });
  });
});

// ------------------------------------------------------------------------
describe('Administration', () => {
  let admin: Awaited<ReturnType<typeof client>>;
  beforeEach(async () => {
    admin = await client('admin@test.local');
  });

  it('refuses to remove the last active administrator', async () => {
    const res = await admin.patch('/api/admin/users/4', { role: 'user' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('last_admin');
  });

  it('explains dependencies instead of deleting linked records', async () => {
    const market = await admin.del('/api/admin/markets/1');
    expect(market.status).toBe(409);
    expect(market.body.error.message).toMatch(/stall/);
    const item = await admin.del('/api/admin/menu-items/1');
    expect(item.status).toBe(409);
    expect(item.body.error.message).toMatch(/review/);
  });

  it('validates prices and duplicate listings with friendly errors', async () => {
    expect((await admin.post('/api/admin/menu-items', { stall_id: 2, dish_id: 5, price_ntd: 0 })).status).toBe(400);
    const dup = await admin.post('/api/admin/menu-items', { stall_id: 1, dish_id: 1, price_ntd: 70 });
    expect(dup.status).toBe(409);
    expect(dup.body.error.message).toMatch(/already lists/);
  });

  it('replaces dish ingredient links in one transaction and updates public data', async () => {
    const res = await admin.put('/api/admin/dishes/6', {
      dish_name: 'Dish F Unknown', description: null, category: 'snack', ingredient_ids: [2],
    });
    expect(res.status).toBe(200);
    const names = (await q.dishesWithoutPeanutsInMarket(1)).map((r) => r.dish_name);
    expect(names).toContain('Dish F Unknown');
    // A bad ingredient id rolls back the whole update.
    const bad = await admin.put('/api/admin/dishes/6', {
      dish_name: 'Renamed', description: null, category: 'snack', ingredient_ids: [2, 999],
    });
    expect(bad.status).toBe(400);
    const dish = await request(app).get('/api/dishes/6');
    expect(dish.body.dish.dish_name).toBe('Dish F Unknown');
    expect(dish.body.ingredients).toHaveLength(1);
  });

  it('never returns password hashes', async () => {
    const res = await admin.get('/api/admin/users');
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/password_hash|\$2[aby]\$/);
  });
});
