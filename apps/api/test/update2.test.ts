/**
 * Update 2 integration tests, against the separate TEST database only
 * (resetDatabase({ test: true }) refuses any name that does not end in _test).
 *
 *   - Budget planner: every eligible offer at or under the limit is reachable
 *     through pagination; NT$101 is excluded at NT$100.
 *   - Compare Prices, deterministic fixture for "Braised Pork Noodles"
 *     (U2-07), driven through the real Stall Owner and admin endpoints:
 *
 *       stage | All | Tunghai | Fengjia | Yizhong
 *         1   |  2  |    1    |    1    |    0
 *         2   |  3  |    1    |    1    |    1
 *         3   |  4  |    2    |    1    |    1
 *         4   |  5  |    2    |    2    |    1
 *
 *     then archive / sold out / suspension each drop the count, drafts never
 *     count, and photos or reviews never inflate counts or bias the mean.
 *   - Duplicate canonical dishes are refused; the role is shown as "Stall Owner".
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { resetDatabase } from '../src/scripts/db-reset.js';

process.env.NODE_ENV = 'test';

let app: import('express').Express;
let pool: import('mysql2/promise').Pool;
const PASSWORD = 'TestPassword123';

// Market ids in this fixture: 1 = Fengjia (from test-fixture.sql), 2 = Tunghai, 3 = Yizhong.
const FENGJIA = 1;
const TUNGHAI = 2;
const YIZHONG = 3;
const BPN = 50;

beforeAll(async () => {
  await resetDatabase({ test: true, quiet: true });
  ({ pool } = await import('../src/db.js'));
  app = (await import('../src/app.js')).createApp();
  await pool.query(`
    INSERT INTO Market (market_id, name, district, open_time, close_time, open_days) VALUES
      (2, 'Tunghai Night Market', 'Longjing District', '17:00:00', '00:30:00', 'Daily'),
      (3, 'Yizhong Street Night Market', 'North District', '15:00:00', '23:30:00', 'Daily')`);
  await pool.query(`
    INSERT INTO Dish (dish_id, dish_name, description, category) VALUES
      (50, 'Braised Pork Noodles', 'Compare fixture dish.', 'main course'),
      (60, 'Planner Zero Reviews', 'NT$100, never reviewed.', 'snack'),
      (61, 'Planner Low Rated', 'NT$99, one 1-star review.', 'snack'),
      (62, 'Planner Just Over', 'NT$101.', 'snack'),
      (63, 'Planner Draft', 'NT$80 draft.', 'snack')`);
  // Stage 1: two admin-managed approved stalls (Tunghai, Fengjia) already sell it.
  // Stalls 52-54 belong to the fixture owners and start with nothing listed.
  await pool.query(`
    INSERT INTO Stall (stall_id, market_id, owner_user_id, stall_name, status, submitted_at, decided_by, decided_at) VALUES
      (50, 2, NULL, 'BPN Tunghai One', 'approved', NULL, NULL, NULL),
      (51, 1, NULL, 'BPN Fengjia One', 'approved', NULL, NULL, NULL),
      (52, 3, 6, 'Owner A Yizhong', 'approved', '2026-12-01 10:00:00', 4, '2026-12-02 10:00:00'),
      (53, 2, 6, 'Owner A Tunghai Two', 'approved', '2026-12-01 10:00:00', 4, '2026-12-02 10:00:00'),
      (54, 1, 7, 'Owner B Fengjia Two', 'approved', '2026-12-01 10:00:00', 4, '2026-12-02 10:00:00')`);
  await pool.query(`
    INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd, status, is_available) VALUES
      (50, 50, 50, 90, 'published', TRUE),
      (51, 51, 50, 110, 'published', TRUE),
      (60, 51, 60, 100, 'published', TRUE),
      (61, 51, 61, 99, 'published', TRUE),
      (62, 51, 62, 101, 'published', TRUE),
      (63, 51, 63, 80, 'draft', TRUE)`);
  await pool.query(`INSERT INTO Review (menu_item_id, user_id, rating, comment) VALUES (61, 1, 1, 'Not for me.')`);
});

afterAll(async () => {
  await pool?.end();
});

async function client(email?: string) {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.csrfToken as string;
  const c = {
    get: (url: string) => agent.get(url),
    post: (url: string, body?: object) => agent.post(url).set('X-CSRF-Token', csrf).send(body),
    put: (url: string, body?: object) => agent.put(url).set('X-CSRF-Token', csrf).send(body),
    upload: (url: string, file: Buffer) => agent.post(url).set('X-CSRF-Token', csrf).attach('photo', file, 'photo.png'),
  };
  if (email) expect((await c.post('/api/auth/login', { email, password: PASSWORD })).status).toBe(200);
  return c;
}

const png = (shade: number) =>
  sharp({ create: { width: 640, height: 480, channels: 3, background: { r: shade, g: 120, b: 60 } } }).png().toBuffer();

// ------------------------------------------------------------------ planner
describe('Budget planner: all bites within your budget', () => {
  async function allPages(max: number, pageSize = 2) {
    const seen: { menu_item_id: number; price_ntd: number }[] = [];
    const totals = new Set<number>();
    for (let page = 1; page < 50; page++) {
      const res = await request(app).get(`/api/offers?max_price=${max}&pageSize=${pageSize}&page=${page}`);
      expect(res.status).toBe(200);
      totals.add(res.body.total); // the same on every page, including one past the end
      seen.push(...res.body.offers);
      if (res.body.offers.length < pageSize) break;
    }
    expect(totals.size).toBe(1);
    return { seen, total: [...totals][0] };
  }

  it('reaches every eligible offer at or under NT$100, including unrated and low-rated ones', async () => {
    const [[{ n }]] = (await pool.query(
      `SELECT COUNT(*) AS n FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
       WHERE s.status = 'approved' AND mi.status = 'published' AND mi.is_available AND mi.price_ntd > 0 AND mi.price_ntd <= 100`,
    )) as any;
    const { seen, total } = await allPages(100);
    expect(total).toBe(Number(n));
    expect(seen).toHaveLength(Number(n));
    expect(new Set(seen.map((o) => o.menu_item_id)).size).toBe(seen.length); // no duplicates across pages
    const ids = seen.map((o) => o.menu_item_id);
    expect(ids).toEqual(expect.arrayContaining([60, 61, 50])); // NT$100 boundary, 1-star, NT$90
    expect(ids).not.toContain(62); // NT$101
    expect(ids).not.toContain(63); // draft
    expect(seen.every((o) => o.price_ntd <= 100)).toBe(true);
  });

  it('includes NT$101 once the remaining budget reaches it', async () => {
    const { seen } = await allPages(101, 48);
    expect(seen.map((o) => o.menu_item_id)).toContain(62);
  });
});

// ------------------------------------------------------------------ compare
interface Scoped {
  option: number | null; // dish picker label count
  offers: number; // rows
  stalls: number; // summary
  marketCount: number | null; // per-market chip from the "all markets" response
}

async function scoped(market?: number): Promise<Scoped> {
  const qs = market ? `?market=${market}` : '';
  const [opts, detail, all] = await Promise.all([
    request(app).get(`/api/compare/dishes${qs}`),
    request(app).get(`/api/compare/dishes/${BPN}${qs}`),
    request(app).get(`/api/compare/dishes/${BPN}`),
  ]);
  expect(opts.status).toBe(200);
  expect(detail.status).toBe(200);
  const option = opts.body.dishes.find((d: { dish_id: number }) => d.dish_id === BPN);
  const chip = market ? all.body.markets.find((m: { market_id: number }) => m.market_id === market) : null;
  return {
    option: option ? Number(option.stall_count) : null,
    offers: detail.body.offers.length,
    stalls: Number(detail.body.stats.stall_count),
    marketCount: chip ? Number(chip.stall_count) : null,
  };
}

/** Assert one row of the fixture table across picker, rows, summary and market chips. */
async function expectStage(all: number, tunghai: number, fengjia: number, yizhong: number) {
  const a = await scoped();
  expect(a).toMatchObject({ option: all, offers: all, stalls: all });
  for (const [market, n] of [
    [TUNGHAI, tunghai],
    [FENGJIA, fengjia],
    [YIZHONG, yizhong],
  ] as const) {
    const s = await scoped(market);
    expect({ market, ...s }).toEqual({ market, option: n, offers: n, stalls: n, marketCount: n });
  }
}

