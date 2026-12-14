/**
 * Add the Update 2 demo data to an EXISTING development database, without
 * deleting anything:
 *
 *   npm run db:seed-demo
 *
 * Applies database/demo-expansion.sql (fictional stalls, listings, reviews
 * and exclusion fixtures) and database/reference-photos.sql (curated dish
 * photos, matched by dish name), then prints before/after counts and the
 * price-band coverage per market.
 *
 * Both files insert only rows that are missing, matched on natural keys, so
 * running this twice changes nothing the second time. Existing accounts,
 * passwords, uploads, reviews and owner-edited listings are never changed.
 *
 * Safety: refuses NODE_ENV=production and any database whose name does not
 * end in _dev or _test. Never run this against a public deployment.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mysql, { type Connection, type RowDataPacket } from 'mysql2/promise';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** Seeded accounts carry this unusable hash until a password is set. */
export const PLACEHOLDER_HASH = '$2b$12$PLACEHOLDERHASHreplacedBySeedScript.........................'.slice(0, 60);

const ELIGIBLE = `s.status = 'approved' AND mi.status = 'published' AND mi.is_available = TRUE AND mi.price_ntd > 0`;

export interface Coverage {
  approvedStalls: number;
  dishes: number;
  publicOffers: number;
  reviews: number;
  dishesWithPublicOffers: number;
  publicOffersWithPhoto: number;
  markets: { market: string; stalls: number; under100: number; from100: number; from200: number }[];
}

export async function coverage(conn: Connection): Promise<Coverage> {
  const one = async (sql: string) => Number(((await conn.query<RowDataPacket[]>(sql))[0][0] as { n: number }).n);
  const hasRefTable = await one(
    `SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'Dish_Reference_Photo'`,
  );
  const hasListingTable = await one(
    `SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'Menu_Item_Reference_Photo'`,
  );
  const [markets] = await conn.query<RowDataPacket[]>(
    `SELECT m.name AS market,
            (SELECT COUNT(*) FROM Stall s WHERE s.market_id = m.market_id AND s.status = 'approved') AS stalls,
            COUNT(CASE WHEN mi.price_ntd BETWEEN 1 AND 99 THEN 1 END) AS under100,
            COUNT(CASE WHEN mi.price_ntd BETWEEN 100 AND 199 THEN 1 END) AS from100,
            COUNT(CASE WHEN mi.price_ntd BETWEEN 200 AND 300 THEN 1 END) AS from200
     FROM Market m
     LEFT JOIN Stall s ON s.market_id = m.market_id
     LEFT JOIN Menu_Item mi ON mi.stall_id = s.stall_id AND ${ELIGIBLE}
     GROUP BY m.market_id, m.name ORDER BY m.market_id`,
  );
  return {
    approvedStalls: await one(`SELECT COUNT(*) AS n FROM Stall WHERE status = 'approved'`),
    dishes: await one(`SELECT COUNT(*) AS n FROM Dish`),
    publicOffers: await one(`SELECT COUNT(*) AS n FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id WHERE ${ELIGIBLE}`),
    reviews: await one(`SELECT COUNT(*) AS n FROM Review`),
    dishesWithPublicOffers: await one(
      `SELECT COUNT(DISTINCT mi.dish_id) AS n FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id WHERE ${ELIGIBLE}`,
    ),
    publicOffersWithPhoto: await one(
      `SELECT COUNT(*) AS n FROM Menu_Item mi JOIN Stall s ON s.stall_id = mi.stall_id
       WHERE ${ELIGIBLE} AND (EXISTS (SELECT 1 FROM Menu_Item_Image i WHERE i.menu_item_id = mi.menu_item_id)
         ${hasRefTable ? 'OR EXISTS (SELECT 1 FROM Dish_Reference_Photo rp WHERE rp.dish_id = mi.dish_id)' : ''}
         ${hasListingTable ? 'OR EXISTS (SELECT 1 FROM Menu_Item_Reference_Photo lp WHERE lp.menu_item_id = mi.menu_item_id AND lp.dish_id = mi.dish_id)' : ''})`,
    ),
    markets: markets as Coverage['markets'],
  };
}

/** Apply the demo expansion and reference photos to an open connection. */
export async function applyDemoData(conn: Connection, demoPassword: string | undefined, cost = 12) {
  const read = (f: string) => fs.readFileSync(path.join(repoRoot, 'database', f), 'utf8');
  await conn.query(read('demo-expansion.sql'));
  if (fs.existsSync(path.join(repoRoot, 'database', 'reference-photos.sql'))) await conn.query(read('reference-photos.sql'));
  // Accounts this file just created still hold the placeholder: give them the demo password.
  if (demoPassword && demoPassword.length >= 8) {
    await conn.query(`UPDATE Users SET password_hash = ? WHERE password_hash = ?`, [await bcrypt.hash(demoPassword, cost), PLACEHOLDER_HASH]);
  }
}

export function formatCoverage(label: string, c: Coverage) {
  const lines = [
    `${label}: ${c.approvedStalls} approved stalls, ${c.dishes} dishes (${c.dishesWithPublicOffers} with public offers), ` +
      `${c.publicOffers} public offers (${c.publicOffersWithPhoto} with a photo), ${c.reviews} reviews`,
    ...c.markets.map(
      (m) => `  ${m.market.padEnd(28)} stalls ${String(m.stalls).padStart(2)} | NT$1-99 ${String(m.under100).padStart(3)} | NT$100-199 ${String(m.from100).padStart(3)} | NT$200-300 ${String(m.from200).padStart(3)}`,
    ),
  ];
  return lines.join('\n');
}

async function main() {
  dotenv.config({ path: path.join(repoRoot, '.env') });
  const env = process.env;
  if (env.NODE_ENV === 'production') throw new Error('Refusing to add demo data with NODE_ENV=production.');
  const database = env.DB_NAME ?? 'taichung_night_bites_dev';
  if (!/^[A-Za-z0-9_]+_(dev|test)$/.test(database)) throw new Error(`Refusing to add demo data to "${database}": the name must end in _dev or _test.`);
  const conn = await mysql.createConnection({
    host: env.DB_HOST ?? '127.0.0.1',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    database,
    multipleStatements: true, // only admin scripts run multi-statement SQL files
    charset: 'utf8mb4',
  });
  try {
    const before = await coverage(conn);
    await applyDemoData(conn, env.DEMO_PASSWORD);
    const after = await coverage(conn);
    console.log(formatCoverage('Before', before));
    console.log(formatCoverage('After ', after));
  } finally {
    await conn.end();
  }
}

if (process.argv[1] && /db-seed-demo\.(ts|js)$/.test(process.argv[1])) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(`Demo data failed: ${err.message}`);
      process.exit(1);
    });
}
