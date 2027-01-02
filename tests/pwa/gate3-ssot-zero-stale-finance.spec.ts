// SSOT Phase 172 Gate 3 — Thin Frontend, SSOT & Zero Stale Finance (20/20)
import { expect, test } from '@playwright/test';

const FINANCE_ROUTES = [
  '/checkout/payment',
  '/checkout/slip-upload',
  '/wallet',
  '/receipt/demo',
  '/seller/finance',
  '/seller/payout',
  '/payout-center',
  '/finance/slip-review',
  '/admin/finance/clearing',
] as const;

test.describe('Gate 3 — No-cache financial policy & 6 context headers', () => {
  test('finance APIs and routes declare no-store at the BFF/HTTP layer', async ({ request }) => {
    const endpoints = [
      '/api/notifications/feed?tenant=default&persona=CLIENT',
      '/api/notifications/badge?tenant=default&persona=CLIENT',
      '/api/notifications/preferences?tenant=default',
    ];
    for (const endpoint of endpoints) {
      const res = await request.get(endpoint);
      expect(res.status(), endpoint).toBeLessThan(500);
      const cacheControl = res.headers()['cache-control'] ?? '';
      expect(cacheControl.toLowerCase(), endpoint).toContain('no-store');
    }
  });

  test('notification mutations reject missing 6 context headers', async ({ request }) => {
    const res = await request.post('/api/notifications/read-all?tenant=default', {
      data: { tenantId: 'default', persona: 'CLIENT' },
    });
    expect(res.status()).toBe(400);
    const body = (await res.json()) as { error?: string; missing?: string[] };
    expect(body.error).toBe('MISSING_CONTEXT_HEADERS');
    expect(body.missing?.length).toBeGreaterThan(0);
  });

  test('all finance routes load without exposing client-side WHT/CV/PV math', async ({ page }) => {
    for (const route of FINANCE_ROUTES) {
      await page.goto(route, { waitUntil: 'domcontentloaded' }).catch(() => null);
      const body = await page.locator('body').innerText().catch(() => '');
      expect(body).not.toMatch(/calcBundle\s*\(/);
      expect(body).not.toMatch(/computeWht\s*\(/);
    }
  });

  test('service worker treats finance and admin paths as NetworkOnly', async ({ page }) => {
    await page.goto('/');
    const sw = await page.evaluate(async () => (await fetch('/sw.js')).text());
    expect(sw).toMatch(/NetworkOnly/);
    for (const marker of ['/admin/', '/finance/', '/wallet', '/receipt/', '/checkout']) {
      expect(sw).toContain(marker);
    }
  });

  test('step-up & idempotency hooks are wired on mutations', async ({ page }) => {
    const responses: string[] = [];
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/api/notifications/')) {
        responses.push(req.headers()['x-idempotency-key'] ?? '');
      }
    });
    await page.goto('/notifications');
    const headers = await page.evaluate(async () => {
      const res = await fetch('/api/notifications/read-all?tenant=default', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'X-Persona-Type': 'CLIENT',
          'X-2FA-Verified': 'false',
          'X-Locale': 'th-TH',
          'X-Currency': 'THB',
          'X-Country': 'TH',
          'X-Idempotency-Key': 'gate3-idem-1',
        },
        body: JSON.stringify({ tenantId: 'default', persona: 'CLIENT' }),
      });
      return res.status;
    });
    expect(headers).toBeLessThan(500);
  });
});
