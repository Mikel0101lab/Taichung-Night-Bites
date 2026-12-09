import { Router } from 'express';
import type { PoolConnection } from 'mysql2/promise';
import { requireAdmin } from '../auth.js';
import { execute, select, selectOne, withTransaction } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import {
  adminReviewQuery,
  dishBody,
  idParam,
  ingredientBody,
  marketBody,
  menuItemBody,
  menuItemUpdateBody,
  stallBody,
  userUpdateBody,
} from '../validate.js';
import { z } from 'zod';

/**
 * Administration API. Every route below is protected on the SERVER by
 * requireAdmin; hiding links in the frontend is not security.
 *
 * Deletion policy: linked records are never deleted silently. If a row
 * is still referenced (e.g. a market that has stalls) we answer 409 and
 * say what depends on it. Only Dish_Ingredient links are removed
 * together with their dish, because they are part of the dish.
 */
export const adminRouter = Router();
adminRouter.use(requireAdmin);

async function countOf(sql: string, id: number) {
  const row = await selectOne<{ n: number }>(sql, [id]);
  return row?.n ?? 0;
}

function blocked(message: string): never {
  throw new HttpError(409, message, 'in_use');
}

// ---------------------------------------------------------------- summary
adminRouter.get('/summary', async (_req, res) => {
  const counts = await selectOne(
    `SELECT (SELECT COUNT(*) FROM Market) AS markets,
            (SELECT COUNT(*) FROM Stall) AS stalls,
            (SELECT COUNT(*) FROM Dish) AS dishes,
            (SELECT COUNT(*) FROM Ingredient) AS ingredients,
            (SELECT COUNT(*) FROM Menu_Item) AS menu_items,
            (SELECT COUNT(*) FROM Review) AS reviews,
            (SELECT COUNT(*) FROM Users) AS users,
            (SELECT COUNT(*) FROM Users WHERE is_active = TRUE) AS active_users,
            (SELECT COUNT(*) FROM Users WHERE role = 'admin' AND is_active = TRUE) AS active_admins`,
  );
  const recentReviews = await select(
    `SELECT rv.review_id, rv.rating, rv.comment, rv.created_at, u.nickname, d.dish_name, s.stall_name
     FROM Review rv
     JOIN Users u ON u.user_id = rv.user_id
     JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
     JOIN Dish d ON d.dish_id = mi.dish_id
     JOIN Stall s ON s.stall_id = mi.stall_id
     ORDER BY rv.created_at DESC LIMIT 5`,
  );
  res.json({ counts, recentReviews });
});

// ---------------------------------------------------------------- markets
adminRouter.get('/markets', async (_req, res) => {
  res.json({
    markets: await select(
      `SELECT m.*, (SELECT COUNT(*) FROM Stall s WHERE s.market_id = m.market_id) AS stall_count
       FROM Market m ORDER BY m.name`,
    ),
  });
});

const MARKET_COLS = [
  'name', 'district', 'address', 'latitude', 'longitude', 'description',
  'open_time', 'close_time', 'open_days', 'transport_info', 'payment_info',
] as const;

adminRouter.post('/markets', async (req, res) => {
  const b = marketBody.parse(req.body);
  const r = await execute(
    `INSERT INTO Market (${MARKET_COLS.join(', ')}) VALUES (${MARKET_COLS.map(() => '?').join(', ')})`,
    MARKET_COLS.map((c) => b[c]),
  );
  res.status(201).json({ market_id: r.insertId });
});

adminRouter.put('/markets/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const b = marketBody.parse(req.body);
  const r = await execute(
    `UPDATE Market SET ${MARKET_COLS.map((c) => `${c} = ?`).join(', ')} WHERE market_id = ?`,
    [...MARKET_COLS.map((c) => b[c]), id],
  );
  if (!r.affectedRows) throw notFound('Market');
  res.json({ ok: true });
});

adminRouter.delete('/markets/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const stalls = await countOf(`SELECT COUNT(*) AS n FROM Stall WHERE market_id = ?`, id);
  if (stalls) blocked(`This market still has ${stalls} stall(s). Delete or move those stalls first.`);
  const r = await execute(`DELETE FROM Market WHERE market_id = ?`, [id]);
  if (!r.affectedRows) throw notFound('Market');
  res.json({ ok: true });
});

