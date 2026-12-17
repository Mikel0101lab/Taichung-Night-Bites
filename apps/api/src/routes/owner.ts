import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import type { PoolConnection } from 'mysql2/promise';
import { requireOwner } from '../auth.js';
import { execute, select, selectOne, withTransaction } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { MAX_IMAGES_PER_ITEM, MAX_UPLOAD_BYTES, processAndStore, removeStored } from '../media.js';
import { COVER_SUBQUERY, LISTING_PHOTO_JOIN, MENU_ITEM_RATINGS_SUBQUERY, listingPhoto } from '../sql/queries.js';
import {
  approvedStallUpdateBody,
  idParam,
  imageOrderBody,
  imageUpdateBody,
  ownerMenuItemCreateBody,
  ownerMenuItemUpdateBody,
  stallApplicationBody,
} from '../validate.js';

/**
 * Store-owner API (/api/owner/*).
 *
 * Every route checks BOTH the role (requireOwner) and the resource: a stall
 * or listing that belongs to someone else answers 404, exactly like one that
 * does not exist, so guessed ids reveal nothing. Owner ids are always taken
 * from the session, never from the request body.
 *
 * Stall lifecycle: draft -> pending -> approved | rejected; rejected -> pending
 * (resubmit); pending -> draft (withdraw to revise); approved <-> suspended is
 * an admin decision. Every change is written to Stall_Status_History.
 */
export const ownerRouter = Router();
ownerRouter.use(requireOwner);

type StallStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'suspended';
interface OwnStall {
  stall_id: number;
  market_id: number;
  status: StallStatus;
  stall_name: string;
}

const APPLICATION_FIELDS = [
  'market_id', 'stall_name', 'location_note', 'description',
  'public_phone', 'public_email', 'applicant_name', 'applicant_phone',
] as const;

async function loadOwnStall(stallId: number, userId: number, conn?: PoolConnection, lock = false) {
  const stall = await selectOne<OwnStall & Record<string, unknown>>(
    `SELECT * FROM Stall WHERE stall_id = ? AND owner_user_id = ? ${lock ? 'FOR UPDATE' : ''}`,
    [stallId, userId],
    conn,
  );
  if (!stall) throw notFound('Stall');
  return stall;
}

interface OwnItem {
  menu_item_id: number;
  stall_id: number;
  status: 'draft' | 'published' | 'archived';
  stall_status: StallStatus;
}

async function loadOwnItem(itemId: number, userId: number, conn?: PoolConnection, lock = false) {
  const item = await selectOne<OwnItem>(
    `SELECT mi.menu_item_id, mi.stall_id, mi.status, s.status AS stall_status
     FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE mi.menu_item_id = ? AND s.owner_user_id = ? ${lock ? 'FOR UPDATE' : ''}`,
    [itemId, userId],
    conn,
  );
  if (!item) throw notFound('Menu item');
  return item;
}

function requireApprovedStall(status: StallStatus) {
  if (status === 'suspended') throw new HttpError(409, 'This stall is suspended. Menu changes are paused until an administrator restores it.', 'suspended');
  if (status !== 'approved') throw new HttpError(409, 'Menu items can be managed after an administrator approves this stall.', 'not_approved');
}

