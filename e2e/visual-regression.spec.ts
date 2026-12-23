// SSOT Phase 166 §10.1 (Task 14) — visual regression baseline.
// Run: pnpm exec playwright test e2e/visual-regression.spec.ts
// First run creates baselines: pnpm exec playwright test e2e/visual-regression.spec.ts --update-snapshots
// - Public pages run in every project (web-desktop, web-mobile, Mobile Safari, liff-mock).
// - Authenticated pages run only when E2E_USER_JWT is provided.
import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = [
  { name: 'home', path: '/' },
  { name: 'storefront', path: '/storefront' },
  { name: 'catalog', path: '/catalog' },
  { name: 'login', path: '/login' },
];

const AUTH_ROUTES = [
  { name: 'pdp', path: '/pdp/demo' },
  { name: 'orders', path: '/orders' },
  { name: 'profile', path: '/profile' },
  { name: 'affiliate', path: '/affiliate' },
  { name: 'wallet', path: '/wallet' },
  { name: 'checkout', path: '/checkout' },
];

async function capture(page: import('@playwright/test').Page, path: string, name: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    fullPage: true,
    animations: 'disabled',
    maxDiffPixelRatio: 0.02,
  });
}

test.describe('visual regression', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`public ${route.name}`, async ({ page }) => {
      await capture(page, route.path, route.name);
    });
  }
  for (const route of AUTH_ROUTES) {
    test(`auth ${route.name}`, async ({ page }) => {
      test.skip(!process.env.E2E_USER_JWT, 'E2E_USER_JWT not set');
      await capture(page, route.path, route.name);
    });
  }
});
