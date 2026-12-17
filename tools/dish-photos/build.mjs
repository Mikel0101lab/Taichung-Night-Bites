// Build the dish reference photos from the files tools/dish-photos/fetch.py
// downloaded. Run from the repository root:
//
//   node tools/dish-photos/build.mjs <download-dir>
//
// Writes
//   apps/web/public/images/dishes/<file_base>-480.webp and -1200.webp
//     (EXIF-rotated, metadata stripped, never upscaled: a small source keeps
//      its own width in the "-1200" slot). A photo fetch.py did not download
//      because the site already has it keeps its files as they are.
//   database/reference-photos.sql   idempotent mapping: dish name -> photo, and
//                                   (Update 3) stall + dish name -> that
//                                   listing's own photo
//
// Manifest options: `crop_bottom` (a fraction, e.g. 0.07) trims a strip off the
// bottom of a photo, only to remove a camera date stamp; `crop` ({ left, top,
// width, height } as fractions of the photo) keeps only that part of it, to cut
// out a shop name, a printed logo or another food; `crop_reason` says why;
// `flickr` (instead of `commons_title`) is a photo from Flickr, see fetch.py;
// `listing_dish_photo`
// lists stalls whose listing shows the dish's own photo file as its photo (the
// dish page shows the dish's cartoon instead, so that photo is free to be one
// stall's picture; it stays the fallback for the dish's other listings).
//   docs/MEDIA_SOURCES.csv          provenance for every photo
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const dl = process.argv[2];
if (!dl) throw new Error('Usage: node tools/dish-photos/build.mjs <download-dir>');

const manifest = JSON.parse(fs.readFileSync(path.join(here, 'manifest.json'), 'utf8'));
const sources = JSON.parse(fs.readFileSync(path.join(dl, 'sources.json'), 'utf8'));
const outDir = path.join(root, 'apps/web/public/images/dishes');
fs.mkdirSync(outDir, { recursive: true });

// Dish ids after `npm run db:reset` (seed.sql 1-22, demo-expansion.sql 23-31).
// The site itself maps photos by dish NAME, so other databases still match.
const DISH_IDS = [
  'Popcorn Chicken', 'Oyster Omelette', 'Stinky Tofu', 'Gua Bao', 'Bubble Milk Tea', 'Scallion Pancake', 'Pepper Bun',
  'Grilled Squid', 'Peanut Ice Cream Roll', 'Braised Pork Rice', 'Sweet Potato Balls', 'Fried Shrimp Rolls',
  'Fried Chicken Cutlet', 'Sausage in Sticky Rice', 'Grilled Corn', 'Brown Sugar Pearl Milk', 'Taiwanese Pickled Cabbage',
  'Torched Beef Cubes', 'Braised Pork Noodles', 'Winter Melon Tea', 'Papaya Milk', 'Lemon Aiyu Jelly',
  'Beef Noodle Soup', 'Night Market Steak', 'Spicy Hot Pot', 'Mango Shaved Ice', 'Pan-fried Buns', 'Xiaolongbao',
  'Grilled Taiwanese Sausage', 'Fried Squid', 'Passion Fruit Green Tea',
];
const dishId = (name) => DISH_IDS.indexOf(name) + 1;

const sq = (v) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
const sqList = (values) => (values.length ? values.map(sq).join(', ') : "''");

// Download dates of photos already on the site, so a rebuild keeps them.
const csvPath = path.join(root, 'docs/MEDIA_SOURCES.csv');
const previousDates = new Map();
const previousSearches = new Map(); // unsourced dish -> date it was searched
if (fs.existsSync(csvPath)) {
  const parse = (line) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'));
  const [head, ...lines] = fs.readFileSync(csvPath, 'utf8').trim().split('\n');
  const cols = parse(head);
  for (const line of lines) {
    const row = parse(line);
    const files = row[cols.indexOf('files')];
    if (files) previousDates.set(files.split(';')[0].trim(), row[cols.indexOf('acquired_on')]);
    else previousSearches.set(row[cols.indexOf('dish_name')], row[cols.indexOf('acquired_on')]);
  }
}
const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

