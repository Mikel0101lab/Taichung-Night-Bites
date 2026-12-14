/**
 * Media audit: which image does every PUBLIC listing show, and does it load?
 *
 *   npm run media:audit                         -> checks files on disk
 *   npm run media:audit -- --http http://localhost:5173
 *                                               -> also requests every image URL
 *   npm run media:audit -- --write docs/MEDIA_AUDIT.md
 *
 * Resolution order (same as the API's listingPhoto() and components/Photo.tsx):
 *   1. the listing's own cover photo uploaded by its Stall Owner
 *   2. the stall's own reference photo (Menu_Item_Reference_Photo), so stalls
 *      selling the same dish show different photos
 *   3. the curated reference photo of its canonical dish
 *   4. no photo: the dish cartoon (stall cards show the stall sign)
 *
 * Read-only: it never changes the database or any file except --write.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { pool, select } from '../db.js';
import { storedPath } from '../media.js';
import { COVER_SUBQUERY, ELIGIBLE_OFFER, LISTING_PHOTO_JOIN, listingPhoto } from '../sql/queries.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

interface Row {
  menu_item_id: number;
  item_name: string;
  dish_name: string;
  stall_name: string;
  market_name: string;
  cover_key: string | null;
  ref_photo: string | null;
  /** 1 when ref_photo is the stall's own reference photo, not the dish's. */
  own_ref: number;
}

async function ok(url: string) {
  try {
    const r = await fetch(url);
    const type = r.headers.get('content-type') ?? '';
    return r.ok && type.startsWith('image/') ? null : `${r.status} ${type}`;
  } catch (e) {
    return (e as Error).message;
  }
}

async function main() {
  const http = arg('--http');
  const rows = await select<Row>(
    `SELECT mi.menu_item_id, COALESCE(mi.display_name, d.dish_name) AS item_name, d.dish_name, s.stall_name, m.name AS market_name,
            c.storage_key AS cover_key, ${listingPhoto('file_base')} AS ref_photo, (lp.menu_item_id IS NOT NULL) AS own_ref
     FROM Menu_Item mi
     JOIN Stall s ON s.stall_id = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id
     JOIN Dish d ON d.dish_id = mi.dish_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     ${LISTING_PHOTO_JOIN}
     WHERE ${ELIGIBLE_OFFER}
     ORDER BY d.dish_name, mi.menu_item_id`,
  );

  const problems: string[] = [];
  const counts = { owner: 0, stallRef: 0, dishRef: 0, none: 0 };
  const checked = new Set<string>();
  const missingDishes = new Map<string, number>();

  for (const r of rows) {
    const files: string[] = [];
    const urls: string[] = [];
    if (r.cover_key) {
      counts.owner++;
      files.push(storedPath(r.cover_key, 'full'), storedPath(r.cover_key, 'thumb'));
      urls.push(`/api/media/${r.cover_key}`, `/api/media/${r.cover_key}?size=thumb`);
    } else if (r.ref_photo) {
      if (Number(r.own_ref)) counts.stallRef++;
      else counts.dishRef++;
      for (const size of [480, 1200]) {
        files.push(path.join(repoRoot, 'apps/web/public/images/dishes', `${r.ref_photo}-${size}.webp`));
        urls.push(`/images/dishes/${r.ref_photo}-${size}.webp`);
      }
    } else {
      counts.none++;
      missingDishes.set(r.dish_name, (missingDishes.get(r.dish_name) ?? 0) + 1);
    }
    for (const f of files) {
      if (checked.has(f)) continue;
      checked.add(f);
      if (!fs.existsSync(path.isAbsolute(f) ? f : path.join(repoRoot, 'apps/api', f))) problems.push(`Missing file for listing ${r.menu_item_id} (${r.item_name}): ${f}`);
    }
    if (http) {
      for (const u of urls) {
        if (checked.has(u)) continue;
        checked.add(u);
        const err = await ok(new URL(u, http).toString());
        if (err) problems.push(`Broken request for listing ${r.menu_item_id} (${r.item_name}): ${u} -> ${err}`);
      }
    }
  }

  const total = rows.length;
  const withPhoto = counts.owner + counts.stallRef + counts.dishRef;
  const pct = (n: number) => (total ? ((100 * n) / total).toFixed(1) : '0.0');
  const lines = [
    '# Media audit',
    '',
    `Database: \`${config.db.database}\` · generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by \`npm run media:audit\`` +
      (http ? ` with HTTP checks against ${http}` : ' (file checks only)'),
    '',
    '| Public listings | Owner photo | Stall reference photo | Dish reference photo | No photo (cartoon) | Photo coverage |',
    '|---:|---:|---:|---:|---:|---:|',
    `| ${total} | ${counts.owner} | ${counts.stallRef} | ${counts.dishRef} | ${counts.none} | ${withPhoto}/${total} (${pct(withPhoto)}%) |`,
    '',
    `Files and requests checked: ${checked.size}. Problems: ${problems.length}.`,
    '',
    '## Listings without a photo',
    '',
    'They show the dish cartoon; stall cards show the stall sign.',
    '',
    missingDishes.size
      ? '| Dish | Public listings | Why |\n|---|---:|---|\n' +
        [...missingDishes]
          .map(([d, n]) => `| ${d} | ${n} | No accurate licensed reference photo found (docs/MEDIA_SOURCES.csv); the stall has not uploaded one |`)
          .join('\n')
      : 'None.',
    '',
    '## Problems',
    '',
    problems.length ? problems.map((p) => `- ${p}`).join('\n') : 'None: every resolved image exists' + (http ? ' and loads as an image.' : ' on disk.'),
    '',
  ];
  const text = lines.join('\n');
  const out = arg('--write');
  if (out) fs.writeFileSync(path.resolve(repoRoot, out), text);
  console.log(text);
  await pool.end();
  process.exit(problems.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