export async function recordHistory(
  conn: PoolConnection,
  stallId: number,
  actorId: number,
  from: string | null,
  to: string,
  reason: string | null = null,
  snapshot: unknown = null,
) {
  await execute(
    `INSERT INTO Stall_Status_History (stall_id, actor_user_id, from_status, to_status, reason, snapshot, created_at)
     VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
    [stallId, actorId, from, to, reason, snapshot ? JSON.stringify(snapshot) : null],
    conn,
  );
}

// --------------------------------------------------------------- overview
ownerRouter.get('/overview', async (req, res) => {
  const uid = req.user!.user_id;
  const stalls = await select<{ status: StallStatus; n: number }>(
    `SELECT status, COUNT(*) AS n FROM Stall WHERE owner_user_id = ? GROUP BY status`,
    [uid],
  );
  const listings = await selectOne<Record<string, number>>(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(mi.status = 'published'), 0) AS published,
            COALESCE(SUM(mi.status = 'draft'), 0) AS drafts,
            COALESCE(SUM(mi.status = 'published' AND mi.is_available = FALSE), 0) AS sold_out
     FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE s.owner_user_id = ? AND mi.status <> 'archived'`,
    [uid],
  );
  const reviews = await selectOne<{ review_count: number; avg_rating: number | null }>(
    `SELECT COUNT(rv.review_id) AS review_count, AVG(rv.rating * 1e0) AS avg_rating
     FROM Review rv JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE s.owner_user_id = ?`,
    [uid],
  );
  const recentReviews = await select(
    `SELECT rv.review_id, rv.rating, rv.comment, rv.created_at, u.nickname,
            COALESCE(mi.display_name, d.dish_name) AS item_name, s.stall_name, mi.menu_item_id
     FROM Review rv
     JOIN Users u ON u.user_id = rv.user_id
     JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
     JOIN Dish d ON d.dish_id = mi.dish_id
     JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE s.owner_user_id = ?
     ORDER BY rv.created_at DESC LIMIT 5`,
    [uid],
  );
  const byStatus = Object.fromEntries(stalls.map((s) => [s.status, s.n]));
  res.json({ stallsByStatus: byStatus, listings, reviews, recentReviews });
});

// ----------------------------------------------------------------- stalls
ownerRouter.get('/stalls', async (req, res) => {
  const stalls = await select(
    `SELECT s.stall_id, s.stall_name, s.status, s.location_note, s.decision_reason, s.decided_at, s.submitted_at,
            m.market_id, m.name AS market_name,
            (SELECT COUNT(*) FROM Menu_Item mi WHERE mi.stall_id = s.stall_id AND mi.status <> 'archived') AS listing_count
     FROM Stall s JOIN Market m ON m.market_id = s.market_id
     WHERE s.owner_user_id = ?
     ORDER BY FIELD(s.status, 'approved', 'pending', 'rejected', 'draft', 'suspended'), s.stall_name`,
    [req.user!.user_id],
  );
  res.json({ stalls });
});

ownerRouter.get('/stalls/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const stall = await loadOwnStall(id, req.user!.user_id);
  const market = await selectOne<{ name: string }>(`SELECT name FROM Market WHERE market_id = ?`, [stall.market_id]);
  const history = await select(
    `SELECT h.history_id, h.from_status, h.to_status, h.reason, h.created_at, u.nickname AS actor, u.role AS actor_role
     FROM Stall_Status_History h JOIN Users u ON u.user_id = h.actor_user_id
     WHERE h.stall_id = ? ORDER BY h.created_at DESC, h.history_id DESC`,
    [id],
  );
  const { owner_user_id: _o, decided_by: _d, ...safe } = stall as Record<string, unknown>;
  res.json({ stall: { ...safe, market_name: market?.name }, history });
});

ownerRouter.post('/stalls', async (req, res) => {
  const b = stallApplicationBody.parse(req.body);
  const market = await selectOne(`SELECT market_id FROM Market WHERE market_id = ?`, [b.market_id]);
  if (!market) throw new HttpError(400, 'Choose one of the three markets.', 'missing_reference', { fields: { market_id: ['Choose a market.'] } });
  const id = await withTransaction(async (conn) => {
    const r = await execute(
      `INSERT INTO Stall (${APPLICATION_FIELDS.join(', ')}, owner_user_id, status)
       VALUES (${APPLICATION_FIELDS.map(() => '?').join(', ')}, ?, 'draft')`,
      [...APPLICATION_FIELDS.map((f) => b[f]), req.user!.user_id],
      conn,
    );
    await recordHistory(conn, r.insertId, req.user!.user_id, null, 'draft');
    return r.insertId;
  });
  res.status(201).json({ stall_id: id, status: 'draft' });
});

ownerRouter.put('/stalls/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  await withTransaction(async (conn) => {
    const stall = await loadOwnStall(id, req.user!.user_id, conn, true);
    if (stall.status === 'pending') throw new HttpError(409, 'This application is under review. Withdraw it to make changes.', 'pending');
    if (stall.status === 'suspended') throw new HttpError(409, 'This stall is suspended. Contact the platform team to restore it.', 'suspended');
    if (stall.status === 'approved') {
      // Market and name changes after approval are admin-controlled.
      const b = approvedStallUpdateBody.parse(req.body);
      await execute(
        `UPDATE Stall SET location_note = ?, description = ?, public_phone = ?, public_email = ? WHERE stall_id = ?`,
        [b.location_note, b.description, b.public_phone, b.public_email, id],
        conn,
      );
      return;
    }
    const b = stallApplicationBody.parse(req.body);
    await execute(
      `UPDATE Stall SET ${APPLICATION_FIELDS.map((f) => `${f} = ?`).join(', ')} WHERE stall_id = ?`,
      [...APPLICATION_FIELDS.map((f) => b[f]), id],
      conn,
    );
  });
  res.json({ ok: true });
});

