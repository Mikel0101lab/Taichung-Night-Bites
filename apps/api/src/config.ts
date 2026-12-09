import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Load the repository-root .env (apps/api/src|dist -> ../../..).
const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '../../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

const env = process.env;
const nodeEnv = env.NODE_ENV ?? 'development';
const isTest = nodeEnv === 'test' || env.VITEST === 'true';

function required(name: string, fallback?: string): string {
  const value = env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable ${name}. Copy .env.example to .env.`);
  }
  return value;
}

const sessionSecret = isTest
  ? env.SESSION_SECRET || 'test-only-session-secret-that-is-long-enough-123456'
  : required('SESSION_SECRET');

if (nodeEnv === 'production' && (sessionSecret.length < 32 || sessionSecret.startsWith('change-me'))) {
  throw new Error('SESSION_SECRET must be a long random value in production.');
}

export const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest,
  // Production hosts provide PORT. In development the API always uses API_PORT
  // (default 3001) so it never collides with the Vite dev server.
  port: Number(nodeEnv === 'production' ? env.PORT ?? 3001 : env.API_PORT ?? 3001),
  sessionSecret,
  db: {
    host: env.DB_HOST ?? '127.0.0.1',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    database: isTest
      ? env.TEST_DB_NAME ?? 'taichung_night_bites_test'
      : env.DB_NAME ?? 'taichung_night_bites_dev',
  },
  demoPassword: env.DEMO_PASSWORD ?? '',
  allowDbReset: env.ALLOW_DB_RESET === 'true',
  /** Persistent folder for uploaded menu photos (never served statically). */
  uploadDir: path.resolve(
    repoRoot,
    isTest ? env.TEST_UPLOAD_DIR ?? '.local/test-uploads' : env.UPLOAD_DIR ?? 'uploads',
  ),
  /** Session lifetime: 7 days. */
  sessionMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
};
