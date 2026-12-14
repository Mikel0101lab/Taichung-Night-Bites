import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { PoolConnection } from 'mysql2/promise';
import { requireUser } from '../auth.js';
import { config } from '../config.js';
import { execute, select, selectOne, withTransaction } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { COVER_SUBQUERY, LISTING_PHOTO_JOIN, PUBLIC_LISTING, listingPhoto } from '../sql/queries.js';
import { MAX_QUANTITY, budgetBody, cartAddBody, cartQuantityBody, idParam } from '../validate.js';

/**
 * Budget Cart ("snack plan"): one per signed-in user, stored on the server.
 *
 * Money rules (all amounts are whole NT$ integers):
 *   line total = quantity × CURRENT listing price (available lines only)
 *   subtotal   = sum of line totals
 *   remaining  = budget − subtotal
 * Prices are never accepted from the browser. Each line remembers the price
 * the user agreed to; if the stall changes it, the line is flagged until the
 * user acknowledges the new price. Listings that are unpublished, archived,
 * sold out, or whose stall is no longer approved stay in the plan, flagged
 * "unavailable", and do not count towards the subtotal.
 *
 * Adding food can never take the plan over budget: each change locks the
 * user's cart row (SELECT ... FOR UPDATE), recomputes the subtotal inside
 * the transaction, and only then writes. Two simultaneous adds are applied
 * one after the other, so the second sees the first.
 */
export const cartRouter = Router();
cartRouter.use(requireUser);

const cartLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.isTest ? 10_000 : 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many changes in a short time. Wait a moment and try again.' } },
});
cartRouter.use(cartLimiter);

interface CartRow {
  cart_id: number;
  budget_ntd: number;
  version: number;
}

interface LineRow {
  cart_item_id: number;
  menu_item_id: number;
  quantity: number;
  acknowledged_price_ntd: number;
  price_ntd: number;
  item_name: string;
  illustration_key: string | null;
  category: string;
  stall_id: number;
  stall_name: string;
  market_id: number;
  market_name: string;
  cover_key: string | null;
  ref_photo: string | null;
  is_public: number;
  is_available: number;
}

async function loadLines(cartId: number, conn?: PoolConnection) {
  return select<LineRow>(
    `SELECT ci.cart_item_id, ci.menu_item_id, ci.quantity, ci.acknowledged_price_ntd,
            mi.price_ntd, COALESCE(mi.display_name, d.dish_name) AS item_name, d.category, d.illustration_key,
            s.stall_id, s.stall_name, m.market_id, m.name AS market_name,
            c.storage_key AS cover_key, ${listingPhoto('file_base')} AS ref_photo,
            (${PUBLIC_LISTING}) AS is_public, mi.is_available
     FROM Budget_Cart_Item ci
     JOIN Menu_Item mi ON mi.menu_item_id = ci.menu_item_id
     JOIN Dish d   ON d.dish_id   = mi.dish_id
     JOIN Stall s  ON s.stall_id  = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
     WHERE ci.cart_id = ?
     ORDER BY ci.added_at, ci.cart_item_id`,
    [cartId],
    conn,
  );
}

/** Pure arithmetic, shared by reads and by the over-budget check. */
export function summarize(budget: number, lines: LineRow[]) {
  const shaped = lines.map((l) => {
    const available = !!l.is_public && !!l.is_available;
    // A hidden listing's price is not shown: it is no longer on sale.
    const price = available ? l.price_ntd : null;
    return {
      cart_item_id: l.cart_item_id,
      menu_item_id: l.menu_item_id,
      quantity: l.quantity,
      item_name: l.is_public ? l.item_name : 'Listing no longer available',
      category: l.category,
      illustration_key: l.illustration_key,
      stall_id: l.stall_id,
      stall_name: l.stall_name,
      market_id: l.market_id,
      market_name: l.market_name,
      cover_key: l.is_public ? l.cover_key : null,
      ref_photo: l.is_public ? l.ref_photo : null,
      price_ntd: price,
      acknowledged_price_ntd: l.acknowledged_price_ntd,
      available,
      unavailable_reason: available ? null : l.is_public ? 'sold_out' : 'removed',
      price_changed: available && l.price_ntd !== l.acknowledged_price_ntd,
      line_total: available ? l.quantity * l.price_ntd : 0,
    };
  });
  const subtotal = shaped.reduce((sum, l) => sum + l.line_total, 0);
  return {
    lines: shaped,
    subtotal,
    remaining: budget - subtotal,
    item_count: shaped.reduce((sum, l) => sum + (l.available ? l.quantity : 0), 0),
    over_budget: subtotal > budget,
    needs_attention: shaped.some((l) => !l.available || l.price_changed),
  };
}