function creator(s) {
  return s.artist
    .replace(/^The original uploader was (.+?) at (.+?)\.?$/, '$1 ($2)')
    .replace(/^\(WT-en\) (.+?) at English Wikivoyage$/, '$1 (English Wikivoyage)')
    // Leftovers of the Commons author field: a user-talk link and a "Photo taken by" prefix.
    .replace(/\s*\(talk\)$/i, '')
    .replace(/^Photo(?:graph)? taken by /i, '')
    .slice(0, 100);
}
const via = (s) => s.via ?? 'Wikimedia Commons';
function creditLine(s) {
  const lic = /^public domain$/i.test(s.license) ? 'public domain' : s.license;
  return `Photo: ${creator(s)}, ${lic}, via ${via(s)}`;
}
// What was done to the downloaded file, for docs/MEDIA_SOURCES.csv.
function method(s) {
  const from = s.flickr
    ? `downloaded from its Flickr photo page (the ${s.original_width}px file, after checking that the page links ${s.license})`
    : `downloaded through the Wikimedia Commons API (${s.download_width ?? 1280}px rendition)`;
  const edits = [];
  if (s.crop) {
    const pct = (v) => `${Math.round(v * 100)}%`;
    edits.push(`cropped to ${pct(s.crop.width)} x ${pct(s.crop.height)} of the frame from ${pct(s.crop.left)} left, ${pct(s.crop.top)} top, ${s.crop_reason}`);
  }
  if (s.crop_bottom) edits.push(`the bottom ${Math.round(s.crop_bottom * 100)}% trimmed to remove a camera date stamp`);
  return edits.length
    ? `Chosen by hand after viewing every candidate; ${from}, ${edits.join('; ')}, resized to WebP with sharp, not otherwise edited`
    : `Chosen by hand after viewing every candidate; ${from}, resized to WebP with sharp, not cropped or edited`;
}
// Fractions of the photo -> a pixel rectangle that stays inside it.
function cropBox({ left, top, width, height }, w, h) {
  if (![left, top, width, height].every((v) => v >= 0 && v <= 1) || left + width > 1.0001 || top + height > 1.0001 || width < 0.2 || height < 0.2) {
    throw new Error(`bad crop ${JSON.stringify({ left, top, width, height })}`);
  }
  const x = Math.round(left * w);
  const y = Math.round(top * h);
  return { left: x, top: y, width: Math.min(w - x, Math.round(width * w)), height: Math.min(h - y, Math.round(height * h)) };
}

const sql = [
  '-- =====================================================================',
  '-- Taichung Night Bites — curated dish reference photos (Updates 2 and 3).',
  '-- Generated by tools/dish-photos/build.mjs — regenerate, do not hand-edit.',
  '--',
  '-- Maps each canonical dish (by NAME) to a licensed reference photo shipped',
  '-- in apps/web/public/images/dishes/, and (Update 3) one stall\'s listing of',
  '-- a dish (by stall and dish NAME) to its own, different photo, so stalls',
  '-- that sell the same dish do not all show the same picture. Shown only for',
  '-- listings that have no photo of their own, always labelled "Reference',
  '-- photo" with this credit. Never touches Menu_Item_Image (owner uploads).',
  '-- Idempotent: re-running updates the mapping in place and removes photos',
  '-- that are no longer in the manifest. Needs migrations 003 and 008; dishes',
  '-- and stalls that do not exist are simply skipped.',
  '-- Provenance for every row: docs/MEDIA_SOURCES.csv.',
  '-- =====================================================================',
  'SET NAMES utf8mb4;',
  '',
];
const rows = [
  [
    'dish_id_after_db_reset', 'dish_name', 'menu_item_mapping', 'files', 'source_page', 'creator', 'licence', 'licence_url',
    'licence_evidence', 'acquisition_method', 'acquired_on', 'status', 'alt_text', 'notes',
  ].map(csv).join(','),
];