describe('Compare Prices: scoped, live counts (U2-07 fixture)', () => {
  let a: Awaited<ReturnType<typeof client>>;
  let b: Awaited<ReturnType<typeof client>>;
  const ids: Record<string, number> = {};

  beforeAll(async () => {
    a = await client('ownera@test.local');
    b = await client('ownerb@test.local');
  });

  async function list(owner: typeof a, stall: number, price: number) {
    const res = await owner.post(`/api/owner/stalls/${stall}/menu-items`, { dish_id: BPN, price_ntd: price });
    expect(res.status).toBe(201);
    return res.body.menu_item_id as number;
  }

  it('stage 1: All 2 · Tunghai 1 · Fengjia 1 · Yizhong 0 (an empty market stays listed with 0)', async () => {
    await expectStage(2, 1, 1, 0);
    const y = await request(app).get(`/api/compare/dishes/${BPN}?market=${YIZHONG}`);
    expect(y.body.offers).toEqual([]);
    expect(y.body.stats.min_price).toBeNull();
  });

  it('a draft listing does not count until it is published (stage 2: 3 · 1 · 1 · 1)', async () => {
    ids.y = await list(a, 52, 100);
    await expectStage(2, 1, 1, 0);
    expect((await a.post(`/api/owner/menu-items/${ids.y}/publish`)).status).toBe(200);
    await expectStage(3, 1, 1, 1);
  });

  it('stage 3: 4 · 2 · 1 · 1', async () => {
    ids.t2 = await list(a, 53, 120);
    expect((await a.post(`/api/owner/menu-items/${ids.t2}/publish`)).status).toBe(200);
    await expectStage(4, 2, 1, 1);
  });

  it('stage 4: 5 · 2 · 2 · 1, with a pending draft elsewhere still not counted', async () => {
    ids.f2 = await list(b, 54, 130);
    await expectStage(4, 2, 1, 1);
    expect((await b.post(`/api/owner/menu-items/${ids.f2}/publish`)).status).toBe(200);
    // Owner B also starts an unpublished listing of the same dish at another Fengjia stall.
    ids.draft = await list(b, 5, 60);
    await expectStage(5, 2, 2, 1);
  });

  it('photos and reviews never inflate counts or bias the mean price', async () => {
    const before = await request(app).get(`/api/compare/dishes/${BPN}`);
    for (const shade of [180, 200]) expect((await a.upload(`/api/owner/menu-items/${ids.t2}/images`, await png(shade))).status).toBe(201);
    await pool.query(`INSERT INTO Review (menu_item_id, user_id, rating) VALUES (50, 1, 5), (50, 2, 4), (50, 3, 2), (51, 1, 3)`);
    await expectStage(5, 2, 2, 1);
    const after = await request(app).get(`/api/compare/dishes/${BPN}`);
    // (90 + 110 + 100 + 120 + 130) / 5 = 110, whatever is joined for display.
    expect(Number(after.body.stats.avg_price)).toBe(110);
    expect(after.body.stats).toMatchObject({ min_price: 90, max_price: 130 });
    expect(after.body.stats).toEqual(before.body.stats);
    const t = await request(app).get(`/api/compare/dishes/${BPN}?market=${TUNGHAI}`);
    expect(Number(t.body.stats.avg_price)).toBe(105); // (90 + 120) / 2
  });

  it('a display-name edit keeps the listing in the comparison', async () => {
    const res = await a.put(`/api/owner/menu-items/${ids.t2}`, { display_name: 'House Lu Rou Mian', price_ntd: 120, is_available: true });
    expect(res.status).toBe(200);
    await expectStage(5, 2, 2, 1);
    const t = await request(app).get(`/api/compare/dishes/${BPN}?market=${TUNGHAI}`);
    expect(t.body.offers.map((o: { item_name: string }) => o.item_name)).toContain('House Lu Rou Mian');
  });

  it('archiving one listing drops the count (Fengjia 2 -> 1)', async () => {
    expect((await b.post(`/api/owner/menu-items/${ids.f2}/archive`)).status).toBe(200);
    await expectStage(4, 2, 1, 1);
  });

  it('sold out and stall suspension also leave the comparison, and come back', async () => {
    expect((await a.put(`/api/owner/menu-items/${ids.t2}`, { price_ntd: 120, is_available: false })).status).toBe(200);
    await expectStage(3, 1, 1, 1);
    expect((await a.put(`/api/owner/menu-items/${ids.t2}`, { price_ntd: 120, is_available: true })).status).toBe(200);
    await expectStage(4, 2, 1, 1);

    const admin = await client('admin@test.local');
    expect((await admin.post('/api/admin/stalls/52/decision', { action: 'suspend', reason: 'Fixture check.' })).status).toBe(200);
    await expectStage(3, 2, 1, 0);
    expect((await admin.post('/api/admin/stalls/52/decision', { action: 'restore' })).status).toBe(200);
    await expectStage(4, 2, 1, 1);
  });
});

// ------------------------------------------------------------ dish catalog
describe('Canonical dishes and labels', () => {
  it('refuses a near-duplicate dish name and points to the existing dish', async () => {
    const a = await client('ownera@test.local');
    const res = await a.post('/api/owner/stalls/53/menu-items', {
      new_dish: { dish_name: 'braised-pork  NOODLES', category: 'main course' },
      price_ntd: 95,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('duplicate_dish');
    expect(res.body.error.details.dish_id).toBe(BPN);
  });

  it('lists catalog dishes with how many stalls sell them', async () => {
    const a = await client('ownera@test.local');
    const res = await a.get('/api/owner/dishes');
    const bpn = res.body.dishes.find((d: { dish_id: number }) => d.dish_id === BPN);
    expect(Number(bpn.stall_count)).toBe(4);
  });

  it('calls the role "Stall Owner" in server messages', async () => {
    const u = await client('one@test.local');
    const res = await u.get('/api/owner/overview');
    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/Stall Owner/);
  });
});
