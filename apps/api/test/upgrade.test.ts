/**
 * Integration tests for the upgrade: roles, owner applications, menu
 * management, photo uploads, guest restrictions, and the Budget Cart.
 *
 * The test database is built the way a real upgrade happens:
 *   schema.sql -> test-fixture.sql (old-style data) -> migrations ->
 *   test-fixture-upgrade.sql (owners, owner stalls, cart listings).
 */
import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { resetDatabase } from '../src/scripts/db-reset.js';

process.env.NODE_ENV = 'test';

let app: import('express').Express;
let pool: import('mysql2/promise').Pool;
let q: typeof import('../src/sql/queries.js');
let storedPath: typeof import('../src/media.js').storedPath;

const PASSWORD = 'TestPassword123';

beforeAll(async () => {
  await resetDatabase({ test: true, quiet: true });
  ({ pool } = await import('../src/db.js'));
  app = (await import('../src/app.js')).createApp();
  q = await import('../src/sql/queries.js');
  ({ storedPath } = await import('../src/media.js'));
});

afterAll(async () => {
  await pool?.end();
});

async function client(email?: string) {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.csrfToken as string;
  const c = {
    agent,
    get: (url: string) => agent.get(url),
    post: (url: string, body?: object) => agent.post(url).set('X-CSRF-Token', csrf).send(body),
    put: (url: string, body?: object) => agent.put(url).set('X-CSRF-Token', csrf).send(body),
    patch: (url: string, body?: object) => agent.patch(url).set('X-CSRF-Token', csrf).send(body),
    del: (url: string) => agent.delete(url).set('X-CSRF-Token', csrf),
    upload: (url: string, file: Buffer, name = 'photo.png') =>
      agent.post(url).set('X-CSRF-Token', csrf).attach('photo', file, name),
  };
  if (email) {
    const res = await c.post('/api/auth/login', { email, password: PASSWORD });
    expect(res.status).toBe(200);
  }
  return c;
}

const png = (w = 400, h = 300) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 120, b: 60 } } }).png().toBuffer();

const newUser = (overrides: object = {}) => ({
  first_name: 'New',
  last_name: 'Person',
  nickname: `np_${Math.random().toString(36).slice(2, 8)}`,
  email: `np_${Math.random().toString(36).slice(2, 8)}@test.local`,
  password: 'A-long-password-1',
  ...overrides,
});

