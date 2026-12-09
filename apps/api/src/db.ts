import mysql from 'mysql2/promise';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { config } from './config.js';

/**
 * One shared connection pool. Every query uses `?` placeholders, so
 * user input is always sent as data and never pasted into SQL text.
 */
export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  charset: 'utf8mb4',
  timezone: 'Z', // timestamps are stored and read as UTC
  dateStrings: true, // DATETIME/TIME come back as plain strings
  decimalNumbers: true, // DECIMAL / AVG() results come back as numbers
  connectionLimit: 10,
  waitForConnections: true,
});

type Params = unknown[];

/** Run a SELECT and get typed rows back. */
export async function select<T>(sql: string, params: Params = [], conn?: PoolConnection): Promise<T[]> {
  const [rows] = await (conn ?? pool).query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

/** Run a SELECT that should return at most one row. */
export async function selectOne<T>(sql: string, params: Params = [], conn?: PoolConnection): Promise<T | null> {
  const rows = await select<T>(sql, params, conn);
  return rows[0] ?? null;
}

/** Run an INSERT / UPDATE / DELETE. */
export async function execute(sql: string, params: Params = [], conn?: PoolConnection): Promise<ResultSetHeader> {
  const [result] = await (conn ?? pool).query<ResultSetHeader>(sql, params);
  return result;
}

/** Run several writes as one all-or-nothing transaction. */
export async function withTransaction<T>(work: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
