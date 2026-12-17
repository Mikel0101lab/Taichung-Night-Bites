/**
 * Update 3: a reference photo per stall listing (migration 008), so stalls
 * that sell the same dish each show a different example photo.
 *
 * Extra rows are inserted here, after the shared fixtures:
 *   Market 2 with one approved stall (7).
 *   Dish 10 'Shared Noodles', sold by stall 1 (listing 20) and stall 7 (21),
 *   with a dish reference photo ('shared-noodles').
 *   Listing 21 also has its own photo ('shared-noodles-2').
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { resetDatabase } from '../src/scripts/db-reset.js';

process.env.NODE_ENV = 'test';

let app: import('express').Express;
let pool: import('mysql2/promise').Pool;

beforeAll(async () => {
  await resetDatabase({ test: true, quiet: true });
  ({ pool } = await import('../src/db.js'));
  app = (await import('../src/app.js')).createApp();

  await pool.query(`INSERT INTO Market (market_id, name, district, open_time, close_time, open_days)
                    VALUES (2, 'Tunghai Night Market', 'Longjing District', '17:00:00', '00:00:00', 'Daily')`);
  await pool.query(`INSERT INTO Stall (stall_id, market_id, stall_name, status) VALUES (7, 2, 'Second Noodle Stall', 'approved')`);
  await pool.query(`INSERT INTO Dish (dish_id, dish_name, description, category) VALUES
                    (10, 'Shared Noodles', 'Sold by two stalls.', 'main course'),
                    (11, 'Other Dish', 'No photo.', 'snack')`);
  await pool.query(`INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd, status, is_available) VALUES
                    (20, 1, 10, 80, 'published', TRUE), (21, 7, 10, 90, 'published', TRUE)`);
  await pool.query(`INSERT INTO Dish_Reference_Photo (dish_id, file_base, alt_text, width, height, credit, source_url)
                    VALUES (10, 'shared-noodles', 'A bowl of noodles', 1200, 900, 'Photo: A, CC0', 'https://example.test/a')`);
  await pool.query(`INSERT INTO Menu_Item_Reference_Photo (menu_item_id, dish_id, file_base, alt_text, width, height, credit, source_url)
                    VALUES (21, 10, 'shared-noodles-2', 'Another bowl of noodles', 900, 1200, 'Photo: B, CC BY 4.0', 'https://example.test/b')`);
});

afterAll(async () => {
  await pool?.end();
});

type Offer = { menu_item_id: number; ref_photo: string | null; ref_credit: string | null; ref_own?: number | boolean };
const byId = (offers: Offer[]) => Object.fromEntries(offers.map((o) => [o.menu_item_id, o]));

describe('A photo per stall listing', () => {
  it('the dish keeps its own photo and each stall gets its own', async () => {
    const res = await request(app).get('/api/dishes/10');
    expect(res.status).toBe(200);
    expect(res.body.dish.ref_photo).toBe('shared-noodles');
    const offers = byId(res.body.offers);
    expect(offers[20].ref_photo).toBe('shared-noodles'); // no photo of its own: the dish's
    expect(offers[21]).toMatchObject({ ref_photo: 'shared-noodles-2', ref_credit: 'Photo: B, CC BY 4.0' });
    // ref_own tells a stall card which photo is the stall's own (the card hides the dish's general photo).
    expect(Number(offers[20].ref_own)).toBe(0);
    expect(Number(offers[21].ref_own)).toBe(1);
  });

  it('Price Comparison and the offer list use the same photos', async () => {
    const compare = await request(app).get('/api/compare/dishes/10');
    expect(compare.status).toBe(200);
    expect(compare.body.dish.ref_photo).toBe('shared-noodles');
    expect(byId(compare.body.offers)[21].ref_photo).toBe('shared-noodles-2');
    const list = await request(app).get('/api/offers?q=Shared%20Noodles');
    expect(list.status).toBe(200);
    expect(byId(list.body.offers)[21].ref_photo).toBe('shared-noodles-2');
  });

  it('the listing page shows its own photo with its size, credit and source', async () => {
    const own = await request(app).get('/api/menu-items/21');
    expect(own.status).toBe(200);
    const item = own.body.item ?? own.body;
    expect(item).toMatchObject({
      ref_photo: 'shared-noodles-2',
      ref_alt: 'Another bowl of noodles',
      ref_width: 900,
      ref_height: 1200,
      ref_credit: 'Photo: B, CC BY 4.0',
      ref_source: 'https://example.test/b',
    });
    const other = await request(app).get('/api/menu-items/20');
    expect((other.body.item ?? other.body).ref_photo).toBe('shared-noodles');
  });

  it('stops using the photo once the listing has another dish', async () => {
    await pool.query(`UPDATE Menu_Item SET dish_id = 11 WHERE menu_item_id = 21`);
    const res = await request(app).get('/api/menu-items/21');
    expect((res.body.item ?? res.body).ref_photo).toBeNull();
    await pool.query(`UPDATE Menu_Item SET dish_id = 10 WHERE menu_item_id = 21`);
  });

  it('is deleted with its listing', async () => {
    await pool.query(`DELETE FROM Menu_Item WHERE menu_item_id = 21`);
    const [rows] = await pool.query(`SELECT COUNT(*) AS n FROM Menu_Item_Reference_Photo`);
    expect((rows as { n: number }[])[0].n).toBe(0);
  });
});
