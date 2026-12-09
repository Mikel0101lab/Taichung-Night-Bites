/**
 * Tiny migration runner. Each file in database/migrations is applied once,
 * in file-name order, and recorded in `schema_migrations`.
 *
 * Migrations are additive (they never drop data), so this is safe to run
 * against an existing database, including production.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Connection } from 'mysql2/promise';

export function migrationFiles(repoRoot: string): string[] {
  const dir = path.join(repoRoot, 'database', 'migrations');
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f))
    .sort();
}

/**
 * Apply pending migrations. `conn` must use multipleStatements and already
 * point at the target database. Returns the names that were applied.
 */
export async function applyMigrations(conn: Connection, repoRoot: string, log: (m: string) => void = () => {}) {
  await conn.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version    VARCHAR(100) NOT NULL,
       applied_at DATETIME     NOT NULL,
       PRIMARY KEY (version)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  const [rows] = await conn.query(`SELECT version FROM schema_migrations`);
  const done = new Set((rows as { version: string }[]).map((r) => r.version));
  const applied: string[] = [];
  for (const file of migrationFiles(repoRoot)) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(repoRoot, 'database', 'migrations', file), 'utf8');
    try {
      await conn.query(sql);
    } catch (err) {
      // MySQL cannot roll back DDL, so say exactly where it stopped.
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
    }
    await conn.query(`INSERT INTO schema_migrations (version, applied_at) VALUES (?, UTC_TIMESTAMP())`, [file]);
    applied.push(file);
    log(`Applied migration ${file}.`);
  }
  return applied;
}
