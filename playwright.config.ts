// SSOT Phase 020 — Playwright CI config
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  // Phase 149 contract keeps the default e2e suite unchanged; Phase 172 gate
  // specs (tests/pwa/gate*.spec.ts) are selected when explicitly invoked.
  testDir: './e2e',
  ...(process.env.PWA_GATE_ONLY === '1' ||
  process.argv.some((arg) => /tests\/pwa|gate[1-5]/i.test(arg))
    ? { testDir: './tests/pwa' }
    : {}),
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  // Phase 166: screenshot baselines are per project (viewport/engine) and a
  // small anti-aliasing drift is tolerated.
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled' },
  },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    extraHTTPHeaders: {
      // E2E user JWT cookie for auth
      cookie: process.env.E2E_USER_JWT ?? '',
    },
  },
  projects: [
    {
      name: 'web-desktop',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'web-mobile',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },
    {
      // Phase 165/166: LINE in-app shell. The LINE suffix makes the app's
      // runtime detection resolve the LIFF shell without a real LINE client.
      name: 'liff-mock',
      use: {
        ...devices['Pixel 5'],
        userAgent: `${devices['Pixel 5'].userAgent} Line/14.0.0`,
      },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm run dev',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
      },
});