// ------------------------------------------------------------------------
describe('Migration on existing data', () => {
  it('keeps every old row and marks old listings public', async () => {
    const [[counts]] = (await pool.query(
      `SELECT (SELECT COUNT(*) FROM Review WHERE review_id <= 8) AS old_reviews,
              (SELECT COUNT(*) FROM Users WHERE user_id <= 5) AS old_users,
              (SELECT COUNT(*) FROM Stall WHERE stall_id <= 2 AND status = 'approved' AND owner_user_id IS NULL) AS old_stalls,
              (SELECT COUNT(*) FROM Menu_Item WHERE menu_item_id <= 7 AND status = 'published' AND is_available = TRUE) AS old_items,
              (SELECT COUNT(*) FROM schema_migrations) AS migrations`,
    )) as any;
    expect(counts).toMatchObject({ old_reviews: 8, old_users: 5, old_stalls: 2, old_items: 7 });
    expect(counts.migrations).toBeGreaterThanOrEqual(2);
  });

  it('new rows default to private states', async () => {
    const [[defaults]] = (await pool.query(
      `SELECT COLUMN_NAME AS col, COLUMN_DEFAULT AS def FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Stall' AND COLUMN_NAME = 'status'`,
    )) as any;
    expect(String(defaults.def).replace(/'/g, '')).toBe('draft');
  });
});

describe('Registration and roles', () => {
  it('creates user and store-owner accounts from the chosen account type', async () => {
    const owner = await client();
    const res = await owner.post('/api/auth/register', newUser({ account_type: 'owner' }));
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('owner');
    const user = await client();
    const res2 = await user.post('/api/auth/register', newUser());
    expect(res2.body.user.role).toBe('user');
  });

  it('never accepts a role field from the client', async () => {
    const c = await client();
    const res = await c.post('/api/auth/register', newUser({ role: 'admin' }));
    expect(res.status).toBe(400);
  });

  it('requires a valid, single-use invitation code for admin accounts', async () => {
    const c = await client();
    expect((await c.post('/api/auth/register', newUser({ account_type: 'admin' }))).status).toBe(400);
    expect((await c.post('/api/auth/register', newUser({ account_type: 'admin', invite_code: 'TNB-wrong' }))).status).toBe(400);

    const admin = await client('admin@test.local');
    const inv = await admin.post('/api/admin/invitations', { expires_in_hours: 1 });
    expect(inv.status).toBe(201);
    const code = inv.body.code as string;

    const first = await (await client()).post('/api/auth/register', newUser({ account_type: 'admin', invite_code: code }));
    expect(first.status).toBe(201);
    expect(first.body.user.role).toBe('admin');
    const again = await (await client()).post('/api/auth/register', newUser({ account_type: 'admin', invite_code: code }));
    expect(again.status).toBe(400);
  });

  it('only stores a hash of the invitation code', async () => {
    const [rows] = (await pool.query(`SELECT token_hash FROM Admin_Invitation`)) as any;
    for (const r of rows) expect(r.token_hash).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe('Guests can browse but not write', () => {
  it('blocks the cart and reviews on the server', async () => {
    const guest = await client();
    expect((await guest.get('/api/cart')).status).toBe(401);
    expect((await guest.put('/api/cart/budget', { budget_ntd: 200 })).status).toBe(401);
    expect((await guest.post('/api/menu-items/1/reviews', { rating: 5 })).status).toBe(401);
    expect((await guest.get('/api/markets')).status).toBe(200);
    expect((await guest.get('/api/menu-items/8')).status).toBe(200);
  });
});

describe('Public visibility', () => {
  it('hides pending and suspended stalls and draft listings', async () => {
    expect((await request(app).get('/api/stalls/3')).status).toBe(200);
    expect((await request(app).get('/api/stalls/4')).status).toBe(404); // pending
    expect((await request(app).get('/api/stalls/6')).status).toBe(404); // suspended
    expect((await request(app).get('/api/menu-items/11')).status).toBe(404); // draft
    expect((await request(app).get('/api/menu-items/12')).status).toBe(404); // suspended stall
  });

  it('keeps hidden listings out of offers and price statistics', async () => {
    const res = await request(app).get('/api/offers?max_price=1000&pageSize=48');
    const ids = res.body.offers.map((o: any) => o.menu_item_id);
    expect(ids).toEqual(expect.arrayContaining([8, 9, 10]));
    expect(ids).not.toContain(11);
    expect(ids).not.toContain(12);
    // Cart Snack is sold publicly only at NT$30 (the NT$25 listing is on a suspended stall).
    const snack = await request(app).get('/api/dishes/9');
    expect(snack.body.stats.avg_price).toBe(30);
    expect(snack.body.offers).toHaveLength(1);
  });

  it('never exposes private applicant details on a public stall', async () => {
    const res = await request(app).get('/api/stalls/3');
    expect(res.body.stall).not.toHaveProperty('applicant_phone');
    expect(res.body.stall).not.toHaveProperty('applicant_name');
    expect(res.body.stall).not.toHaveProperty('owner_user_id');
  });
});

describe('Top-rated bites', () => {
  it('ranks every qualifying dish with ties sharing a rank', async () => {
    const bites = await q.topRatedBites(1);
    expect(bites.map((b) => b.dish_name).sort()).toEqual(['Dish A', 'Dish B']);
    expect(bites.every((b) => b.rating_rank === 1 && b.review_count >= 3)).toBe(true);
  });

  it('lists dishes below the review threshold separately', async () => {
    const more = await q.moreToExplore(1, 20);
    const names = more.map((m) => m.dish_name);
    expect(names).toContain('Dish C'); // 5.0 average but only two reviews
    expect(names).not.toContain('Dish A');
  });
});

describe('Budget Cart', () => {
  it('follows the required arithmetic: 200 -> 80 -> 30 -> 0, remove 50 -> 50', async () => {
    const u = await client('one@test.local');
    let res = await u.put('/api/cart/budget', { budget_ntd: 200 });
    expect(res.status).toBe(200);
    expect(res.body.remaining).toBe(200);

    res = await u.post('/api/cart/items', { menu_item_id: 8 }); // NT$120
    expect(res.status).toBe(201);
    expect(res.body.remaining).toBe(80);
    res = await u.post('/api/cart/items', { menu_item_id: 9 }); // NT$50
    expect(res.body.remaining).toBe(30);
    res = await u.post('/api/cart/items', { menu_item_id: 10 }); // NT$30
    expect(res.body.remaining).toBe(0);
    expect(res.body.subtotal).toBe(200);

    const fifty = res.body.lines.find((l: any) => l.menu_item_id === 9);
    res = await u.del(`/api/cart/items/${fifty.cart_item_id}`);
    expect(res.status).toBe(200);
    expect(res.body.remaining).toBe(50);
    expect(res.body.subtotal).toBe(150);

    // The plan survives a new sign-in (server-persisted).
    const again = await client('one@test.local');
    expect((await again.get('/api/cart')).body.remaining).toBe(50);
  });

  it('refuses additions that would go over budget', async () => {
    const u = await client('one@test.local');
    const res = await u.post('/api/cart/items', { menu_item_id: 8 }); // 120 > 50 left
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('over_budget');
  });

  it('validates quantities, rejects client prices and hidden listings', async () => {
    const u = await client('one@test.local');
    const line = (await u.get('/api/cart')).body.lines[0];
    expect((await u.patch(`/api/cart/items/${line.cart_item_id}`, { quantity: 0 })).status).toBe(400);
    expect((await u.patch(`/api/cart/items/${line.cart_item_id}`, { quantity: 21 })).status).toBe(400);
    expect((await u.patch(`/api/cart/items/${line.cart_item_id}`, { quantity: 1.5 })).status).toBe(400);
    expect((await u.post('/api/cart/items', { menu_item_id: 9, price_ntd: 1 })).status).toBe(400);
    expect((await u.post('/api/cart/items', { menu_item_id: 11 })).status).toBe(404); // draft
    expect((await u.post('/api/cart/items', { menu_item_id: 12 })).status).toBe(404); // suspended stall
    expect((await u.put('/api/cart/budget', { budget_ntd: 0 })).status).toBe(400);
    expect((await u.put('/api/cart/budget', { budget_ntd: 20001 })).status).toBe(400);
    expect((await u.put('/api/cart/budget', { budget_ntd: 99.5 })).status).toBe(400);
  });

  it("cannot touch another user's plan", async () => {
    const one = await client('one@test.local');
    const line = (await one.get('/api/cart')).body.lines[0];
    const two = await client('two@test.local');
    await two.put('/api/cart/budget', { budget_ntd: 500 });
    expect((await two.patch(`/api/cart/items/${line.cart_item_id}`, { quantity: 2 })).status).toBe(404);
    expect((await two.del(`/api/cart/items/${line.cart_item_id}`)).status).toBe(404);
  });

  it('flags price changes until acknowledged, and unavailable lines', async () => {
    const u = await client('three@test.local');
    await u.put('/api/cart/budget', { budget_ntd: 300 });
    await u.post('/api/cart/items', { menu_item_id: 9 }); // NT$50 at owner A's stall

    const owner = await client('ownera@test.local');
    expect((await owner.put('/api/owner/menu-items/9', { price_ntd: 60, is_available: true, display_name: null, description: null })).status).toBe(200);

    let cart = (await u.get('/api/cart')).body;
    let line = cart.lines[0];
    expect(line.price_changed).toBe(true);
    expect(line.acknowledged_price_ntd).toBe(50);
    expect(line.price_ntd).toBe(60);
    expect(cart.subtotal).toBe(60); // money is always counted at the current price

    cart = (await u.post(`/api/cart/items/${line.cart_item_id}/acknowledge`)).body;
    expect(cart.lines[0].price_changed).toBe(false);

    // Sold out -> unavailable, excluded from the subtotal.
    await owner.put('/api/owner/menu-items/9', { price_ntd: 60, is_available: false, display_name: null, description: null });
    cart = (await u.get('/api/cart')).body;
    line = cart.lines[0];
    expect(line.available).toBe(false);
    expect(line.unavailable_reason).toBe('sold_out');
    expect(cart.subtotal).toBe(0);
    expect(cart.remaining).toBe(300);

    cart = (await u.post('/api/cart/remove-unavailable')).body;
    expect(cart.lines).toHaveLength(0);
    await owner.put('/api/owner/menu-items/9', { price_ntd: 50, is_available: true, display_name: null, description: null });
  });

  it('stays within budget when many adds arrive at once', async () => {
    const u = await client('two@test.local');
    await u.del('/api/cart/items');
    await u.put('/api/cart/budget', { budget_ntd: 100 });
    const results = await Promise.all(Array.from({ length: 6 }, () => u.post('/api/cart/items', { menu_item_id: 10 }))); // NT$30 each
    const ok = results.filter((r) => r.status === 201).length;
    expect(ok).toBe(3);
    expect(results.filter((r) => r.status === 409).length).toBe(3);
    const cart = (await u.get('/api/cart')).body;
    expect(cart.subtotal).toBe(90);
    expect(cart.lines[0].quantity).toBe(3);
  });
});

describe('Store owners', () => {
  it('requires the owner role on the server', async () => {
    expect((await (await client()).get('/api/owner/stalls')).status).toBe(401);
    expect((await (await client('one@test.local')).get('/api/owner/stalls')).status).toBe(403);
    expect((await (await client('admin@test.local')).get('/api/owner/stalls')).status).toBe(403);
  });

  it("sees only their own stalls; another owner's look missing", async () => {
    const a = await client('ownera@test.local');
    const stalls = (await a.get('/api/owner/stalls')).body.stalls.map((s: any) => s.stall_id).sort();
    expect(stalls).toEqual([3, 4]);
    expect((await a.get('/api/owner/stalls/5')).status).toBe(404);
    expect((await a.get('/api/owner/stalls/5/menu-items')).status).toBe(404);
    expect((await a.put('/api/owner/menu-items/10', { price_ntd: 1, is_available: true })).status).toBe(404);
    expect((await a.post('/api/owner/menu-items/10/archive')).status).toBe(404);
    expect((await a.upload('/api/owner/menu-items/10/images', await png())).status).toBe(404);
  });

  it('cannot add menu items before approval', async () => {
    const a = await client('ownera@test.local');
    const res = await a.post('/api/owner/stalls/4/menu-items', { dish_id: 7, price_ntd: 80 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('not_approved');
  });

  it('cannot review their own stall', async () => {
    const a = await client('ownera@test.local');
    const res = await a.post('/api/menu-items/8/reviews', { rating: 5 });
    expect(res.status).toBe(403);
    expect((await a.get('/api/menu-items/8')).body.isOwnStall).toBe(true);
  });

  it('runs the application lifecycle with history, approving stalls independently', async () => {
    const a = await client('ownera@test.local');
    const admin = await client('admin@test.local');
    const application = {
      market_id: 1,
      stall_name: 'Owner A Third Stall',
      location_note: 'Lane 9',
      description: 'Rice rolls and soy milk, made fresh each night.',
      public_phone: null,
      public_email: null,
      applicant_name: 'Owner A',
      applicant_phone: '+886 900 000 000',
    };
    const created = await a.post('/api/owner/stalls', application);
    expect(created.status).toBe(201);
    const id = created.body.stall_id;
    expect((await request(app).get(`/api/stalls/${id}`)).status).toBe(404); // draft is private

    expect((await a.post(`/api/owner/stalls/${id}/submit`)).status).toBe(200);
    expect((await a.post(`/api/owner/stalls/${id}/submit`)).status).toBe(409); // already pending
    expect((await a.put(`/api/owner/stalls/${id}`, application)).status).toBe(409); // locked while pending

    const pending = (await admin.get('/api/admin/applications')).body.applications.map((x: any) => x.stall_id);
    expect(pending).toEqual(expect.arrayContaining([4, id]));

    expect((await admin.post(`/api/admin/stalls/${id}/decision`, { action: 'reject' })).status).toBe(400); // needs a reason
    expect((await admin.post(`/api/admin/stalls/${id}/decision`, { action: 'approve' })).status).toBe(200);
    expect((await request(app).get(`/api/stalls/${id}`)).status).toBe(200);

    // The other pending application is untouched.
    const other = (await a.get('/api/owner/stalls/4')).body.stall;
    expect(other.status).toBe('pending');

    const detail = (await a.get(`/api/owner/stalls/${id}`)).body;
    expect(detail.history.map((h: any) => h.to_status)).toEqual(['approved', 'pending', 'draft']);
    expect(detail.stall).not.toHaveProperty('owner_user_id');

    // Suspend hides it again; restore brings it back.
    expect((await admin.post(`/api/admin/stalls/${id}/decision`, { action: 'suspend', reason: 'Health check.' })).status).toBe(200);
    expect((await request(app).get(`/api/stalls/${id}`)).status).toBe(404);
    expect((await admin.post(`/api/admin/stalls/${id}/decision`, { action: 'restore' })).status).toBe(200);
    expect((await request(app).get(`/api/stalls/${id}`)).status).toBe(200);
  });

  it('creates listings as drafts and publishes them', async () => {
    const a = await client('ownera@test.local');
    const created = await a.post('/api/owner/stalls/3/menu-items', {
      new_dish: { dish_name: 'Owner Test Tea', category: 'drink', description: 'Iced oolong.' },
      price_ntd: 40,
    });
    expect(created.status).toBe(201);
    const id = created.body.menu_item_id;
    expect((await request(app).get(`/api/menu-items/${id}`)).status).toBe(404);
    expect((await a.post(`/api/owner/menu-items/${id}/publish`)).status).toBe(200);
    const pub = await request(app).get(`/api/menu-items/${id}`);
    expect(pub.status).toBe(200);
    expect(pub.body.item.category).toBe('drink');
    expect((await a.post(`/api/owner/menu-items/${id}/archive`)).status).toBe(200);
    expect((await request(app).get(`/api/menu-items/${id}`)).status).toBe(404);
    expect((await a.post(`/api/owner/menu-items/${id}/explode`)).status).toBe(404);
  });
});

describe('Photo uploads', () => {
  it('re-encodes, stores, and serves a public photo', async () => {
    const a = await client('ownera@test.local');
    const res = await a.upload('/api/owner/menu-items/8/images', await png());
    expect(res.status).toBe(201);
    const key = res.body.image.storage_key as string;
    expect(key).toMatch(/^[a-f0-9]{32}$/);
    expect(fs.existsSync(storedPath(key, 'full'))).toBe(true);
    expect(fs.existsSync(storedPath(key, 'thumb'))).toBe(true);

    const served = await request(app).get(`/api/media/${key}`);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');
    const item = await request(app).get('/api/menu-items/8');
    expect(item.body.images[0].storage_key).toBe(key);
  });

  it('rejects files that are not real photos, or are too small', async () => {
    const a = await client('ownera@test.local');
    const fake = await a.upload('/api/owner/menu-items/8/images', Buffer.from('<?php echo 1; ?>'), 'evil.png');
    expect(fake.status).toBe(400);
    const tiny = await a.upload('/api/owner/menu-items/8/images', await png(50, 50));
    expect(tiny.status).toBe(400);
  });

  it('keeps photos of hidden listings private', async () => {
    const b = await client('ownerb@test.local');
    // Item 10 is published; move it to draft, upload, then check who can see it.
    await b.post('/api/owner/menu-items/10/unpublish');
    const res = await b.upload('/api/owner/menu-items/10/images', await png());
    expect(res.status).toBe(201);
    const key = res.body.image.storage_key;
    expect((await request(app).get(`/api/media/${key}`)).status).toBe(404);
    expect((await (await client('ownera@test.local')).get(`/api/media/${key}`)).status).toBe(404);
    expect((await b.get(`/api/media/${key}`)).status).toBe(200);
    expect((await (await client('admin@test.local')).get(`/api/media/${key}`)).status).toBe(200);
    await b.post('/api/owner/menu-items/10/publish');
    expect((await request(app).get(`/api/media/${key}`)).status).toBe(200);
  });

  it('deletes the stored files with the photo', async () => {
    const a = await client('ownera@test.local');
    const res = await a.upload('/api/owner/menu-items/9/images', await png());
    const { image_id, storage_key } = res.body.image;
    expect((await a.del(`/api/owner/images/${image_id}`)).status).toBe(200);
    expect(fs.existsSync(storedPath(storage_key, 'full'))).toBe(false);
    expect((await request(app).get(`/api/media/${storage_key}`)).status).toBe(404);
  });

  it('limits a listing to 8 photos', async () => {
    const a = await client('ownera@test.local');
    const existing = (await a.get('/api/owner/menu-items/8')).body.images.length;
    for (let i = existing; i < 8; i++) {
      expect((await a.upload('/api/owner/menu-items/8/images', await png())).status).toBe(201);
    }
    const ninth = await a.upload('/api/owner/menu-items/8/images', await png());
    expect(ninth.status).toBe(409);
  });
});
