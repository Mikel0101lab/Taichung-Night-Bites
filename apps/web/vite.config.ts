/// <reference types="vitest/config" />
import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The footer contact details (VITE_CONTACT_EMAIL / VITE_CONTACT_PHONE) are
 * documented in the repository's root .env. Copy only those keys into
 * process.env, where Vite picks up VITE_-prefixed values. Loading the whole
 * root .env (envDir) would also pull in NODE_ENV=development and turn
 * production builds into development builds. Real environment variables win.
 */
function loadRootContactEnv() {
  const file = new URL('../../.env', import.meta.url);
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(VITE_CONTACT_[A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadRootContactEnv();

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // The API runs on :3001 in development; the browser only talks to :5173.
    proxy: { '/api': `http://localhost:${process.env.API_PORT ?? 3001}` },
  },
  build: { sourcemap: false, chunkSizeWarningLimit: 600 },
  test: { include: ['src/**/*.test.ts'] },
});
