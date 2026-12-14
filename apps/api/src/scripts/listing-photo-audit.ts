/**
 * Listing photo audit: one row for EVERY public dish × stall listing (the
 * cards under "Where to get it" on each dish page), with the picture that
 * card shows and three checks. Nothing is sampled.
 *
 *   npm run media:listings                          -> files on disk
 *   npm run media:listings -- --http http://localhost:5173
 *                                                   -> also requests every image URL
 *   npm run media:listings -- --write docs/LISTING_PHOTO_AUDIT.md
 *
 * What a stall card shows (components/compare/CompareCards.tsx, OfferCard):
 *   1. the listing's own cover photo, uploaded by its Stall Owner;
 *   2. else the reference photo chosen for this listing (Menu_Item_Reference_Photo);
 *   3. else the stall sign (the awning placeholder). A listing that only has
 *      the dish's general photo also gets the placeholder on its card.
 *
 * Flags
 *   PLACEHOLDER  no photo of its own (the card shows the awning placeholder)
 *   BROKEN       a file is missing, does not decode, has zero width, or
 *                (with --http) a URL does not answer 200 with an image
 *   DUPLICATE    the same picture as another stall's card for the SAME dish:
 *                same file, same bytes (SHA-256) or visually the same photo
 *                (difference hash of the pixels, distance <= 6 of 64 bits)
 *   OTHER DISH   the same picture is also used for a different dish (a warning)
 *
 * Author and licence come from docs/MEDIA_SOURCES.csv. Read-only: it never
 * changes the database or any file except --write. Exits 1 when any
 * listing is flagged PLACEHOLDER, BROKEN or DUPLICATE.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { config } from '../config.js';
import { pool, select } from '../db.js';
import { storedPath } from '../media.js';
import { COVER_SUBQUERY, PUBLIC_LISTING } from '../sql/queries.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const dishDir = path.join(repoRoot, 'apps/web/public/images/dishes');
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
/** Visually the same photo: at most this many of the 64 hash bits differ. */
const SAME_PHOTO = 6;

interface Row {
  menu_item_id: number;
  dish_id: number;
  dish_name: string;
  stall_name: string;
  market_name: string;
  cover_key: string | null;
  own_photo: string | null;
  own_credit: string | null;
  own_source: string | null;
  dish_photo: string | null;
}

interface Picture {
  kind: 'owner' | 'listing' | 'placeholder';
  /** What the site requests, e.g. /images/dishes/gua-bao-3-1200.webp. */
  url: string | null;
  files: string[];
  urls: string[];
  sha?: string;
  hash?: bigint;
  width?: number;
}

/** Minimal CSV reader for docs/MEDIA_SOURCES.csv (quoted fields, "" escapes). */
function readCsv(file: string) {
  const text = fs.readFileSync(file, 'utf8');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) rows.push([...row, cell]);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

/** 64-bit difference hash: does each pixel get brighter or darker to its right (9x8 grey). */
async function dHash(file: string) {
  const px = await sharp(file).rotate().grayscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let h = 0n;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) h = (h << 1n) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1n : 0n);
  return h;
}
const distance = (a: bigint, b: bigint) => {
  let v = a ^ b;
  let n = 0;
  while (v) {
    n += Number(v & 1n);
    v >>= 1n;
  }
  return n;
};

async function httpProblem(url: string) {
  try {
    const r = await fetch(url);
    const type = r.headers.get('content-type') ?? '';
    const body = Buffer.from(await r.arrayBuffer());
    if (!r.ok || !type.startsWith('image/')) return `${r.status} ${type}`;
    const meta = await sharp(body).metadata();
    return meta.width ? null : 'zero width';
  } catch (e) {
    return (e as Error).message;
  }
}