async function cartState(userId: number, conn?: PoolConnection) {
  const cart = await selectOne<CartRow>(`SELECT cart_id, budget_ntd, version FROM Budget_Cart WHERE user_id = ?`, [userId], conn);
  if (!cart) return { cart: null, lines: [], subtotal: 0, remaining: 0, item_count: 0, over_budget: false, needs_attention: false };
  const s = summarize(cart.budget_ntd, await loadLines(cart.cart_id, conn));
  return { cart: { budget_ntd: cart.budget_ntd, version: cart.version }, ...s };
}

async function lockCart(userId: number, conn: PoolConnection) {
  const cart = await selectOne<CartRow>(`SELECT cart_id, budget_ntd, version FROM Budget_Cart WHERE user_id = ? FOR UPDATE`, [userId], conn);
  if (!cart) throw new HttpError(409, 'Set a budget first, then add food to your plan.', 'no_budget');
  return cart;
}

const bump = (cartId: number, conn: PoolConnection) =>
  execute(`UPDATE Budget_Cart SET version = version + 1, updated_at = UTC_TIMESTAMP() WHERE cart_id = ?`, [cartId], conn);

function overBudget(extra: number, remaining: number): never {
  const over = extra - remaining;
  throw new HttpError(
    409,
    remaining > 0
      ? `That would put your plan NT$${over} over budget. You have NT$${remaining} left.`
      : `Your plan has no budget left. Remove something or raise your budget first.`,
    'over_budget',
    { remaining, over },
  );
}

// -------------------------------------------------------------------- read
cartRouter.get('/', async (req, res) => {
  res.json(await cartState(req.user!.user_id));
});

// ------------------------------------------------------------------ budget
/** Create the plan or change its budget. Lowering it below the subtotal is
 *  allowed; the plan then shows how far over it is and blocks new adds. */
cartRouter.put('/budget', async (req, res) => {
  const { budget_ntd } = budgetBody.parse(req.body);
  await execute(
    `INSERT INTO Budget_Cart (user_id, budget_ntd, version, created_at, updated_at)
     VALUES (?, ?, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE budget_ntd = VALUES(budget_ntd), version = version + 1, updated_at = UTC_TIMESTAMP()`,
    [req.user!.user_id, budget_ntd],
  );
  res.json(await cartState(req.user!.user_id));
});

// ------------------------------------------------------------------- lines
cartRouter.post('/items', async (req, res) => {
  const { menu_item_id, quantity } = cartAddBody.parse(req.body);
  const uid = req.user!.user_id;
  await withTransaction(async (conn) => {
    const cart = await lockCart(uid, conn);
    const item = await selectOne<{ price_ntd: number; is_available: number }>(
      `SELECT mi.price_ntd, mi.is_available FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
       WHERE mi.menu_item_id = ? AND ${PUBLIC_LISTING}`,
      [menu_item_id],
      conn,
    );
    if (!item) throw notFound('Menu item');
    if (!item.is_available) throw new HttpError(409, 'This item is sold out right now.', 'sold_out');

    const state = summarize(cart.budget_ntd, await loadLines(cart.cart_id, conn));
    const existing = state.lines.find((l) => l.menu_item_id === menu_item_id);
    const newQuantity = (existing?.quantity ?? 0) + quantity;
    if (newQuantity > MAX_QUANTITY) {
      throw new HttpError(409, `You can plan at most ${MAX_QUANTITY} of one item.`, 'quantity_limit');
    }
    const extra = quantity * item.price_ntd;
    if (extra > state.remaining) overBudget(extra, state.remaining);

    if (existing) {
      await execute(`UPDATE Budget_Cart_Item SET quantity = ? WHERE cart_item_id = ?`, [newQuantity, existing.cart_item_id], conn);
    } else {
      await execute(
        `INSERT INTO Budget_Cart_Item (cart_id, menu_item_id, quantity, acknowledged_price_ntd, added_at)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP())`,
        [cart.cart_id, menu_item_id, quantity, item.price_ntd],
        conn,
      );
    }
    await bump(cart.cart_id, conn);
  });
  res.status(201).json(await cartState(uid));
});

