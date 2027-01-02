// SSOT Phase 172 Gate 2 — Responsive Parity: 390px / 1024px / 1440px (20/20)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { addAuthCookie, gotoWithRetry } from './_auth';

test.describe.configure({ timeout: 180000 });

// Responsive parity is measured against the network directly; a dev-mode
// service worker must not swap slow routes for the cached /offline fallback.
test.use({ serviceWorkers: 'block' });

const FRONTEND_ROOT = resolve(process.cwd(), 'apps/frontend');

function readFrontend(relativePath: string): string {
  return readFileSync(resolve(FRONTEND_ROOT, relativePath), 'utf8');
}

const VIEWPORTS = [
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-1024', width: 1024, height: 1366 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

const ROUTES = [
  '/',
  '/storefront',
  '/catalog',
  '/pdp/demo-product',
  '/resolve',
  '/cart',
  '/checkout/payment',
  '/checkout/slip-upload',
  '/wallet',
  '/receipt/demo',
  '/library',
  '/reader/demo',
  '/verify/certificate/DEMO-CERT',
  '/merchant',
  '/merchant/studio',
  '/inventory',
  '/fulfillment',
  '/courses/demo/builder',
  '/seller/finance',
  '/seller/payout',
  '/payout-center',
  '/creator/appeals',
  '/admin',
  '/admin/users',
  '/admin/kyc-queue',
  '/admin/finance/clearing',
  '/finance/slip-review',
  '/dashboard/storage-management',
  '/dashboard/audit-logs',
  '/notifications',
] as const;

async function assertNoHorizontalOverflow(page: Page): Promise<{ scrollWidth: number; innerWidth: number }> {
  // Some routes run a client-side auth/tenant redirect right after hydration;
  // retry measurement if that navigation destroyed the execution context.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => null);
      return await page.evaluate(() => {
        const scrollWidth = document.documentElement.scrollWidth;
        const innerWidth = window.innerWidth;
        return { scrollWidth, innerWidth };
      });
    } catch (error) {
      if (attempt === 3) throw error;
      await page.waitForTimeout(150);
    }
  }
  throw new Error('unreachable');
}

interface TouchOffender {
  tag: string;
  text: string;
  width: number;
  height: number;
}

/** Measures every primary touch control; Quick Triage actions require 48px. */
async function measureTouchTargets(page: Page): Promise<TouchOffender[]> {
  return page.evaluate(() => {
    const controls = document.querySelectorAll(
      'button, [role="tab"], [data-pwa-tab], [data-admin-tab], nav a, header a, footer a, [data-quick-triage] button',
    );
    const offenders: TouchOffender[] = [];
    const seen = new Set<Element>();
    for (const el of controls) {
      if (seen.has(el)) continue;
      seen.add(el);
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') continue;
      if (el.hasAttribute('data-touch-exempt')) continue;
      if (
        el.tagName === 'A' &&
        style.display === 'inline' &&
        !el.closest('nav, header, footer, [role="navigation"], [data-quick-triage]')
      ) {
        continue;
      }
      const isQuickTriage =
        el.closest('[data-admin-quick-triage], [data-quick-triage="true"], [data-quick-triage-panel="true"]') !== null;
      const min = isQuickTriage ? 48 : 44;
      if (rect.width < min - 0.5 || rect.height < min - 0.5) {
        offenders.push({
          tag: el.tagName.toLowerCase(),
          text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40),
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
        });
      }
    }
    return offenders.slice(0, 12);
  });
}

test.beforeEach(async ({ page }) => {
  page.setDefaultNavigationTimeout(120000);
  await addAuthCookie(page.context(), 'SUPER_ADMIN');
});

