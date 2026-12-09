import { defineConfig, devices } from '@playwright/test';

/**
 * Critical browser journeys. Needs a seeded development database
 * (`npm run db:reset`). By default it starts `npm run dev`; set
 * E2E_BASE_URL to test an already running server instead.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
// Optional: E2E_CHANNEL=chrome (or msedge) uses an installed browser instead of a downloaded one.
const channel = process.env.E2E_CHANNEL;

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  // The Vite dev server compiles each page on first visit, which can take a few seconds.
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, trace: 'on-first-retry' },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run dev', url: baseURL, reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
});
