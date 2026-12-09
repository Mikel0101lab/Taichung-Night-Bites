/**
 * Apply pending database migrations WITHOUT deleting any data.
 *
 *   npm run db:migrate          -> DB_NAME
 *   npm run db:migrate -- --test -> TEST_DB_NAME
 *
 * Use this to upgrade a database that already holds real accounts and
 * reviews. (db:reset, by contrast, recreates a dev/test database.)
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { applyMigrations } from './migrations.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

async function main() {
  const env = process.env;
  const test = process.argv.includes('--test');
  const database = test ? env.TEST_DB_NAME ?? 'taichung_night_bites_test' : env.DB_NAME ?? 'taichung_night_bites_dev';
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('Database name may only contain letters, numbers and _.');
  const conn = await mysql.createConnection({
    host: env.DB_HOST ?? '127.0.0.1',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    database,
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  try {
    const applied = await applyMigrations(conn, repoRoot, console.log);
    console.log(applied.length ? `Done: ${applied.length} migration(s) applied to ${database}.` : `${database} is already up to date.`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error(`Migration failed: ${err.message}`);
  process.exit(1);
});
