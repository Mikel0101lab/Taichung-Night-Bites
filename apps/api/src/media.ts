/**
 * Menu-photo processing and storage.
 *
 * Upload rules (see docs/DATABASE.md, "Uploaded photos"):
 *  - JPEG, PNG or WebP only, checked by the file's magic bytes AND by
 *    decoding it (the browser's file name / MIME type are not trusted).
 *  - At most 5 MB per file, 8 photos per menu item, 40 megapixels decoded.
 *  - Every image is re-encoded to WebP (full size <= 1600 px, thumbnail
 *    480 px). Re-encoding drops EXIF/GPS metadata and any hidden payload.
 *  - Files get random names and are written to UPLOAD_DIR, which is never
 *    served as a static folder: GET /api/media/:key checks permissions.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp, { type Metadata } from 'sharp';
import { config } from './config.js';
import { HttpError } from './errors.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES_PER_ITEM = 8;
const MAX_INPUT_PIXELS = 40_000_000;
const MIN_SIDE = 200;
const FULL_SIZE = 1600;
const THUMB_SIZE = 480;

sharp.concurrency(2); // keep processing bounded on small servers
sharp.cache(false);

type Format = 'jpeg' | 'png' | 'webp';

/** Identify the real format from the first bytes of the file. */
export function sniffFormat(buf: Buffer): Format | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export interface ProcessedImage {
  key: string;
  width: number;
  height: number;
  byteSize: number;
}

const filePath = (key: string, size: 'full' | 'thumb') =>
  path.join(config.uploadDir, `${key}${size === 'thumb' ? '_t' : ''}.webp`);

export const isStorageKey = (key: string) => /^[a-f0-9]{32}$/.test(key);

/** Validate, re-encode, and store one upload. Throws HttpError(400) on bad input. */
export async function processAndStore(input: Buffer): Promise<ProcessedImage> {
  if (input.length > MAX_UPLOAD_BYTES) throw new HttpError(413, 'Photos must be 5 MB or smaller.', 'too_large');
  const sniffed = sniffFormat(input);
  if (!sniffed) throw new HttpError(400, 'Upload a JPEG, PNG, or WebP photo.', 'bad_image');

  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' }).metadata();
  } catch {
    throw new HttpError(400, 'That file could not be read as a photo. Try exporting it again as JPEG or PNG.', 'bad_image');
  }
  if (meta.format !== sniffed) throw new HttpError(400, 'The file contents do not match a JPEG, PNG, or WebP photo.', 'bad_image');
  if ((meta.pages ?? 1) > 1) throw new HttpError(400, 'Animated images are not supported. Upload a still photo.', 'bad_image');
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w < MIN_SIDE || h < MIN_SIDE) throw new HttpError(400, `Photos must be at least ${MIN_SIDE} × ${MIN_SIDE} pixels.`, 'bad_image');

  const key = crypto.randomBytes(16).toString('hex');
  await fs.mkdir(config.uploadDir, { recursive: true });
  try {
    const base = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' }).rotate(); // apply EXIF orientation, then metadata is dropped
    const full = await base()
      .resize({ width: FULL_SIZE, height: FULL_SIZE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const thumb = await base()
      .resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
    await fs.writeFile(filePath(key, 'full'), full.data, { flag: 'wx' });
    await fs.writeFile(filePath(key, 'thumb'), thumb, { flag: 'wx' });
    return { key, width: full.info.width, height: full.info.height, byteSize: full.data.length };
  } catch (err) {
    await removeStored(key);
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'That photo could not be processed. Try a different file.', 'bad_image');
  }
}

/** Delete both sizes of a stored image. Missing files are ignored. */
export async function removeStored(key: string) {
  if (!isStorageKey(key)) return;
  await Promise.all([fs.rm(filePath(key, 'full'), { force: true }), fs.rm(filePath(key, 'thumb'), { force: true })]);
}

export function storedPath(key: string, size: 'full' | 'thumb') {
  return filePath(key, size);
}
