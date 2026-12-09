/**
 * Remove uploaded photo files that no database row points to (for example
 * after a crash between saving a file and recording it).
 *
 *   npm run media:cleanup            # report only
 *   npm run media:cleanup -- --apply # delete the orphans
 *
 * Files younger than one hour are always kept, so an upload that is still
 * in progress is never touched.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { pool, select } from '../db.js';

const apply = process.argv.includes('--apply');
const ONE_HOUR = 60 * 60 * 1000;

async function main() {
  let names: string[] = [];
  try {
    names = await fs.readdir(config.uploadDir);
  } catch {
    console.log(`No upload folder at ${config.uploadDir}. Nothing to do.`);
    return;
  }
  const rows = await select<{ storage_key: string }>(`SELECT storage_key FROM Menu_Item_Image`);
  const known = new Set(rows.map((r) => r.storage_key));
  let orphans = 0;
  for (const name of names) {
    const match = /^([a-f0-9]{32})(_t)?\.webp$/.exec(name);
    if (!match || known.has(match[1])) continue;
    const file = path.join(config.uploadDir, name);
    const stat = await fs.stat(file);
    if (Date.now() - stat.mtimeMs < ONE_HOUR) continue;
    orphans++;
    if (apply) await fs.rm(file, { force: true });
    console.log(`${apply ? 'Deleted' : 'Orphan'}: ${name}`);
  }
  console.log(orphans ? `${orphans} orphan file(s)${apply ? ' deleted' : '. Run with --apply to delete them'}.` : 'No orphan files.');
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
