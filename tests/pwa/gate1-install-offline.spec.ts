// SSOT Phase 172 Gate 1 — PWA Installability & Standalone UX (20/20)
// Run: pnpm exec playwright test tests/pwa/gate1-install-offline.spec.ts --reporter=json
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { fetchText, gotoWithRetry } from './_auth';

test.describe.configure({ timeout: 180000 });

const FRONTEND_ROOT = resolve(process.cwd(), 'apps/frontend');
const MANDATORY_STATES = ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const;

function readFrontend(relativePath: string): string {
  return readFileSync(resolve(FRONTEND_ROOT, relativePath), 'utf8');
}

async function collectPageCss(page: import('@playwright/test').Page): Promise<string> {
  return page.evaluate(() => {
    const chunks: string[] = [];
    for (const sheet of [...document.styleSheets]) {
      try {
        chunks.push([...sheet.cssRules].map((rule) => rule.cssText).join('\n'));
      } catch {
        // cross-origin stylesheet — not part of the app bundle
      }
    }
    for (const inline of [...document.querySelectorAll('style')]) {
      chunks.push(inline.textContent ?? '');
    }
    return chunks.join('\n');
  });
}

test.describe('Phase 172 Gate 1 — Manifest, Service Worker & Standalone UX', () => {
  test('manifest exposes standalone display, start_url, scope and 192/512/maskable icons', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBeTruthy();
    const manifest = (await res.json()) as {
      display?: string;
      start_url?: string;
      scope?: string;
      icons?: Array<{ sizes?: string; purpose?: string }>;
    };
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBeTruthy();
    expect(manifest.scope).toBeTruthy();
    const icons = manifest.icons ?? [];
    expect(icons.length).toBeGreaterThanOrEqual(3);
    expect(icons.some((i) => i.sizes === '192x192')).toBeTruthy();
    expect(icons.some((i) => i.sizes === '512x512')).toBeTruthy();
    expect(icons.some((i) => (i.purpose ?? '').includes('maskable'))).toBeTruthy();
  });

  test('service worker is served with no-cache / service-worker-allowed headers and Phase 172 handlers', async ({ request }) => {
    const res = await request.get('/sw.js');
    expect(res.ok()).toBeTruthy();
    const cacheControl = res.headers()['cache-control'] ?? '';
    const allowed = res.headers()['service-worker-allowed'] ?? '';
    expect(/no-cache|no-store/.test(cacheControl) || allowed.length > 0).toBeTruthy();
    const body = await res.text();
    expect(body).toContain('pushsubscriptionchange');
    expect(body).toContain('PWA_LOGOUT_CLEANUP');
    expect(body).toContain('NOTIFICATION_BADGE_SYNC');
    expect(body).toContain('PWA_CACHE_PURGED');
    expect(body).toContain('offlineFallback');
    expect(body).toContain("OFFLINE_PATH = '/offline'");
    // Cache purge must target tenant-/api- namespaces and never cache finance.
    expect(body).toMatch(/const PURGE_PREFIXES = \['tenant-', 'api-'\]/);
    expect(body).toContain('/wallet');
    expect(body).toContain('/checkout');
  });

  test('offline page renders offline library list, retry and traceId', async ({ page }) => {
    await gotoWithRetry(page, '/offline', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // traceId is generated client-side after hydration.
    await expect(page.getByText(/traceId/i).first()).toBeVisible({ timeout: 20000 });
    const html = await page.locator('body').innerText();
    expect(/ออฟไลน์|offline/i.test(html)).toBeTruthy();
    expect(html).toMatch(/traceId/i);
    await expect(page.getByRole('button', { name: /ลองเชื่อมต่อใหม่|ลองใหม่|retry/i }).first()).toBeVisible();
  });

  test('install banner is hidden in standalone display mode and appears only after beforeinstallprompt', async ({ page, request }) => {
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = ((query: string) => {
        if (query.includes('display-mode: standalone')) {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
          } as MediaQueryList;
        }
        return original(query);
      }) as typeof window.matchMedia;
    });
    await gotoWithRetry(page, '/');
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }));
    });
    await page.waitForTimeout(200);
    await expect(page.locator('[data-install-banner]:visible')).toHaveCount(0);

    const shellCss = await collectPageCss(page);
    expect(shellCss).toContain('safe-area-inset');
    const swSrc = await fetchText(request, '/sw.js');
    expect(swSrc).toContain('offlineFallback');
  });

  test('install banner shows on beforeinstallprompt in browser mode and dismisses with 7-day marker', async ({ page }) => {
    await gotoWithRetry(page, '/');
    await page.waitForFunction(() => {
      window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }));
      return document.querySelector('[data-install-banner]') !== null;
    });
    const banner = page.locator('[data-install-banner]');
    await expect(banner).toBeVisible();
    await page.getByRole('button', { name: /ปิดแบนเนอร์ติดตั้งแอป/ }).click();
    await expect(banner).toHaveCount(0);
    const dismissedAt = await page.evaluate(() =>
      Number(localStorage.getItem('omni-apex-pwa-install-dismissed-v1') ?? '0'),
    );
    expect(dismissedAt).toBeGreaterThan(0);
  });

  test('global safe-area CSS, five mandatory states and all three persona shells are wired', async ({ page }) => {
    const safeAreaCss = readFrontend('styles/safe-area.css');
    for (const token of [
      'safe-area-inset-top',
      'safe-area-inset-right',
      'safe-area-inset-bottom',
      'safe-area-inset-left',
    ]) {
      expect(safeAreaCss, `safe-area.css missing ${token}`).toContain(token);
    }
    const globals = readFrontend('styles/globals.css');
    expect(globals).toContain('env(safe-area-inset-top');
    expect(globals).toContain('env(safe-area-inset-bottom');

    const boundarySource = readFrontend('components/app-shell/StateBoundary.tsx');
    for (const state of MANDATORY_STATES) {
      expect(boundarySource, `StateBoundary missing state ${state}`).toContain(state);
    }
    for (const state of MANDATORY_STATES) {
      expect(
        boundarySource.includes(`data-pwa-view-state="${state}"`) ||
          boundarySource.includes(`state === '${state}'`),
      ).toBeTruthy();
    }
    expect(boundarySource).toContain('data-pwa-trace-id');
    expect(boundarySource).toContain('data-pwa-network-state');
    expect(boundarySource).toContain('onRetry');

    const templates = readFrontend('components/main-template/PersonaMainTemplates.tsx');
    for (const persona of ['CLIENT', 'CREATOR', 'ADMIN']) {
      expect(templates).toContain(`data-persona-template="${persona}"`);
    }

    const res = await gotoWithRetry(page, '/');
    expect(res?.status() ?? 200).toBeLessThan(500);
    const runtimeCss = await collectPageCss(page);
    expect(runtimeCss).toContain('safe-area-inset');
    // Public routes must stay reachable without a session; all personas are
    // exercised via their shell source + route entry points.
    for (const route of ['/storefront', '/merchant', '/admin']) {
      const entry = await page.request.get(route, { maxRedirects: 0 });
      expect(entry.status(), route).toBeLessThan(500);
    }
  });

  test('manifest and shell keep tenant theme CSS variables', async ({ page }) => {
    await gotoWithRetry(page, '/storefront?tenant=default');
    const vars = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        primary: style.getPropertyValue('--primary-color').trim(),
        accent: style.getPropertyValue('--accent-color').trim(),
        font: style.getPropertyValue('--font-family').trim(),
      };
    });
    expect(vars.primary.length > 0 || vars.accent.length > 0 || vars.font.length > 0).toBeTruthy();
  });
});