// ----------------------------------------------------------------- stalls
adminRouter.get('/stalls', async (req, res) => {
  const { market } = z.object({ market: z.coerce.number().int().positive().optional() }).parse(req.query);
  res.json({
    stalls: await select(
      `SELECT s.*, m.name AS market_name,
              (SELECT COUNT(*) FROM Menu_Item mi WHERE mi.stall_id = s.stall_id) AS menu_item_count
       FROM Stall s JOIN Market m ON m.market_id = s.market_id
       ${market ? 'WHERE s.market_id = ?' : ''}
       ORDER BY m.name, s.stall_name`,
      market ? [market] : [],
    ),
  });
});

adminRouter.post('/stalls', async (req, res) => {
  const b = stallBody.parse(req.body);
  const r = await execute(`INSERT INTO Stall (market_id, stall_name, location_note) VALUES (?, ?, ?)`, [
    b.market_id, b.stall_name, b.location_note,
  ]);
  res.status(201).json({ stall_id: r.insertId });
});

adminRouter.put('/stalls/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const b = stallBody.parse(req.body);
  const r = await execute(`UPDATE Stall SET market_id = ?, stall_name = ?, location_note = ? WHERE stall_id = ?`, [
    b.market_id, b.stall_name, b.location_note, id,
  ]);
  if (!r.affectedRows) throw notFound('Stall');
  res.json({ ok: true });
});

adminRouter.delete('/stalls/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const items = await countOf(`SELECT COUNT(*) AS n FROM Menu_Item WHERE stall_id = ?`, id);
  if (items) blocked(`This stall still has ${items} menu item(s). Delete those listings first.`);
  const r = await execute(`DELETE FROM Stall WHERE stall_id = ?`, [id]);
  if (!r.affectedRows) throw notFound('Stall');
  res.json({ ok: true });
});

// ----------------------------------------------------------------- dishes
adminRouter.get('/dishes', async (_req, res) => {
  const dishes = await select<{ dish_id: number }>(
    `SELECT d.*, (SELECT COUNT(*) FROM Menu_Item mi WHERE mi.dish_id = d.dish_id) AS menu_item_count
     FROM Dish d ORDER BY d.dish_name`,
  );
  const links = await select<{ dish_id: number; ingredient_id: number }>(`SELECT dish_id, ingredient_id FROM Dish_Ingredient`);
  res.json({
    dishes: dishes.map((d) => ({
      ...d,
      ingredient_ids: links.filter((l) => l.dish_id === d.dish_id).map((l) => l.ingredient_id),
    })),
  });
});

/** Replace a dish's ingredient links. Called inside a transaction. */
async function replaceIngredientLinks(conn: PoolConnection, dishId: number, ingredientIds: number[]) {
  await execute(`DELETE FROM Dish_Ingredient WHERE dish_id = ?`, [dishId], conn);
  const unique = [...new Set(ingredientIds)];
  if (unique.length) {
    await execute(`INSERT INTO Dish_Ingredient (dish_id, ingredient_id) VALUES ?`, [unique.map((i) => [dishId, i])], conn);
  }
}

adminRouter.post('/dishes', async (req, res) => {
  const b = dishBody.parse(req.body);
  const dishId = await withTransaction(async (conn) => {
    const r = await execute(`INSERT INTO Dish (dish_name, description, category) VALUES (?, ?, ?)`, [
      b.dish_name, b.description, b.category,
    ], conn);
    await replaceIngredientLinks(conn, r.insertId, b.ingredient_ids);
    return r.insertId;
  });
  res.status(201).json({ dish_id: dishId });
});

adminRouter.put('/dishes/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const b = dishBody.parse(req.body);
  await withTransaction(async (conn) => {
    const r = await execute(`UPDATE Dish SET dish_name = ?, description = ?, category = ? WHERE dish_id = ?`, [
      b.dish_name, b.description, b.category, id,
    ], conn);
    if (!r.affectedRows) throw notFound('Dish');
    await replaceIngredientLinks(conn, id, b.ingredient_ids);
  });
  res.json({ ok: true });
});

