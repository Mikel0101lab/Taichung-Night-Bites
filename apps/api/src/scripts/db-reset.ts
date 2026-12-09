/**
 * Reset a DEVELOPMENT or TEST database: drop it, recreate it, load the
 * schema, then load either the demo seed (dev) or the test fixture.
 *
 *   npm run db:reset         -> DB_NAME       + database/seed.sql
 *   npm run db:test-setup    -> TEST_DB_NAME  + database/test-fixture.sql
 *
 * Safety: refuses to run when NODE_ENV=production, and refuses database
 * names that do not end in _dev / _test unless ALLOW_DB_RESET=true.
 */
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

// apps/api/src/scripts -> repository root
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

const isTestTarget = process.argv.includes('--test');
if (isTestTarget) process.env.NODE_ENV = 'test';

export async function resetDatabase(opts: { test: boolean; quiet?: boolean }) {
  const env = process.env;
  if (env.NODE_ENV === 'production') throw new Error('Refusing to reset a database with NODE_ENV=production.');

  const database = opts.test ? env.TEST_DB_NAME ?? 'taichung_night_bites_test' : env.DB_NAME ?? 'taichung_night_bites_dev';
  const suffixOk = opts.test ? /_test$/.test(database) : /_(dev|test)$/.test(database);
  if (!suffixOk && env.ALLOW_DB_RESET !== 'true') {
    throw new Error(`Refusing to reset "${database}": name must end in ${opts.test ? '_test' : '_dev'} (or set ALLOW_DB_RESET=true).`);
  }
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('Database name may only contain letters, numbers and _.');

  const conn = await mysql.createConnection({
    host: env.DB_HOST ?? '127.0.0.1',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    multipleStatements: true, // only this admin script runs multi-statement SQL files
    charset: 'utf8mb4',
  });
  const log = (m: string) => !opts.quiet && console.log(m);
  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await conn.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${database}\``);
    const read = (f: string) => fs.readFileSync(path.join(repoRoot, 'database', f), 'utf8');
    await conn.query(read('schema.sql'));
    log(`Created schema in ${database}.`);
    await conn.query(read(opts.test ? 'test-fixture.sql' : 'seed.sql'));
    log(opts.test ? 'Loaded test fixture.' : 'Loaded demo seed.');

    const password = opts.test ? 'TestPassword123' : env.DEMO_PASSWORD;
    if (!password || password.length < 8) throw new Error('Set DEMO_PASSWORD (8+ characters) in .env before seeding.');
    const hash = await bcrypt.hash(password, opts.test ? 4 : 12);
    await conn.query(`UPDATE Users SET password_hash = ?`, [hash]);
    log('Demo account passwords set from DEMO_PASSWORD.');
    return database;
  } finally {
    await conn.end();
  }
}

// Run directly from the command line.
if (process.argv[1] && /db-reset\.(ts|js)$/.test(process.argv[1])) {
  resetDatabase({ test: isTestTarget })
    .then((db) => {
      console.log(`Done: ${db} is ready.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(`Reset failed: ${err.message}`);
      process.exit(1);
    });
}
