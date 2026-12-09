import fs from 'node:fs';
import { Router } from 'express';
import { selectOne } from '../db.js';
import { isStorageKey, storedPath } from '../media.js';

/**
 * Photo delivery with permission checks. Uploads are NEVER served as a
 * static folder: a photo of a draft, archived, pending, rejected, or
 * suspended listing is only visible to that stall's owner and admins.
 * Anyone else gets the same 404 as for a photo that does not exist.
 */
export const mediaRouter = Router();

mediaRouter.get('/media/:key', async (req, res) => {
  const key = String(req.params.key);
  const size = req.query.size === 'thumb' ? 'thumb' : 'full';
  const notFound = () => res.status(404).json({ error: { code: 'not_found', message: 'Photo not found.' } });
  if (!isStorageKey(key)) return notFound();

  const row = await selectOne<{ item_status: string; stall_status: string; owner_user_id: number | null }>(
    `SELECT mi.status AS item_status, s.status AS stall_status, s.owner_user_id
     FROM Menu_Item_Image img
     JOIN Menu_Item mi ON mi.menu_item_id = img.menu_item_id
     JOIN Stall s      ON s.stall_id      = mi.stall_id
     WHERE img.storage_key = ?`,
    [key],
  );
  if (!row) return notFound();

  const isPublic = row.item_status === 'published' && row.stall_status === 'approved';
  const user = req.user;
  const isPrivileged = !!user && (user.role === 'admin' || (user.role === 'owner' && row.owner_user_id === user.user_id));
  if (!isPublic && !isPrivileged) return notFound();

  const file = storedPath(key, size);
  if (!fs.existsSync(file)) return notFound();
  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Public photos may be cached briefly; once unpublished they stop being served.
  res.setHeader('Cache-Control', isPublic ? 'public, max-age=300' : 'private, no-store');
  fs.createReadStream(file).pipe(res);
});