adminRouter.delete('/dishes/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const items = await countOf(`SELECT COUNT(*) AS n FROM Menu_Item WHERE dish_id = ?`, id);
  if (items) blocked(`${items} stall listing(s) still sell this dish. Delete those menu items first.`);
  // Dish_Ingredient rows are removed by ON DELETE CASCADE.
  const r = await execute(`DELETE FROM Dish WHERE dish_id = ?`, [id]);
  if (!r.affectedRows) throw notFound('Dish');
  res.json({ ok: true });
});

// ------------------------------------------------------------ ingredients
adminRouter.get('/ingredients', async (_req, res) => {
  res.json({
    ingredients: await select(
      `SELECT i.*, (SELECT COUNT(*) FROM Dish_Ingredient di WHERE di.ingredient_id = i.ingredient_id) AS dish_count
       FROM Ingredient i ORDER BY i.ingredient_name`,
    ),
  });
});

adminRouter.post('/ingredients', async (req, res) => {
  const b = ingredientBody.parse(req.body);
  const r = await execute(`INSERT INTO Ingredient (ingredient_name, allergen_flag) VALUES (?, ?)`, [
    b.ingredient_name, b.allergen_flag,
  ]);
  res.status(201).json({ ingredient_id: r.insertId });
});

adminRouter.put('/ingredients/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const b = ingredientBody.parse(req.body);
  const current = await selectOne<{ ingredient_name: string }>(
    `SELECT ingredient_name FROM Ingredient WHERE ingredient_id = ?`, [id],
  );
  if (!current) throw notFound('Ingredient');
  if (current.ingredient_name === 'peanut' && b.ingredient_name !== 'peanut') {
    throw new HttpError(400, "'peanut' is the canonical name used by the peanut filter and cannot be renamed.", 'protected');
  }
  await execute(`UPDATE Ingredient SET ingredient_name = ?, allergen_flag = ? WHERE ingredient_id = ?`, [
    b.ingredient_name, b.allergen_flag, id,
  ]);
  res.json({ ok: true });
});

adminRouter.delete('/ingredients/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const dishes = await countOf(`SELECT COUNT(*) AS n FROM Dish_Ingredient WHERE ingredient_id = ?`, id);
  if (dishes) blocked(`${dishes} dish(es) still list this ingredient. Remove it from those dishes first.`);
  const r = await execute(`DELETE FROM Ingredient WHERE ingredient_id = ?`, [id]);
  if (!r.affectedRows) throw notFound('Ingredient');
  res.json({ ok: true });
});

// ------------------------------------------------------------- menu items
adminRouter.get('/menu-items', async (req, res) => {
  const { market, stall } = z
    .object({
      market: z.coerce.number().int().positive().optional(),
      stall: z.coerce.number().int().positive().optional(),
    })
    .parse(req.query);
  const where: string[] = [];
  const params: number[] = [];
  if (market) { where.push('s.market_id = ?'); params.push(market); }
  if (stall) { where.push('s.stall_id = ?'); params.push(stall); }
  res.json({
    menuItems: await select(
      `SELECT mi.menu_item_id, mi.price_ntd, s.stall_id, s.stall_name, m.market_id, m.name AS market_name,
              d.dish_id, d.dish_name,
              (SELECT COUNT(*) FROM Review rv WHERE rv.menu_item_id = mi.menu_item_id) AS review_count
       FROM Menu_Item mi
       JOIN Stall s ON s.stall_id = mi.stall_id
       JOIN Market m ON m.market_id = s.market_id
       JOIN Dish d ON d.dish_id = mi.dish_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY m.name, s.stall_name, d.dish_name`,
      params,
    ),
  });
});

adminRouter.post('/menu-items', async (req, res) => {
  const b = menuItemBody.parse(req.body);
  const r = await execute(`INSERT INTO Menu_Item (stall_id, dish_id, price_ntd) VALUES (?, ?, ?)`, [
    b.stall_id, b.dish_id, b.price_ntd,
  ]);
  res.status(201).json({ menu_item_id: r.insertId });
});

// Only the price can change: moving a listing to another stall/dish would
// silently re-attach its reviews to food they were not written about.
adminRouter.put('/menu-items/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const b = menuItemUpdateBody.parse(req.body);
  const r = await execute(`UPDATE Menu_Item SET price_ntd = ? WHERE menu_item_id = ?`, [b.price_ntd, id]);
  if (!r.affectedRows) throw notFound('Menu item');
  res.json({ ok: true });
});