ownerRouter.post('/stalls/:id/submit', async (req, res) => {
  const id = idParam.parse(req.params.id);
  await withTransaction(async (conn) => {
    const stall = await loadOwnStall(id, req.user!.user_id, conn, true);
    if (stall.status !== 'draft' && stall.status !== 'rejected') {
      throw new HttpError(409, `A ${stall.status} application cannot be submitted.`, 'bad_state');
    }
    // Validate the stored application as a whole before it goes to review.
    const check = stallApplicationBody.safeParse(stall);
    if (!check.success) throw new HttpError(400, 'Complete every required field before submitting.', 'incomplete');
    const snapshot = Object.fromEntries(APPLICATION_FIELDS.map((f) => [f, stall[f]]));
    await execute(
      `UPDATE Stall SET status = 'pending', submitted_at = UTC_TIMESTAMP(), decision_reason = NULL WHERE stall_id = ?`,
      [id],
      conn,
    );
    await recordHistory(conn, id, req.user!.user_id, stall.status, 'pending', null, snapshot);
  });
  res.json({ ok: true, status: 'pending' });
});

ownerRouter.post('/stalls/:id/withdraw', async (req, res) => {
  const id = idParam.parse(req.params.id);
  await withTransaction(async (conn) => {
    const stall = await loadOwnStall(id, req.user!.user_id, conn, true);
    if (stall.status !== 'pending') throw new HttpError(409, 'Only an application under review can be withdrawn.', 'bad_state');
    await execute(`UPDATE Stall SET status = 'draft' WHERE stall_id = ?`, [id], conn);
    await recordHistory(conn, id, req.user!.user_id, 'pending', 'draft', 'Withdrawn by the owner to revise.');
  });
  res.json({ ok: true, status: 'draft' });
});

ownerRouter.delete('/stalls/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  await withTransaction(async (conn) => {
    const stall = await loadOwnStall(id, req.user!.user_id, conn, true);
    if (stall.status !== 'draft' && stall.status !== 'rejected') {
      throw new HttpError(409, 'Only draft or rejected applications can be deleted.', 'bad_state');
    }
    const items = await selectOne<{ n: number }>(`SELECT COUNT(*) AS n FROM Menu_Item WHERE stall_id = ?`, [id], conn);
    if (items?.n) throw new HttpError(409, 'This stall still has menu items.', 'in_use');
    await execute(`DELETE FROM Stall WHERE stall_id = ?`, [id], conn);
  });
  res.json({ ok: true });
});

// ------------------------------------------------------------ dish catalog
/** The shared catalog, with how many public stalls already sell each dish. */
ownerRouter.get('/dishes', async (_req, res) => {
  res.json({
    dishes: await select(
      `SELECT d.dish_id, d.dish_name, d.category, d.illustration_key, d.aliases,
              (SELECT COUNT(DISTINCT mi.stall_id)
                 FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
                WHERE mi.dish_id = d.dish_id AND s.status = 'approved' AND mi.status = 'published') AS stall_count
       FROM Dish d ORDER BY d.dish_name`,
    ),
  });
});

/** Lower-case letters and digits only: "Bubble-Milk  Tea" -> "bubblemilktea". */
export const normalizeDishName = (name: string) => name.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');

// ------------------------------------------------------------- menu items
const OWNER_ITEM_COLUMNS = `
  mi.menu_item_id, mi.stall_id, mi.price_ntd, mi.status, mi.is_available, mi.display_name, mi.description,
  mi.illustration_key, mi.updated_at,
  COALESCE(mi.display_name, d.dish_name) AS item_name,
  d.dish_id, d.dish_name, d.category, d.description AS dish_description, d.illustration_key AS dish_illustration_key,
  r.avg_rating, COALESCE(r.review_count, 0) AS review_count,
  c.storage_key AS cover_key, ${listingPhoto('file_base')} AS ref_photo,
  (SELECT COUNT(*) FROM Menu_Item_Image img WHERE img.menu_item_id = mi.menu_item_id) AS image_count`;

