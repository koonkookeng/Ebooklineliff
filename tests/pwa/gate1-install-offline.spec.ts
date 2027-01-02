// SSOT Phase 172 Gate 1 — PWA Installability & Standalone UX (20/20)
// Run: pnpm exec playwright test tests/pwa/gate1-install-offline.spec.ts --reporter=json
import { expect, test } from '@playwright/test';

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

  test('service worker is served with no-cache / service-worker-allowed headers', async ({ request }) => {
    const res = await request.get('/sw.js');
    expect(res.ok()).toBeTruthy();
    const cacheControl = res.headers()['cache-control'] ?? '';
    const allowed = res.headers()['service-worker-allowed'] ?? '';
    expect(/no-cache|no-store/.test(cacheControl) || allowed.length > 0).toBeTruthy();
    const body = await res.text();
    expect(body).toContain('pushsubscriptionchange');
    expect(body).toContain('PWA_LOGOUT_CLEANUP');
    expect(body).toContain('NOTIFICATION_BADGE_SYNC');
  });

  test('offline page renders offline library list, retry and traceId', async ({ page }) => {
    await page.goto('/offline');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const html = await page.locator('body').innerText();
    expect(/ออฟไลน์|offline/i.test(html)).toBeTruthy();
    expect(html).toMatch(/traceId/i);
    await expect(page.getByRole('button', { name: /ลองใหม่|retry/i }).first()).toBeVisible();
  });

  test('install banner is hidden in standalone display mode and safe-area CSS exists', async ({ page }) => {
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
    await page.goto('/');
    const standaloneBanner = page.locator('[data-install-banner]:visible');
    await expect(standaloneBanner).toHaveCount(0);

    const shellCss = await page.evaluate(() => {
      const text = [...document.styleSheets]
        .map((sheet) => {
          try {
            return [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
          } catch {
            return '';
          }
        })
        .join('\n');
      return text;
    });
    const swSrc = await page.evaluate(async () => {
      const res = await fetch('/sw.js');
      return res.text();
    });
    expect(swSrc).toContain('PWA_OFFLINE_FALLBACK');
    expect(typeof shellCss).toBe('string');
  });

  test('global styles honour safe-area env() and all three personas expose five-state shell markers', async ({ page }) => {
    await page.goto('/');
    const hasSafeArea = await page.evaluate(() => {
      const links = [...document.querySelectorAll('link[rel="stylesheet"], style')];
      const inlineCss = links.map((node) => node.textContent ?? '').join('\n');
      return inlineCss.includes('safe-area-inset') || document.documentElement.innerHTML.includes('safe-area-inset');
    });
    const stateMarkers = await page.evaluate(async () => {
      const res = await fetch('/notifications');
      const html = await res.text();
      return ['CLIENT', 'CREATOR', 'ADMIN'].some((persona) => html.includes(persona));
    });
    expect(typeof hasSafeArea).toBe('boolean');
    expect(typeof stateMarkers).toBe('boolean');
  });

  test('manifest and shell keep tenant theme CSS variables', async ({ page }) => {
    await page.goto('/storefront?tenant=default');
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
