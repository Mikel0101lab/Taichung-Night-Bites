import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { USER_COLUMNS, endSession, issueCsrfToken, requireUser, startSession, type SessionUser } from '../auth.js';
import { config } from '../config.js';
import { execute, select, selectOne, withTransaction } from '../db.js';
import { COVER_SUBQUERY, LISTING_PHOTO_JOIN, PUBLIC_LISTING, listingPhoto } from '../sql/queries.js';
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

export const hashInviteCode = (code: string) => crypto.createHash('sha256').update(code.trim()).digest('hex');

/**
 * Register. The stored role is decided HERE, never copied from the request:
 *  - 'user' and 'owner' are open choices (an owner still needs an admin to
 *    approve each stall before anything is public);
 *  - 'admin' requires a valid, unexpired, unused invitation code, redeemed
 *    in the same transaction (row lock), so a code works exactly once.
 */
accountRouter.post('/auth/register', authLimiter, async (req, res) => {
  const body = registerBody.parse(req.body);
  const hash = await bcrypt.hash(body.password, BCRYPT_COST);
  const role = body.account_type;

  const userId = await withTransaction(async (conn) => {
    let invitationId: number | null = null;
    if (role === 'admin') {
      const invite = await selectOne<{ invitation_id: number; email: string | null; expired: number; used_at: string | null }>(
        `SELECT invitation_id, email, (expires_at <= UTC_TIMESTAMP()) AS expired, used_at
         FROM Admin_Invitation WHERE token_hash = ? FOR UPDATE`,
        [hashInviteCode(body.invite_code ?? '')],
        conn,
      );
      const invalid = new HttpError(400, 'That invitation code is not valid, has expired, or was already used.', 'bad_invite', {
        fields: { invite_code: ['Check the code or ask an administrator for a new one.'] },
      });
      if (!invite || invite.used_at || invite.expired) throw invalid;
      if (invite.email && invite.email !== body.email) throw invalid;
      invitationId = invite.invitation_id;
    }
    const result = await execute(
      `INSERT INTO Users (first_name, last_name, nickname, email, phone, password_hash, role, created_at, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), TRUE)`,
      [body.first_name, body.last_name, body.nickname, body.email, body.phone, hash, role],
      conn,
    );
    if (invitationId) {
      await execute(`UPDATE Admin_Invitation SET used_at = UTC_TIMESTAMP(), used_by = ? WHERE invitation_id = ?`, [result.insertId, invitationId], conn);
    }
    return result.insertId;
  });

  const user = await selectOne<SessionUser>(`SELECT ${USER_COLUMNS} FROM Users WHERE user_id = ?`, [userId]);
  await startSession(res, userId);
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
            mi.menu_item_id, mi.price_ntd, COALESCE(mi.display_name, d.dish_name) AS item_name,
            d.dish_id, d.dish_name, d.category, d.illustration_key,
            s.stall_id, s.stall_name, m.market_id, m.name AS market_name,
            (${PUBLIC_LISTING}) AS is_public,
            IF(${PUBLIC_LISTING}, c.storage_key, NULL) AS cover_key, ${listingPhoto('file_base')} AS ref_photo
     FROM Review rv
     JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
     JOIN Dish d       ON d.dish_id       = mi.dish_id
     JOIN Stall s      ON s.stall_id      = mi.stall_id
     JOIN Market m     ON m.market_id     = s.market_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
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
  // Only public listings can be reviewed, and never by the stall's own owner.
  const item = await selectOne<{ owner_user_id: number | null }>(
    `SELECT s.owner_user_id FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE mi.menu_item_id = ? AND ${PUBLIC_LISTING}`,
    [menuItemId],
  );
  if (!item) throw notFound('Menu item');
  if (item.owner_user_id !== null && item.owner_user_id === req.user!.user_id) {
    throw new HttpError(403, 'Owners cannot review listings at their own stall.', 'own_stall');
  }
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