ownerRouter.get('/stalls/:id/menu-items', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const stall = await loadOwnStall(id, req.user!.user_id);
  const items = await select(
    `SELECT ${OWNER_ITEM_COLUMNS}
     FROM Menu_Item mi
     JOIN Dish d ON d.dish_id = mi.dish_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
     WHERE mi.stall_id = ?
     ORDER BY FIELD(mi.status, 'published', 'draft', 'archived'), item_name`,
    [id],
  );
  res.json({ stall: { stall_id: stall.stall_id, stall_name: stall.stall_name, status: stall.status }, items, maxImages: MAX_IMAGES_PER_ITEM });
});

ownerRouter.get('/menu-items/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  await loadOwnItem(id, req.user!.user_id);
  const item = await selectOne(
    `SELECT ${OWNER_ITEM_COLUMNS}, s.stall_name, s.status AS stall_status
     FROM Menu_Item mi
     JOIN Dish d ON d.dish_id = mi.dish_id
     JOIN Stall s ON s.stall_id = mi.stall_id
     LEFT JOIN (${MENU_ITEM_RATINGS_SUBQUERY}) r ON r.menu_item_id = mi.menu_item_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
     WHERE mi.menu_item_id = ?`,
    [id],
  );
  const images = await select(
    `SELECT image_id, storage_key, alt_text, width, height, byte_size, sort_order, created_at
     FROM Menu_Item_Image WHERE menu_item_id = ? ORDER BY sort_order, image_id`,
    [id],
  );
  res.json({ item, images, maxImages: MAX_IMAGES_PER_ITEM });
});

ownerRouter.post('/stalls/:id/menu-items', async (req, res) => {
  const stallId = idParam.parse(req.params.id);
  const b = ownerMenuItemCreateBody.parse(req.body);
  const id = await withTransaction(async (conn) => {
    const stall = await loadOwnStall(stallId, req.user!.user_id, conn, true);
    requireApprovedStall(stall.status);
    let dishId = b.dish_id ?? null;
    if (b.new_dish) {
      // Refuse a near-duplicate of an existing dish ("Gua-Bao" vs "Gua Bao"),
      // so the same food is never split across two catalog entries.
      const wanted = normalizeDishName(b.new_dish.dish_name);
      const all = await select<{ dish_id: number; dish_name: string }>(`SELECT dish_id, dish_name FROM Dish`, [], conn);
      const twin = all.find((d) => normalizeDishName(d.dish_name) === wanted);
      if (twin)
        throw new HttpError(409, `“${twin.dish_name}” is already in the catalog. Pick it from the list instead of adding it again.`, 'duplicate_dish', {
          dish_id: twin.dish_id,
        });
      // A new catalog entry. Afterwards only admins can edit shared dish data.
      const r = await execute(
        `INSERT INTO Dish (dish_name, description, category) VALUES (?, ?, ?)`,
        [b.new_dish.dish_name, b.new_dish.description, b.new_dish.category],
        conn,
      );
      dishId = r.insertId;
    }
    const r = await execute(
      `INSERT INTO Menu_Item (stall_id, dish_id, price_ntd, display_name, description, status, is_available, illustration_key, updated_at)
       VALUES (?, ?, ?, ?, ?, 'draft', ?, ?, UTC_TIMESTAMP())`,
      [stallId, dishId, b.price_ntd, b.display_name, b.description, b.is_available, b.illustration_key],
      conn,
    );
    return r.insertId;
  });
  res.status(201).json({ menu_item_id: id, status: 'draft' });
});

ownerRouter.put('/menu-items/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const b = ownerMenuItemUpdateBody.parse(req.body);
  await withTransaction(async (conn) => {
    const item = await loadOwnItem(id, req.user!.user_id, conn, true);
    requireApprovedStall(item.stall_status);
    if (item.status === 'archived') throw new HttpError(409, 'Restore this listing before editing it.', 'archived');
    // The shared dish (and therefore existing reviews) never changes here.
    await execute(
      `UPDATE Menu_Item SET display_name = ?, description = ?, price_ntd = ?, is_available = ?, illustration_key = ?, updated_at = UTC_TIMESTAMP()
       WHERE menu_item_id = ?`,
      [b.display_name, b.description, b.price_ntd, b.is_available, b.illustration_key, id],
      conn,
    );
  });
  res.json({ ok: true });
});