adminRouter.delete('/menu-items/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const reviews = await countOf(`SELECT COUNT(*) AS n FROM Review WHERE menu_item_id = ?`, id);
  if (reviews) blocked(`This listing has ${reviews} review(s). Moderate (delete) those reviews first if the listing must go.`);
  const r = await execute(`DELETE FROM Menu_Item WHERE menu_item_id = ?`, [id]);
  if (!r.affectedRows) throw notFound('Menu item');
  res.json({ ok: true });
});

// ---------------------------------------------------------------- reviews
const ADMIN_REVIEW_PAGE = 20;

adminRouter.get('/reviews', async (req, res) => {
  const f = adminReviewQuery.parse(req.query);
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push('(rv.comment LIKE ? OR u.nickname LIKE ? OR d.dish_name LIKE ? OR s.stall_name LIKE ?)');
    params.push(like, like, like, like);
  }
  if (f.market) { where.push('s.market_id = ?'); params.push(f.market); }
  if (f.rating) { where.push('rv.rating = ?'); params.push(f.rating); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const from = `FROM Review rv
     JOIN Users u ON u.user_id = rv.user_id
     JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
     JOIN Dish d ON d.dish_id = mi.dish_id
     JOIN Stall s ON s.stall_id = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id`;
  const reviews = await select(
    `SELECT rv.review_id, rv.rating, rv.comment, rv.created_at, u.user_id, u.nickname,
            mi.menu_item_id, d.dish_name, s.stall_name, m.name AS market_name
     ${from} ${whereSql}
     ORDER BY rv.created_at DESC, rv.review_id DESC
     LIMIT ? OFFSET ?`,
    [...params, ADMIN_REVIEW_PAGE, (f.page - 1) * ADMIN_REVIEW_PAGE],
  );
  const total = await selectOne<{ n: number }>(`SELECT COUNT(*) AS n ${from} ${whereSql}`, params);
  res.json({ reviews, total: total?.n ?? 0, page: f.page, pageSize: ADMIN_REVIEW_PAGE });
});

adminRouter.delete('/reviews/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const r = await execute(`DELETE FROM Review WHERE review_id = ?`, [id]);
  if (!r.affectedRows) throw notFound('Review');
  res.json({ ok: true });
});

// ------------------------------------------------------------------ users
adminRouter.get('/users', async (req, res) => {
  const { q } = z.object({ q: z.string().trim().max(80).optional() }).parse(req.query);
  const like = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  // password_hash is never selected.
  const users = await select(
    `SELECT u.user_id, u.first_name, u.last_name, u.nickname, u.email, u.phone, u.role, u.is_active, u.created_at,
            (SELECT COUNT(*) FROM Review rv WHERE rv.user_id = u.user_id) AS review_count
     FROM Users u
     ${like ? 'WHERE u.nickname LIKE ? OR u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?' : ''}
     ORDER BY u.user_id`,
    like ? [like, like, like, like] : [],
  );
  res.json({ users });
});

adminRouter.patch('/users/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const b = userUpdateBody.parse(req.body);
  await withTransaction(async (conn) => {
    // Lock the admin rows so two requests cannot both remove "the last" admin.
    const admins = await select<{ user_id: number }>(
      `SELECT user_id FROM Users WHERE role = 'admin' AND is_active = TRUE FOR UPDATE`, [], conn,
    );
    const target = await selectOne<{ role: string; is_active: number }>(
      `SELECT role, is_active FROM Users WHERE user_id = ? FOR UPDATE`, [id], conn,
    );
    if (!target) throw notFound('User');
    const isActiveAdmin = target.role === 'admin' && !!target.is_active;
    const losesAdmin = (b.role !== undefined && b.role !== 'admin') || b.is_active === false;
    if (isActiveAdmin && losesAdmin && admins.length <= 1) {
      throw new HttpError(409, 'This is the last active administrator. Promote another admin first.', 'last_admin');
    }
    const sets: string[] = [];
    const params: unknown[] = [];
    if (b.role !== undefined) { sets.push('role = ?'); params.push(b.role); }
    if (b.is_active !== undefined) { sets.push('is_active = ?'); params.push(b.is_active); }
    await execute(`UPDATE Users SET ${sets.join(', ')} WHERE user_id = ?`, [...params, id], conn);
  });
  res.json({ ok: true });
});
