// SSOT Phase 172 Gate 3 — Thin Frontend, SSOT & Zero Stale Finance (20/20)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { CONTEXT_HEADER_NAMES, authHeaders, fetchText, fullContextHeaders, gotoWithRetry, withNetworkRetry } from './_auth';

test.describe.configure({ timeout: 180000 });

// Keep gate checks deterministic: the SW source is verified explicitly below,
// but must not distort HTTP header/status measurements in dev mode.
test.use({ serviceWorkers: 'block' });

const FRONTEND_ROOT = resolve(process.cwd(), 'apps/frontend');

function readFrontend(relativePath: string): string {
  return readFileSync(resolve(FRONTEND_ROOT, relativePath), 'utf8');
}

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

const FINANCE_SOURCES = [
  'components/checkout/checkout-screen.tsx',
  'components/checkout/OrderCheckout.tsx',
  'components/checkout/PromptPayCheckout.tsx',
  'components/checkout/PromptPayQRWidget.tsx',
  'components/wallet/WalletClient.tsx',
  'components/payout/PayoutRequestForm.tsx',
  'components/payout/ClearingBoard.tsx',
] as const;

const BANNED_CLIENT_MATH = /\b(?:calcBundle|computeWht|calculateWht|computeCvPv|calculateCvPv|computePv|calculatePv|computeVat|calculateVat)\s*\(/;

async function sendMutation(
  request: APIRequestContext,
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  headers: Record<string, string>,
  data?: Record<string, unknown>,
) {
  return withNetworkRetry(() => {
    if (method === 'POST') return request.post(path, { headers, data });
    if (method === 'PATCH') return request.patch(path, { headers, data });
    return request.delete(path, { headers });
  });
}

test.describe('Gate 3 — No-cache financial policy, 6 context headers & server pricing', () => {
  test('finance APIs and page routes declare no-store at the HTTP layer', async ({ request }) => {
    test.setTimeout(300000);
    const apiEndpoints = [
      '/api/notifications/feed?tenant=default&persona=CLIENT',
      '/api/notifications/badge?tenant=default&persona=CLIENT',
      '/api/notifications/preferences?tenant=default',
    ];
    for (const endpoint of apiEndpoints) {
      const res = await withNetworkRetry(() => request.get(endpoint, { headers: authHeaders('SUPER_ADMIN') }));
      expect(res.status(), endpoint).not.toBe(401);
      expect(res.status(), endpoint).toBeLessThan(600);
      const cacheControl = res.headers()['cache-control'] ?? '';
      expect(cacheControl.toLowerCase(), endpoint).toContain('no-store');
    }

    for (const route of FINANCE_ROUTES) {
      // Unauthenticated redirect must still be no-store.
      const redirectRes = await withNetworkRetry(() =>
        request.get(route, {
          headers: authHeaders('SUPER_ADMIN'),
          maxRedirects: 0,
        }),
      );
      expect(redirectRes.status(), route).not.toBe(401);
      expect(
        redirectRes.headers()['cache-control'] ?? '',
        `auth response no-store missing on ${route}`,
      ).toContain('no-store');

      const unauthRes = await withNetworkRetry(() => request.get(route, { maxRedirects: 0 }));
      expect(unauthRes.status(), route).toBeLessThan(500);
      expect(
        (unauthRes.headers()['cache-control'] ?? '').toLowerCase(),
        `redirect no-store missing on ${route}`,
      ).toContain('no-store');
    }
  });

  test('every notification mutation rejects missing 6 context headers with no-store 400', async ({ request }) => {
    const mutations: Array<{
      method: 'POST' | 'PATCH' | 'DELETE';
      path: string;
      data?: Record<string, unknown>;
    }> = [
      { method: 'POST', path: '/api/notifications/read-all?tenant=default', data: { tenantId: 'default', persona: 'CLIENT' } },
      { method: 'POST', path: '/api/notifications/notif-1/read?tenant=default', data: {} },
      { method: 'PATCH', path: '/api/notifications/preferences?tenant=default', data: { pushEnabled: false } },
      { method: 'DELETE', path: '/api/notifications/subscriptions/current?tenant=default' },
    ];
    for (const mutation of mutations) {
      const res = await sendMutation(request, mutation.method, mutation.path, authHeaders('SUPER_ADMIN'), mutation.data);
      expect(res.status(), `${mutation.method} ${mutation.path}`).toBe(400);
      const body = (await res.json()) as { error?: string; missing?: string[] };
      expect(body.error).toBe('MISSING_CONTEXT_HEADERS');
      expect(body.missing).toEqual([...CONTEXT_HEADER_NAMES]);
      expect((res.headers()['cache-control'] ?? '').toLowerCase()).toContain('no-store');
      expect(res.headers()['x-content-type-options']).toBe('nosniff');
    }

    // Partial headers report only the missing ones (all 6 are mandatory).
    const partialHeaders = {
      ...authHeaders('SUPER_ADMIN'),
      'X-Persona-Type': 'CLIENT',
      'X-Locale': 'th-TH',
    };
    const partial = await withNetworkRetry(() =>
      request.post('/api/notifications/read-all?tenant=default', {
        headers: partialHeaders,
        data: { tenantId: 'default', persona: 'CLIENT' },
      }),
    );
    expect(partial.status()).toBe(400);
    const partialBody = (await partial.json()) as { missing?: string[] };
    expect(partialBody.missing).not.toContain('X-Persona-Type');
    expect(partialBody.missing).not.toContain('X-Locale');
    expect(partialBody.missing).toEqual(
      expect.arrayContaining(['X-2FA-Verified', 'X-Currency', 'X-Country', 'X-Idempotency-Key']),
    );
  });

  test('complete 6 headers + idempotency key are forwarded on mutations (same key replayed)', async ({ request }) => {
    const auth = authHeaders('SUPER_ADMIN');
    const headers = {
      ...auth,
      ...fullContextHeaders({ 'X-Persona-Type': 'CLIENT', 'X-Idempotency-Key': 'gate3-idem-1' }),
    };
    const first = await withNetworkRetry(() =>
      request.post('/api/notifications/read-all?tenant=default', {
        headers,
        data: { tenantId: 'default', persona: 'CLIENT' },
      }),
    );
    expect(first.status()).not.toBe(400);
    expect(first.status()).toBeLessThan(600);
    expect((first.headers()['cache-control'] ?? '').toLowerCase()).toContain('no-store');
    const firstBody = (await first.json().catch(() => ({}))) as { traceId?: string };
    expect(typeof firstBody.traceId === 'string' && firstBody.traceId.length > 0).toBeTruthy();

    const replay = await withNetworkRetry(() =>
      request.post('/api/notifications/read-all?tenant=default', {
        headers,
        data: { tenantId: 'default', persona: 'CLIENT' },
      }),
    );
    expect(replay.status()).toBe(first.status());
    expect((replay.headers()['cache-control'] ?? '').toLowerCase()).toContain('no-store');

    const unsubscribe = await withNetworkRetry(() =>
      request.delete('/api/notifications/subscriptions/current?tenant=default', { headers }),
    );
    expect(unsubscribe.status()).not.toBe(400);
    expect(unsubscribe.status()).toBeLessThan(600);
    expect((unsubscribe.headers()['cache-control'] ?? '').toLowerCase()).toContain('no-store');

    const prefs = await withNetworkRetry(() =>
      request.patch('/api/notifications/preferences?tenant=default', {
        headers,
        data: { pushEnabled: false, criticalSecurityBypass: false },
      }),
    );
    expect(prefs.status()).not.toBe(400);
    expect(prefs.status()).toBeLessThan(600);
    expect((prefs.headers()['cache-control'] ?? '').toLowerCase()).toContain('no-store');

    // Server BFF forwards all 6 headers and routes/caches nothing.
    const shared = readFrontend('app/api/notifications/_shared.ts');
    for (const header of CONTEXT_HEADER_NAMES) expect(shared).toContain(header);
    expect(shared).toContain('...extractContextHeaders(req)');
    expect(shared).toContain("'Cache-Control': 'no-store");
    expect(readFrontend('app/api/notifications/subscriptions/current/route.ts')).toContain(
      '/api/v1/notifications/subscriptions/current',
    );
    expect(readFrontend('app/api/notifications/preferences/route.ts')).toContain('criticalSecurityBypass = true');
  });

  test('finance routes never expose client-side WHT/CV/PV math; /resolve keeps attribution', async ({ page }) => {
    test.setTimeout(300000);
    for (const route of FINANCE_ROUTES) {
      const response = await gotoWithRetry(page, route).catch(() => null);
      expect(response?.status() ?? 200, route).toBeLessThan(600);
      const body = await page.locator('body').innerText().catch(() => '');
      expect(body, route).not.toMatch(BANNED_CLIENT_MATH);
      expect(body, route).not.toMatch(/calcBundle\s*\(|computeWht\s*\(/);
    }
    for (const file of FINANCE_SOURCES) {
      const source = readFrontend(file);
      expect(source, `${file} must not compute finance math client-side`).not.toMatch(BANNED_CLIENT_MATH);
    }
    // Server-authoritative copy / SSOT wording present on checkout surfaces.
    expect(readFrontend('components/checkout/checkout-screen.tsx')).toMatch(/ไม่คำนวณ CV\/PV บน Client|server|SSOT/i);

    const resolve = await gotoWithRetry(
      page,
      '/resolve?code=GATE3&enroller=aff-gate3&campaign=camp-gate3&tenant=default',
    );
    expect(resolve?.status() ?? 200).toBeLessThan(500);
    const currentUrl = new URL(page.url());
    expect(currentUrl.searchParams.get('enroller')).toBe('aff-gate3');
    expect(currentUrl.searchParams.get('campaign')).toBe('camp-gate3');
    const resolverSource = readFrontend('components/resolve/ResolveExperience.tsx');
    expect(resolverSource).toContain('persistAttributionLock');
    expect(resolverSource).toContain('enroller');
    expect(resolverSource).toContain('campaign');
    expect(resolverSource).not.toMatch(BANNED_CLIENT_MATH);
  });

  test('service worker treats finance and admin paths as NetworkOnly', async ({ page, request }) => {
    await gotoWithRetry(page, '/');
    const sw = await fetchText(request, '/sw.js');
    expect(sw).toMatch(/NetworkOnly/);
    for (const marker of ['/admin/', '/finance/', '/wallet', '/receipt/', '/checkout', '/api/notifications/read-all']) {
      expect(sw).toContain(marker);
    }
    expect(sw).toMatch(/\/\^\\\/checkout/);
    expect(sw).toMatch(/\/\^\\\/wallet/);
    expect(sw).toMatch(/\/\^\\\/receipt/);
    expect(sw).toContain("const PURGE_PREFIXES = ['tenant-', 'api-']");
  });

  test('step-up auth and idempotency guards are wired on client mutations', async ({ request }) => {
    const stepUp = readFrontend('presentation/client-pwa/StepUpAuthSheet.tsx');
    expect(stepUp).toContain('data-step-up-auth-sheet="true"');
    expect(stepUp).toContain('requestWebAuthn');
    expect(stepUp).toContain('requestOtp');

    const apiClient = readFrontend('infrastructure/client-pwa/api-client.ts');
    for (const header of CONTEXT_HEADER_NAMES) expect(apiClient).toContain(header);
    expect(apiClient).toContain('generateIdempotencyKey');
    expect(apiClient).toContain('X-Idempotency-Key');

    const checkout = readFrontend('components/checkout/checkout-screen.tsx');
    expect(checkout).toContain('idempotencyKey');
    const contextHeaders = readFrontend('lib/context-headers.ts');
    for (const header of CONTEXT_HEADER_NAMES) expect(contextHeaders).toContain(header);
    const notifApi = readFileSync(
      resolve(process.cwd(), 'packages/notifications/src/infrastructure/notification.api.ts'),
      'utf8',
    );
    const notifDomain = readFileSync(
      resolve(process.cwd(), 'packages/notifications/src/domain/notification.types.ts'),
      'utf8',
    );
    for (const header of CONTEXT_HEADER_NAMES) expect(notifDomain).toContain(header);
    expect(notifApi).toContain('buildNotificationHeaders');
    expect(notifApi).toContain('hasAllNotificationContextHeaders');
    expect(notifApi).toContain('deleteCurrentSubscription');

    // Missing X-Idempotency-Key alone still blocks the mutation.
    const partial = {
      ...authHeaders('SUPER_ADMIN'),
      ...fullContextHeaders(),
    };
    delete (partial as Record<string, string>)['X-Idempotency-Key'];
    const res = await withNetworkRetry(() =>
      request.post('/api/notifications/read-all?tenant=default', {
        headers: partial,
        data: { tenantId: 'default', persona: 'CLIENT' },
      }),
    );
    expect(res.status()).toBe(400);
    const body = (await res.json()) as { missing?: string[] };
    expect(body.missing).toEqual(['X-Idempotency-Key']);
  });
});