const TRANSITIONS: Record<string, { from: string[]; to: 'draft' | 'published' | 'archived'; message: string }> = {
  publish: { from: ['draft'], to: 'published', message: 'Only a draft can be published.' },
  unpublish: { from: ['published'], to: 'draft', message: 'Only a published listing can be moved back to draft.' },
  archive: { from: ['draft', 'published'], to: 'archived', message: 'This listing is already archived.' },
  restore: { from: ['archived'], to: 'draft', message: 'Only an archived listing can be restored.' },
};

ownerRouter.post('/menu-items/:id/:action', async (req, res, next) => {
  const t = Object.hasOwn(TRANSITIONS, String(req.params.action)) ? TRANSITIONS[String(req.params.action)] : undefined;
  if (!t) return next(); // not a status action (e.g. /images): try the routes below
  const id = idParam.parse(req.params.id);
  await withTransaction(async (conn) => {
    const item = await loadOwnItem(id, req.user!.user_id, conn, true);
    requireApprovedStall(item.stall_status);
    if (!t.from.includes(item.status)) throw new HttpError(409, t.message, 'bad_state');
    await execute(`UPDATE Menu_Item SET status = ?, updated_at = UTC_TIMESTAMP() WHERE menu_item_id = ?`, [t.to, id], conn);
  });
  res.json({ ok: true, status: t.to });
});

// ----------------------------------------------------------------- photos
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 4, parts: 6 },
});

/** Check ownership BEFORE buffering an upload. */
const ownItemFirst: RequestHandler = async (req, _res, next) => {
  try {
    const item = await loadOwnItem(idParam.parse(req.params.id), req.user!.user_id);
    requireApprovedStall(item.stall_status);
    if (item.status === 'archived') throw new HttpError(409, 'Restore this listing before adding photos.', 'archived');
    next();
  } catch (err) {
    next(err);
  }
};

