// One Vite dev server whose Supabase URL is a fake `.test` host, so no e2e run can
// reach a real project. Smoke tests run signed out against it; the signed-in flows
// answer that host (and /api) from the in-memory mock in e2e/support/backend.ts.
// Process env beats the root .env in Vite, and reuseExistingServer is off so a
// local `pnpm dev` wired to production is never reused by mistake.
import { defineConfig, devices } from '@playwright/test'
import { E2E_PORT, FAKE_ANON_KEY, FAKE_SUPABASE_URL } from './e2e/support/env'

const baseURL = `http://localhost:${E2E_PORT}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    locale: 'en-GB',
    timezoneId: 'Europe/London',
  },
  webServer: {
    command: `pnpm --filter web exec vite --port ${E2E_PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { VITE_SUPABASE_URL: FAKE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY: FAKE_ANON_KEY },
  },
  projects: [
    { name: 'smoke', testMatch: 'smoke.spec.ts', use: { ...devices['Desktop Chrome'] } },
    { name: 'flows-desktop', testMatch: 'flows/*.spec.ts', use: { ...devices['Desktop Chrome'] } },
    {
      // iPhone 13 viewport and touch, on Chromium: CI installs only Chromium.
      name: 'flows-mobile',
      testMatch: 'flows/*.spec.ts',
      use: { ...devices['iPhone 13'], browserName: 'chromium' },
    },
    // Frame-time numbers, not a pass/fail gate: shared CI runners make them noise.
    ...(process.env.PERF
      ? [{ name: 'perf', testMatch: 'perf/*.spec.ts', use: { ...devices['Desktop Chrome'] } }]
      : []),
  ],
})