for (const viewport of VIEWPORTS) {
  test.describe(`Gate 2 — ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('mandatory routes have zero horizontal overflow', async ({ page }) => {
      test.setTimeout(600000);
      for (const route of ROUTES) {
        const response = await gotoWithRetry(page, route).catch(() => null);
        // Auth/RBAC routes may redirect; a 404 still must not overflow, but 5xx fails.
        expect(response?.status() ?? 200, route).toBeLessThan(500);
        const { scrollWidth, innerWidth } = await assertNoHorizontalOverflow(page);
        expect(scrollWidth, `overflow on ${route} @ ${viewport.width}px`).toBeLessThanOrEqual(innerWidth + 1);
      }
    });

    test('touch targets are at least 44px (48px for admin quick triage) and spacing >= 8px', async ({ page }) => {
      test.setTimeout(180000);
      await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
      const offenders = await measureTouchTargets(page);
      expect(offenders, `touch target offenders: ${JSON.stringify(offenders)}`).toEqual([]);

      // Admin quick triage: runtime checks when present, static CSS fallback otherwise.
      await gotoWithRetry(page, '/finance/slip-review?tenant=default', { waitUntil: 'domcontentloaded' }).catch(() => null);
      const triage = page.locator('[data-quick-triage-panel="true"], [data-quick-triage="true"]');
      if (await triage.count()) {
        const spacing = await page.evaluate(() => {
          const actions = document.querySelector('[data-quick-triage="true"] [class*="triageActions"]');
          const buttons = [...document.querySelectorAll('[data-quick-triage="true"] button')];
          const gap = actions ? parseFloat(getComputedStyle(actions).gap || '0') : null;
          const minSize = buttons.length
            ? Math.min(
                ...buttons.map((b) => {
                  const r = b.getBoundingClientRect();
                  return Math.min(r.width, r.height);
                }),
              )
            : null;
          return { gap, minSize };
        });
        if (spacing.gap !== null) expect(spacing.gap).toBeGreaterThanOrEqual(8);
        if (spacing.minSize !== null) expect(spacing.minSize).toBeGreaterThanOrEqual(47.5);
      }
      const adminCss = readFrontend('presentation/admin-hq/admin-hq.module.css');
      const actionsBlock = adminCss.match(/\.triageActions\s*\{[^}]*\}/)?.[0] ?? '';
      const buttonBlock = adminCss.match(/\.triageButton\s*\{[^}]*\}/)?.[0] ?? '';
      expect(actionsBlock).toContain('gap: 8px');
      expect(buttonBlock).toContain('min-height: 48px');
      expect(buttonBlock).toContain('min-width: 48px');
    });

    test('viewport layout parity keeps primary navigation reachable', async ({ page }) => {
      await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
      const navAudit = await page.evaluate(() => {
        const visible = (selector: string) =>
          [...document.querySelectorAll(selector)].some((el) => {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
          });
        return {
          bottomBar: visible('[data-pwa-bottom-tab-bar]'),
          sidebar: visible('aside nav, [class*="sidebar"] nav, [class*="sidebar"]'),
          topbar: visible('header'),
          mobileNav: visible('[class*="mobileNav"], [class*="bottomBar"]'),
          linkCount: document.querySelectorAll('nav a, header a').length,
        };
      });
      expect(navAudit.topbar || navAudit.bottomBar || navAudit.sidebar || navAudit.mobileNav || navAudit.linkCount > 0).toBeTruthy();
      expect(navAudit.linkCount, 'primary navigation must contain links').toBeGreaterThan(0);
      if (viewport.width < 1024) {
        // Mobile shell must expose a bottom tab bar (or LIFF bottom nav).
        expect(navAudit.bottomBar || navAudit.mobileNav).toBeTruthy();
      } else {
        // Tablet/desktop shells show sidebar or topbar navigation.
        expect(navAudit.sidebar || navAudit.topbar || navAudit.bottomBar).toBeTruthy();
      }
    });
  });
}

test.describe('Gate 2 — cross-persona navigation chrome', () => {
  test('top bar is 64px and locale/currency/country badges + ⌘K + Shell Switcher exist', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
    const template = page.locator('[data-persona-template="CLIENT"]');
    await expect(template).toBeVisible();
    const header = template.locator('header').first();
    await expect(header).toBeVisible();
    const box = await header.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(63);
    const headerText = (await header.innerText()) || '';
    expect(headerText).toContain('th-TH');
    expect(headerText).toContain('THB');
    expect(headerText).toContain('TH');
    expect(headerText).toMatch(/Web Portal/);
    expect(headerText).toMatch(/LINE Mini App/);
    const commandSearch = readFrontend('components/main-template/PersonaMainTemplates.tsx');
    expect(commandSearch).toContain('⌘K');
    expect(commandSearch).toContain('ShellSwitcher');
    expect(commandSearch).toContain('TenantSwitcher');
  });

  test('capsule / bottom nav markers exist across all persona templates', async ({ page }) => {
    const clientTemplate = readFrontend('components/main-template/PersonaMainTemplates.tsx');
    for (const persona of ['CLIENT', 'CREATOR', 'ADMIN']) {
      expect(clientTemplate).toContain(`data-persona-template="${persona}"`);
    }
    expect(readFrontend('presentation/client-pwa/BottomNavBar.tsx')).toContain('data-bottom-nav-bar="client"');
    expect(readFrontend('presentation/creator-shell/CreatorBottomNav.tsx')).toContain('data-creator-bottom-nav="true"');
    expect(readFrontend('presentation/admin-hq/AdminBottomNav.tsx')).toContain('data-admin-bottom-nav="true"');
    expect(readFrontend('components/app-shell/BottomTabBar.tsx')).toContain('data-pwa-bottom-tab-bar');
    expect(readFrontend('app/login/login.module.css')).toContain('min-height: 48px');

    for (const persona of ['CLIENT', 'CREATOR', 'ADMIN']) {
      const res = await gotoWithRetry(page, `/notifications?tenant=default&persona=${persona}`, {
        waitUntil: 'domcontentloaded',
      });
      expect(res?.status() ?? 200, persona).toBeLessThan(500);
    }
  });
});