ownerRouter.post('/menu-items/:id/images', ownItemFirst, upload.single('photo'), async (req, res) => {
  const id = idParam.parse(req.params.id);
  if (!req.file) throw new HttpError(400, 'Choose a photo to upload.', 'no_file');
  const alt = typeof req.body?.alt_text === 'string' ? req.body.alt_text.trim().slice(0, 200) || null : null;
  const stored = await processAndStore(req.file.buffer);
  try {
    const image = await withTransaction(async (conn) => {
      await loadOwnItem(id, req.user!.user_id, conn, true); // lock the listing: concurrent uploads count correctly
      const count = await selectOne<{ n: number; next_order: number }>(
        `SELECT COUNT(*) AS n, COALESCE(MAX(sort_order) + 1, 0) AS next_order FROM Menu_Item_Image WHERE menu_item_id = ?`,
        [id],
        conn,
      );
      if ((count?.n ?? 0) >= MAX_IMAGES_PER_ITEM) {
        throw new HttpError(409, `A listing can have up to ${MAX_IMAGES_PER_ITEM} photos. Remove one first.`, 'too_many');
      }
      const r = await execute(
        `INSERT INTO Menu_Item_Image (menu_item_id, storage_key, sort_order, alt_text, mime_type, width, height, byte_size, uploaded_by, created_at)
         VALUES (?, ?, ?, ?, 'image/webp', ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [id, stored.key, count?.next_order ?? 0, alt, stored.width, stored.height, stored.byteSize, req.user!.user_id],
        conn,
      );
      return { image_id: r.insertId, storage_key: stored.key, width: stored.width, height: stored.height, alt_text: alt };
    });
    res.status(201).json({ image });
  } catch (err) {
    await removeStored(stored.key); // never leave an orphan file behind
    throw err;
  }
});

/** Replace a photo's file. The old file is removed only after the new one is saved. */
const ownImageFirst: RequestHandler = async (req, _res, next) => {
  try {
    const img = await selectOne<{ menu_item_id: number }>(
      `SELECT img.menu_item_id FROM Menu_Item_Image img JOIN Menu_Item mi ON mi.menu_item_id = img.menu_item_id
       JOIN Stall s ON s.stall_id = mi.stall_id WHERE img.image_id = ? AND s.owner_user_id = ?`,
      [idParam.parse(req.params.imageId), req.user!.user_id],
    );
    if (!img) throw notFound('Photo');
    const item = await loadOwnItem(img.menu_item_id, req.user!.user_id);
    requireApprovedStall(item.stall_status);
    next();
  } catch (err) {
    next(err);
  }
};

async function loadOwnImage(imageId: number, userId: number, conn?: PoolConnection) {
  const img = await selectOne<{ image_id: number; menu_item_id: number; storage_key: string }>(
    `SELECT img.image_id, img.menu_item_id, img.storage_key
     FROM Menu_Item_Image img
     JOIN Menu_Item mi ON mi.menu_item_id = img.menu_item_id
     JOIN Stall s ON s.stall_id = mi.stall_id
     WHERE img.image_id = ? AND s.owner_user_id = ? ${conn ? 'FOR UPDATE' : ''}`,
    [imageId, userId],
    conn,
  );
  if (!img) throw notFound('Photo');
  return img;
}

ownerRouter.post('/images/:imageId/replace', ownImageFirst, upload.single('photo'), async (req, res) => {
  const imageId = idParam.parse(req.params.imageId);
  if (!req.file) throw new HttpError(400, 'Choose a photo to upload.', 'no_file');
  const stored = await processAndStore(req.file.buffer);
  let oldKey: string | null = null;
  try {
    await withTransaction(async (conn) => {
      const img = await loadOwnImage(imageId, req.user!.user_id, conn);
      oldKey = img.storage_key;
      await execute(
        `UPDATE Menu_Item_Image SET storage_key = ?, width = ?, height = ?, byte_size = ?, uploaded_by = ?, created_at = UTC_TIMESTAMP()
         WHERE image_id = ?`,
        [stored.key, stored.width, stored.height, stored.byteSize, req.user!.user_id, imageId],
        conn,
      );
    });
  } catch (err) {
    await removeStored(stored.key); // the existing photo is untouched
    throw err;
  }
  if (oldKey) await removeStored(oldKey);
  res.json({ image: { image_id: imageId, storage_key: stored.key, width: stored.width, height: stored.height } });
});

ownerRouter.patch('/images/:imageId', async (req, res) => {
  const imageId = idParam.parse(req.params.imageId);
  const b = imageUpdateBody.parse(req.body);
  await loadOwnImage(imageId, req.user!.user_id);
  await execute(`UPDATE Menu_Item_Image SET alt_text = ? WHERE image_id = ?`, [b.alt_text, imageId]);
  res.json({ ok: true });
});

ownerRouter.delete('/images/:imageId', async (req, res) => {
  const imageId = idParam.parse(req.params.imageId);
  let key = '';
  await withTransaction(async (conn) => {
    const img = await loadOwnImage(imageId, req.user!.user_id, conn);
    const item = await loadOwnItem(img.menu_item_id, req.user!.user_id, conn, true);
    requireApprovedStall(item.stall_status);
    key = img.storage_key;
    await execute(`DELETE FROM Menu_Item_Image WHERE image_id = ?`, [imageId], conn);
  });
  await removeStored(key);
  res.json({ ok: true });
});

/** Set the photo order. The first photo is the cover. */
ownerRouter.put('/menu-items/:id/images/order', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { image_ids } = imageOrderBody.parse(req.body);
  await withTransaction(async (conn) => {
    const item = await loadOwnItem(id, req.user!.user_id, conn, true);
    requireApprovedStall(item.stall_status);
    const current = await select<{ image_id: number }>(`SELECT image_id FROM Menu_Item_Image WHERE menu_item_id = ?`, [id], conn);
    const ids = new Set(current.map((c) => c.image_id));
    if (image_ids.length !== ids.size || new Set(image_ids).size !== image_ids.length || !image_ids.every((i) => ids.has(i))) {
      throw new HttpError(400, 'The photo list changed. Refresh and try again.', 'stale_order');
    }
    for (const [index, imageId] of image_ids.entries()) {
      await execute(`UPDATE Menu_Item_Image SET sort_order = ? WHERE image_id = ? AND menu_item_id = ?`, [index, imageId, id], conn);
    }
  });
  res.json({ ok: true });
});