async function lockLine(cartId: number, cartItemId: number, conn: PoolConnection) {
  const line = await selectOne<{ cart_item_id: number }>(
    `SELECT cart_item_id FROM Budget_Cart_Item WHERE cart_item_id = ? AND cart_id = ? FOR UPDATE`,
    [cartItemId, cartId],
    conn,
  );
  if (!line) throw notFound('Plan item'); // someone else's line looks exactly like a missing one
}

cartRouter.patch('/items/:id', async (req, res) => {
  const cartItemId = idParam.parse(req.params.id);
  const { quantity } = cartQuantityBody.parse(req.body);
  const uid = req.user!.user_id;
  await withTransaction(async (conn) => {
    const cart = await lockCart(uid, conn);
    await lockLine(cart.cart_id, cartItemId, conn);
    const state = summarize(cart.budget_ntd, await loadLines(cart.cart_id, conn));
    const line = state.lines.find((l) => l.cart_item_id === cartItemId)!;
    if (quantity > line.quantity) {
      if (!line.available) throw new HttpError(409, 'This item is no longer available, so you cannot add more.', 'unavailable');
      const extra = (quantity - line.quantity) * line.price_ntd!;
      if (extra > state.remaining) overBudget(extra, state.remaining);
    }
    await execute(`UPDATE Budget_Cart_Item SET quantity = ? WHERE cart_item_id = ?`, [quantity, cartItemId], conn);
    await bump(cart.cart_id, conn);
  });
  res.json(await cartState(uid));
});

/** Accept the stall's current price for a line. */
cartRouter.post('/items/:id/acknowledge', async (req, res) => {
  const cartItemId = idParam.parse(req.params.id);
  const uid = req.user!.user_id;
  await withTransaction(async (conn) => {
    const cart = await lockCart(uid, conn);
    await lockLine(cart.cart_id, cartItemId, conn);
    await execute(
      `UPDATE Budget_Cart_Item ci JOIN Menu_Item mi ON mi.menu_item_id = ci.menu_item_id
       SET ci.acknowledged_price_ntd = mi.price_ntd WHERE ci.cart_item_id = ?`,
      [cartItemId],
      conn,
    );
    await bump(cart.cart_id, conn);
  });
  res.json(await cartState(uid));
});

cartRouter.delete('/items/:id', async (req, res) => {
  const cartItemId = idParam.parse(req.params.id);
  const uid = req.user!.user_id;
  await withTransaction(async (conn) => {
    const cart = await lockCart(uid, conn);
    await lockLine(cart.cart_id, cartItemId, conn);
    await execute(`DELETE FROM Budget_Cart_Item WHERE cart_item_id = ?`, [cartItemId], conn);
    await bump(cart.cart_id, conn);
  });
  res.json(await cartState(uid));
});

/** Remove every unavailable line in one go. */
cartRouter.post('/remove-unavailable', async (req, res) => {
  const uid = req.user!.user_id;
  await withTransaction(async (conn) => {
    const cart = await lockCart(uid, conn);
    await execute(
      `DELETE ci FROM Budget_Cart_Item ci
       JOIN Menu_Item mi ON mi.menu_item_id = ci.menu_item_id
       JOIN Stall s ON s.stall_id = mi.stall_id
       WHERE ci.cart_id = ? AND NOT (${PUBLIC_LISTING} AND mi.is_available = TRUE)`,
      [cart.cart_id],
      conn,
    );
    await bump(cart.cart_id, conn);
  });
  res.json(await cartState(uid));
});

/** Empty the plan (the budget is kept). */
cartRouter.delete('/items', async (req, res) => {
  const uid = req.user!.user_id;
  await withTransaction(async (conn) => {
    const cart = await lockCart(uid, conn);
    await execute(`DELETE FROM Budget_Cart_Item WHERE cart_id = ?`, [cart.cart_id], conn);
    await bump(cart.cart_id, conn);
  });
  res.json(await cartState(uid));
});