// Remove mappings for photos that left the manifest (a dish without a licensed photo shows its cartoon).
const dishBases = sources.filter((s) => !s.stall_name).map((s) => s.file_base);
// A stall that shows the dish's own photo: the same file and credit, mapped to that one listing.
const shared = (manifest.listing_dish_photo ?? []).map((x) => {
  const dish = sources.find((s) => !s.stall_name && s.dish_name === x.dish_name);
  if (!dish) throw new Error(`listing_dish_photo: ${x.dish_name} has no dish photo`);
  return { ...dish, stall_name: x.stall_name, note: x.note ?? '', shared: true };
});
const listingBases = [...sources.filter((s) => s.stall_name), ...shared].map((s) => s.file_base);
const taken = new Set();
for (const s of [...sources.filter((x) => x.stall_name), ...shared]) {
  const key = `${s.stall_name}|${s.dish_name}`;
  if (taken.has(key)) throw new Error(`two photos for ${key}`);
  taken.add(key);
}
sql.push(
  `DELETE FROM Dish_Reference_Photo WHERE file_base NOT IN (${sqList(dishBases)});`,
  `DELETE FROM Menu_Item_Reference_Photo WHERE file_base NOT IN (${sqList(listingBases)});`,
  '',
);

for (const s of [...sources, ...shared]) {
  const files = { big: path.join(outDir, `${s.file_base}-1200.webp`), small: path.join(outDir, `${s.file_base}-480.webp`) };
  let big;
  let small;
  if (s.source_file && !s.shared) {
    let base = sharp(path.join(dl, s.source_file)).rotate();
    if (s.crop) {
      // Keep only the chosen part (cuts out a shop name, logo or another food); nothing else is edited.
      if (!s.crop_reason) throw new Error(`${s.file_base}: a crop needs a crop_reason`);
      const { width, height } = await sharp(await base.clone().toBuffer()).metadata();
      base = sharp(await base.clone().extract(cropBox(s.crop, width, height)).toBuffer());
    }
    if (s.crop_bottom) {
      // Trim the bottom strip (a camera date stamp); nothing else is edited.
      const { width, height } = await sharp(await base.clone().toBuffer()).metadata();
      base = sharp(await base.clone().extract({ left: 0, top: 0, width, height: Math.round(height * (1 - s.crop_bottom)) }).toBuffer());
    }
    big = await base.clone().resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(files.big);
    small = await base.clone().resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(files.small);
  } else {
    // Already on the site and not downloaded again: keep the files, read their sizes.
    if (!fs.existsSync(files.small)) throw new Error(`${s.file_base}: not downloaded and not on the site (run fetch.py --all)`);
    big = { ...(await sharp(files.big).metadata()), size: fs.statSync(files.big).size };
    small = { ...(await sharp(files.small).metadata()), size: fs.statSync(files.small).size };
  }
  console.log(`${s.file_base.padEnd(34)} ${big.width}x${big.height} ${(big.size / 1024).toFixed(0)}KB | ${small.width}x${small.height} ${(small.size / 1024).toFixed(0)}KB${s.shared ? ` (also ${s.stall_name}'s photo)` : s.source_file ? '' : ' (kept)'}`);
  const credit = creditLine(s);
  if (credit.length > 200) throw new Error(`credit too long for ${s.dish_name}`);
  const acquired = s.acquired ?? previousDates.get(`apps/web/public/images/dishes/${s.file_base}-480.webp`) ?? '';
  if (s.stall_name) {
    // One stall's listing of the dish; the first listing if the stall has two.
    sql.push(
      `INSERT INTO Menu_Item_Reference_Photo (menu_item_id, dish_id, file_base, alt_text, width, height, credit, source_url)`,
      `SELECT mi.menu_item_id, mi.dish_id, ${sq(s.file_base)}, ${sq(s.alt_text)}, ${big.width}, ${big.height}, ${sq(credit)}, ${sq(s.page)}`,
      `FROM Menu_Item mi JOIN Stall st ON st.stall_id = mi.stall_id JOIN Dish d ON d.dish_id = mi.dish_id`,
      `WHERE st.stall_name = ${sq(s.stall_name)} AND d.dish_name = ${sq(s.dish_name)} ORDER BY mi.menu_item_id LIMIT 1`,
      `ON DUPLICATE KEY UPDATE dish_id = VALUES(dish_id), file_base = VALUES(file_base), alt_text = VALUES(alt_text), width = VALUES(width),`,
      `  height = VALUES(height), credit = VALUES(credit), source_url = VALUES(source_url);`,
    );
  } else {
    sql.push(
      `INSERT INTO Dish_Reference_Photo (dish_id, file_base, alt_text, width, height, credit, source_url)`,
      `SELECT dish_id, ${sq(s.file_base)}, ${sq(s.alt_text)}, ${big.width}, ${big.height}, ${sq(credit)}, ${sq(s.page)} FROM Dish WHERE dish_name = ${sq(s.dish_name)}`,
      `ON DUPLICATE KEY UPDATE file_base = VALUES(file_base), alt_text = VALUES(alt_text), width = VALUES(width), height = VALUES(height),`,
      `  credit = VALUES(credit), source_url = VALUES(source_url);`,
    );
  }
  rows.push(
    [
      dishId(s.dish_name), s.dish_name,
      s.shared
        ? `Only ${s.stall_name}'s listing of this dish, while it has no photo of its own: the dish's own photo above, shown as this stall's picture (the dish page shows the dish's cartoon instead; owner photos always win)`
        : s.stall_name
          ? `Only ${s.stall_name}'s listing of this dish, while it has no photo of its own (matched by stall and dish name; owner photos always win)`
          : 'Every listing of this dish without a photo of its own or a listing photo below (matched by dish_id at request time; owner photos always win)',
      `apps/web/public/images/dishes/${s.file_base}-480.webp; ${s.file_base}-1200.webp`,
      s.page, creator(s), s.license, s.license_url,
      s.flickr
        ? `The Flickr photo page for "${s.flickr.title}" links ${s.license_url} and no other licence (checked by fetch.py before downloading)`
        : `LicenseShortName "${s.license}" in the Commons API extmetadata for ${s.commons_title}`,
      method(s),
      acquired, 'reference (not the stall\'s own photo; labelled on the site)', s.alt_text, s.note,
    ].map(csv).join(','),
  );
}
for (const u of manifest.unsourced) {
  rows.push(
    [dishId(u.dish_name), u.dish_name,
      'No photo for the dish as a whole: it shows its cartoon, and stall cards their stall sign, until a stall uploads a photo (or has a listing photo above)',
      '', '', '', '', '', '',
      'Searched Wikimedia Commons (seven languages and its food categories) and Flickr (Creative Commons licences only); no accurate licensed photo of the dish as a whole found',
      previousSearches.get(u.dish_name) ?? new Date().toISOString().slice(0, 10),
      'UNSOURCED (placeholder)', '', u.reason].map(csv).join(','),
  );
}
fs.writeFileSync(path.join(root, 'database/reference-photos.sql'), sql.join('\n') + '\n');
fs.writeFileSync(path.join(root, 'docs/MEDIA_SOURCES.csv'), rows.join('\n') + '\n');
console.log(`\n${dishBases.length} dish photos, ${listingBases.length} stall listing photos (${shared.length} of them a dish's own photo), ${manifest.unsourced.length} unsourced dishes. Wrote database/reference-photos.sql and docs/MEDIA_SOURCES.csv.`);
