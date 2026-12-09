import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { USER_COLUMNS, endSession, issueCsrfToken, requireUser, startSession, type SessionUser } from '../auth.js';
import { config } from '../config.js';
import { execute, select, selectOne } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { idParam, loginBody, registerBody, reviewBody } from '../validate.js';

export const accountRouter = Router();

export const BCRYPT_COST = 12;
// Used when the email is unknown, so a wrong email and a wrong password take similar time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isTest ? 1000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many attempts. Please wait a few minutes and try again.' } },
});

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.isTest ? 1000 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'You are doing that too often. Please slow down.' } },
});

const publicUser = (u: SessionUser) => ({
  user_id: u.user_id,
  first_name: u.first_name,
  last_name: u.last_name,
  nickname: u.nickname,
  email: u.email,
  phone: u.phone,
  role: u.role,
  created_at: u.created_at,
});

// ---------------------------------------------------------------- session
accountRouter.get('/auth/csrf', (req, res) => {
  res.json({ csrfToken: issueCsrfToken(req, res) });
});

accountRouter.get('/auth/me', (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

accountRouter.post('/auth/register', authLimiter, async (req, res) => {
  const body = registerBody.parse(req.body);
  const hash = await bcrypt.hash(body.password, BCRYPT_COST);
  // role is never taken from the request: new accounts are always 'user'.
  const result = await execute(
    `INSERT INTO Users (first_name, last_name, nickname, email, phone, password_hash, role, created_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 'user', UTC_TIMESTAMP(), TRUE)`,
    [body.first_name, body.last_name, body.nickname, body.email, body.phone, hash],
  );
  const user = await selectOne<SessionUser>(`SELECT ${USER_COLUMNS} FROM Users WHERE user_id = ?`, [result.insertId]);
  await startSession(res, result.insertId);
  res.status(201).json({ user: publicUser(user!) });
});

accountRouter.post('/auth/login', authLimiter, async (req, res) => {
  const { email, password } = loginBody.parse(req.body);
  const row = await selectOne<SessionUser & { password_hash: string }>(
    `SELECT ${USER_COLUMNS}, password_hash FROM Users WHERE email = ?`,
    [email],
  );
  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) throw new HttpError(401, 'That email and password do not match.', 'bad_credentials');
  if (!row.is_active) throw new HttpError(403, 'This account has been deactivated. Contact an administrator.', 'inactive');
  await startSession(res, row.user_id);
  res.json({ user: publicUser(row) });
});

accountRouter.post('/auth/logout', (_req, res) => {
  endSession(res);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- reviews
accountRouter.get('/me/reviews', requireUser, async (req, res) => {
  const reviews = await select(
    `SELECT rv.review_id, rv.rating, rv.comment, rv.created_at,
            mi.menu_item_id, mi.price_ntd, d.dish_id, d.dish_name,
            s.stall_id, s.stall_name, m.market_id, m.name AS market_name
     FROM Review rv
     JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
     JOIN Dish d       ON d.dish_id       = mi.dish_id
     JOIN Stall s      ON s.stall_id      = mi.stall_id
     JOIN Market m     ON m.market_id     = s.market_id
     WHERE rv.user_id = ?
     ORDER BY rv.created_at DESC`,
    [req.user!.user_id],
  );
  res.json({ reviews });
});

/** Create a review. The author is ALWAYS the signed-in user, never a client-sent id. */
accountRouter.post('/menu-items/:id/reviews', writeLimiter, requireUser, async (req, res) => {
  const menuItemId = idParam.parse(req.params.id);
  const { rating, comment } = reviewBody.parse(req.body);
  const exists = await selectOne(`SELECT menu_item_id FROM Menu_Item WHERE menu_item_id = ?`, [menuItemId]);
  if (!exists) throw notFound('Menu item');
  try {
    const result = await execute(
      `INSERT INTO Review (menu_item_id, user_id, rating, comment, created_at)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP())`,
      [menuItemId, req.user!.user_id, rating, comment],
    );
    const review = await selectOne(`SELECT review_id, rating, comment, created_at FROM Review WHERE review_id = ?`, [
      result.insertId,
    ]);
    res.status(201).json({ review });
  } catch (err: any) {
    // The UNIQUE (user_id, menu_item_id) constraint also wins concurrent races.
    if (err?.errno === 1062) {
      const existing = await selectOne(
        `SELECT review_id, rating, comment, created_at FROM Review WHERE menu_item_id = ? AND user_id = ?`,
        [menuItemId, req.user!.user_id],
      );
      throw new HttpError(409, 'You have already reviewed this menu item. You can edit your review instead.', 'duplicate', {
        review: existing,
      });
    }
    throw err;
  }
});

async function loadOwnedReview(reviewId: number, userId: number) {
  const review = await selectOne<{ review_id: number; user_id: number }>(
    `SELECT review_id, user_id FROM Review WHERE review_id = ?`,
    [reviewId],
  );
  if (!review) throw notFound('Review');
  if (review.user_id !== userId) throw new HttpError(403, 'You can only change your own reviews.', 'forbidden');
  return review;
}

accountRouter.put('/reviews/:id', writeLimiter, requireUser, async (req, res) => {
  const reviewId = idParam.parse(req.params.id);
  const { rating, comment } = reviewBody.parse(req.body);
  await loadOwnedReview(reviewId, req.user!.user_id);
  await execute(`UPDATE Review SET rating = ?, comment = ? WHERE review_id = ? AND user_id = ?`, [
    rating,
    comment,
    reviewId,
    req.user!.user_id,
  ]);
  const review = await selectOne(`SELECT review_id, rating, comment, created_at FROM Review WHERE review_id = ?`, [reviewId]);
  res.json({ review });
});

accountRouter.delete('/reviews/:id', writeLimiter, requireUser, async (req, res) => {
  const reviewId = idParam.parse(req.params.id);
  await loadOwnedReview(reviewId, req.user!.user_id);
  await execute(`DELETE FROM Review WHERE review_id = ? AND user_id = ?`, [reviewId, req.user!.user_id]);
  res.json({ ok: true });
});