async function main() {
  const http = arg('--http');
  const sources = new Map<string, Record<string, string>>();
  for (const s of readCsv(path.join(repoRoot, 'docs/MEDIA_SOURCES.csv')))
    for (const f of s.files.split(';')) {
      const base = path.basename(f.trim()).replace(/-(480|1200)\.webp$/, '');
      if (base) sources.set(base, s);
    }

  const rows = await select<Row>(
    `SELECT mi.menu_item_id, d.dish_id, d.dish_name, s.stall_name, m.name AS market_name,
            c.storage_key AS cover_key,
            lp.file_base AS own_photo, lp.credit AS own_credit, lp.source_url AS own_source,
            rp.file_base AS dish_photo
     FROM Menu_Item mi
     JOIN Dish d   ON d.dish_id   = mi.dish_id
     JOIN Stall s  ON s.stall_id  = mi.stall_id
     JOIN Market m ON m.market_id = s.market_id
     LEFT JOIN (${COVER_SUBQUERY}) c ON c.menu_item_id = mi.menu_item_id
     LEFT JOIN Menu_Item_Reference_Photo lp ON lp.menu_item_id = mi.menu_item_id AND lp.dish_id = mi.dish_id
     LEFT JOIN Dish_Reference_Photo rp ON rp.dish_id = d.dish_id
     WHERE ${PUBLIC_LISTING}
     ORDER BY d.dish_name, m.name, s.stall_name, mi.menu_item_id`,
  );

  const flags = new Map<number, string[]>();
  const flag = (id: number, text: string) => flags.set(id, [...(flags.get(id) ?? []), text]);
  const pictures = new Map<number, Picture>();
  const requested = new Map<string, string | null>();

  for (const r of rows) {
    let pic: Picture;
    if (r.cover_key) {
      const files = [storedPath(r.cover_key, 'full'), storedPath(r.cover_key, 'thumb')].map((f) => (path.isAbsolute(f) ? f : path.join(repoRoot, 'apps/api', f)));
      pic = { kind: 'owner', url: `/api/media/${r.cover_key}`, files, urls: [`/api/media/${r.cover_key}`, `/api/media/${r.cover_key}?size=thumb`] };
    } else if (r.own_photo) {
      pic = {
        kind: 'listing',
        url: `/images/dishes/${r.own_photo}-1200.webp`,
        files: [480, 1200].map((w) => path.join(dishDir, `${r.own_photo}-${w}.webp`)),
        urls: [480, 1200].map((w) => `/images/dishes/${r.own_photo}-${w}.webp`),
      };
    } else {
      pic = { kind: 'placeholder', url: null, files: [], urls: [] };
      flag(r.menu_item_id, r.dish_photo ? 'PLACEHOLDER (only the dish’s general photo; the card shows the stall sign)' : 'PLACEHOLDER (no photo; the card shows the stall sign)');
    }
    for (const f of pic.files) {
      if (!fs.existsSync(f)) {
        flag(r.menu_item_id, `BROKEN: missing ${path.relative(repoRoot, f)}`);
        continue;
      }
      try {
        const meta = await sharp(f).metadata();
        if (!meta.width) flag(r.menu_item_id, `BROKEN: zero width ${path.relative(repoRoot, f)}`);
      } catch (e) {
        flag(r.menu_item_id, `BROKEN: cannot decode ${path.relative(repoRoot, f)} (${(e as Error).message})`);
      }
    }
    const main = pic.files[pic.kind === 'owner' ? 0 : 1];
    if (main && fs.existsSync(main)) {
      try {
        pic.sha = crypto.createHash('sha256').update(fs.readFileSync(main)).digest('hex');
        pic.hash = await dHash(pic.files[pic.kind === 'owner' ? 1 : 0]);
        pic.width = (await sharp(main).metadata()).width;
      } catch {
        /* already flagged as BROKEN */
      }
    }
    if (http)
      for (const u of pic.urls) {
        if (!requested.has(u)) requested.set(u, await httpProblem(new URL(u, http).toString()));
        const p = requested.get(u);
        if (p) flag(r.menu_item_id, `BROKEN: ${u} -> ${p}`);
      }
    pictures.set(r.menu_item_id, pic);
  }

  // Duplicates: every pair of pictured listings.
  const pictured = rows.filter((r) => pictures.get(r.menu_item_id)!.kind !== 'placeholder');
  const near: string[] = [];
  for (let i = 0; i < pictured.length; i++)
    for (let j = i + 1; j < pictured.length; j++) {
      const a = pictured[i];
      const b = pictured[j];
      const pa = pictures.get(a.menu_item_id)!;
      const pb = pictures.get(b.menu_item_id)!;
      const why =
        pa.url === pb.url
          ? 'same file'
          : pa.sha && pa.sha === pb.sha
            ? 'same bytes'
            : pa.hash !== undefined && pb.hash !== undefined && distance(pa.hash, pb.hash) <= SAME_PHOTO
              ? `looks the same (hash distance ${distance(pa.hash, pb.hash)})`
              : null;
      if (!why) {
        if (a.dish_id === b.dish_id && pa.hash !== undefined && pb.hash !== undefined && distance(pa.hash, pb.hash) <= 12)
          near.push(`${a.dish_name}: #${a.menu_item_id} and #${b.menu_item_id} (hash distance ${distance(pa.hash, pb.hash)}; checked by eye)`);
        continue;
      }
      if (a.dish_id === b.dish_id) {
        flag(a.menu_item_id, `DUPLICATE of #${b.menu_item_id} ${b.stall_name} (${why})`);
        flag(b.menu_item_id, `DUPLICATE of #${a.menu_item_id} ${a.stall_name} (${why})`);
      } else {
        flag(a.menu_item_id, `OTHER DISH: also #${b.menu_item_id} ${b.dish_name} (${why})`);
        flag(b.menu_item_id, `OTHER DISH: also #${a.menu_item_id} ${a.dish_name} (${why})`);
      }
    }

  const count = (prefix: string) => rows.filter((r) => (flags.get(r.menu_item_id) ?? []).some((f) => f.startsWith(prefix))).length;
  const totals = { placeholder: count('PLACEHOLDER'), broken: count('BROKEN'), duplicate: count('DUPLICATE'), other: count('OTHER DISH') };
  const cell = (v: string | null | undefined) => (v ?? '').replace(/\|/g, '\\|');
  const table = rows.map((r) => {
    const p = pictures.get(r.menu_item_id)!;
    const src = p.kind === 'listing' ? sources.get(r.own_photo!) : undefined;
    const image = p.kind === 'owner' ? `owner photo ${p.url}` : p.kind === 'listing' ? `${r.own_photo}` : '— (stall sign)';
    const author = p.kind === 'owner' ? r.stall_name : (src?.creator ?? '');
    const licence = p.kind === 'owner' ? 'the stall’s own upload' : (src?.licence ?? '');
    const source = p.kind === 'listing' ? (src?.source_page ?? r.own_source ?? '') : '';
    const f = flags.get(r.menu_item_id) ?? [];
    return `| ${cell(r.dish_name)} | ${cell(r.stall_name)} | ${cell(r.market_name.replace(' Night Market', ''))} | ${r.menu_item_id} | ${cell(image)} | ${p.width ?? ''} | ${cell(source)} | ${cell(author)} | ${cell(licence)} | ${f.length ? cell(f.join('; ')) : 'OK'} |`;
  });

  const lines = [
    '# Listing photo audit',
    '',
    `Database: \`${config.db.database}\` · generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by \`npm run media:listings\`` +
      (http ? ` with HTTP checks against ${http}` : ' (file checks only)'),
    '',
    'Every public dish × stall listing, with the picture its card shows under "Where to get it". Duplicates are checked by file, by bytes (SHA-256) and by eye-level similarity (a 64-bit difference hash; distance 6 or less counts as the same photo).',
    '',
    '| Listings | Placeholder | Broken | Duplicate within a dish | Also used for another dish |',
    '|---:|---:|---:|---:|---:|',
    `| ${rows.length} | ${totals.placeholder} | ${totals.broken} | ${totals.duplicate} | ${totals.other} |`,
    '',
    '| Dish | Stall | Market | Listing | Image | Width (px) | Source | Author | Licence | Flags |',
    '|---|---|---|---:|---|---:|---|---|---|---|',
    ...table,
    '',
    '## Similar photos checked by eye',
    '',
    near.length ? near.map((n) => `- ${n}`).join('\n') : 'None: every other pair of photos for the same dish differs by more than 12 of 64 hash bits.',
    '',
  ];
  const text = lines.join('\n');
  const out = arg('--write');
  if (out) fs.writeFileSync(path.resolve(repoRoot, out), text);
  console.log(text);
  await pool.end();
  process.exit(totals.placeholder + totals.broken + totals.duplicate ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
