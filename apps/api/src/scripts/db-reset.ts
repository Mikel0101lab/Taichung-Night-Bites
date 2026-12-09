/**
 * Reset a DEVELOPMENT or TEST database: drop it, recreate it, then
 *
 *   dev  (npm run db:reset):      schema.sql -> migrations -> seed.sql
 *                                 -> demo-expansion.sql -> reference-photos.sql
 *   test (npm run db:test-setup): schema.sql -> test-fixture.sql (legacy shape)
 *                                 -> migrations -> test-fixture-upgrade.sql
 *
 * The test path deliberately loads legacy-shaped data BEFORE migrating, so
 * every test run also proves the migrations keep existing records.
 *
 * Safety: refuses to run when NODE_ENV=production, and refuses database
 * names that do not end in _dev / _test unless ALLOW_DB_RESET=true.
 * Never point this at a database that holds real accounts: use
 * `npm run db:migrate` to upgrade those instead.
 */
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { applyDemoData } from './db-seed-demo.js';
import { applyMigrations } from './migrations.js';

// apps/api/src/scripts -> repository root
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

const isTestTarget = process.argv.includes('--test');
if (isTestTarget) process.env.NODE_ENV = 'test';

/** The three role accounts that local testers sign in with. */
export const ROLE_ACCOUNTS = [
  { role: 'user', email: 'user@taichungnightbites.test', envVar: 'DEMO_USER_PASSWORD', start: 'Browse, review, and build an empty budget cart' },
  { role: 'owner', email: 'owner@taichungnightbites.test', envVar: 'DEMO_OWNER_PASSWORD', start: 'One approved stall plus one pending application' },
  { role: 'admin', email: 'admin@taichungnightbites.test', envVar: 'DEMO_ADMIN_PASSWORD', start: 'Can review and decide the pending application' },
] as const;

export async function resetDatabase(opts: { test: boolean; quiet?: boolean }) {
  const env = process.env;
  if (env.NODE_ENV === 'production') throw new Error('Refusing to reset a database with NODE_ENV=production.');

  const database = opts.test ? env.TEST_DB_NAME ?? 'taichung_night_bites_test' : env.DB_NAME ?? 'taichung_night_bites_dev';
  const suffixOk = opts.test ? /_test$/.test(database) : /_(dev|test)$/.test(database);
  if (!suffixOk && env.ALLOW_DB_RESET !== 'true') {
    throw new Error(`Refusing to reset "${database}": name must end in ${opts.test ? '_test' : '_dev'} (or set ALLOW_DB_RESET=true).`);
  }
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('Database name may only contain letters, numbers and _.');

  const demoPassword = opts.test ? 'TestPassword123' : env.DEMO_PASSWORD;
  if (!demoPassword || demoPassword.length < 8) throw new Error('Set DEMO_PASSWORD (8+ characters) in .env before seeding.');

  const conn = await mysql.createConnection({
    host: env.DB_HOST ?? '127.0.0.1',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    multipleStatements: true, // only these admin scripts run multi-statement SQL files
    charset: 'utf8mb4',
  });
  const log = (m: string) => !opts.quiet && console.log(m);
  const read = (f: string) => fs.readFileSync(path.join(repoRoot, 'database', f), 'utf8');
  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await conn.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${database}\``);
    await conn.query(read('schema.sql'));
    log(`Created base schema in ${database}.`);

    if (opts.test) {
      await conn.query(read('test-fixture.sql'));
      await applyMigrations(conn, repoRoot, log);
      await conn.query(read('test-fixture-upgrade.sql'));
      log('Loaded test fixture.');
    } else {
      await applyMigrations(conn, repoRoot, log);
      await conn.query(read('seed.sql'));
      await applyDemoData(conn, undefined);
      log('Loaded demo seed, demo expansion and reference photos.');
    }

    const cost = opts.test ? 4 : 12;
    await conn.query(`UPDATE Users SET password_hash = ?`, [await bcrypt.hash(demoPassword, cost)]);

    if (!opts.test) {
      const rows: string[] = [];
      for (const acct of ROLE_ACCOUNTS) {
        const pw = env[acct.envVar] && env[acct.envVar]!.length >= 8 ? env[acct.envVar]! : demoPassword;
        await conn.query(`UPDATE Users SET password_hash = ? WHERE email = ?`, [await bcrypt.hash(pw, cost), acct.email]);
        rows.push(`| ${acct.role} | ${acct.email} | ${pw} | ${acct.start} |`);
      }
      writeLocalCredentials(rows, demoPassword);
      log('Passwords set. Role accounts are listed in .local/TEST-ACCOUNTS.md (ignored by Git).');
    }
    return database;
  } finally {
    await conn.end();
  }
}

/** Plain-text LOCAL credentials, in a folder that .gitignore excludes. */
function writeLocalCredentials(rows: string[], demoPassword: string) {
  const dir = path.join(repoRoot, '.local');
  fs.mkdirSync(dir, { recursive: true });
  const text = [
    '# Local test accounts (development database only)',
    '',
    'Created by `npm run db:reset`. This folder is ignored by Git. Never reuse these passwords anywhere else.',
    '',
    '| Role | Email | Password | Starting state |',
    '|---|---|---|---|',
    ...rows,
    '',
    `Other seeded demo accounts (for example mei@nightbites.test and admin@nightbites.test) use DEMO_PASSWORD: ${demoPassword}`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'TEST-ACCOUNTS.md'), text, 'utf8');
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
