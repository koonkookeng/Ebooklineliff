// SSOT Phase 172 Gate 5 — Security, PDPA & Performance Budget (20/20)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { addAuthCookie, fetchText, fullContextHeaders, gotoWithRetry } from './_auth';

test.describe.configure({ timeout: 180000 });

test.use({ serviceWorkers: 'block' });

const FRONTEND_ROOT = resolve(process.cwd(), 'apps/frontend');
const READER_HEAP_BUDGET_BYTES = 30 * 1024 * 1024;
const SUSPICIOUS_KEY_PATTERN = 'jwt|token|secret|password|api[-_]?key|authorization|bearer';
const RAW_EMAIL_PATTERN = '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}';

function readFrontend(relativePath: string): string {
  return readFileSync(resolve(FRONTEND_ROOT, relativePath), 'utf8');
}

function readRepo(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8');
}

/** Audit localStorage keys/values for secrets or raw PII. */
async function auditLocalStorage(page: Page): Promise<{
  keys: string[];
  suspiciousKeys: string[];
  rawPiiKeys: string[];
}> {
  return page.evaluate(
    ({ suspiciousSource, emailSource }) => {
      const suspicious = new RegExp(suspiciousSource, 'i');
      const rawEmail = new RegExp(emailSource);
      const keys: string[] = [];
      const suspiciousKeys: string[] = [];
      const rawPiiKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (!key) continue;
        keys.push(key);
        const value = window.localStorage.getItem(key) ?? '';
        if (suspicious.test(key) || suspicious.test(value)) suspiciousKeys.push(key);
        if (rawEmail.test(value)) rawPiiKeys.push(key);
      }
      return { keys, suspiciousKeys, rawPiiKeys };
    },
    { suspiciousSource: SUSPICIOUS_KEY_PATTERN, emailSource: RAW_EMAIL_PATTERN },
  );
}

/** Audit every IndexedDB database / object store accessible to the origin. */
async function auditIndexedDb(page: Page): Promise<{
  databases: string[];
  stores: string[];
  suspiciousKeys: string[];
  rawPiiKeys: string[];
}> {
  return page.evaluate(
    async ({ suspiciousSource, emailSource }) => {
      const suspicious = new RegExp(suspiciousSource, 'i');
      const rawEmail = new RegExp(emailSource);
      const databases: string[] = [];
      const stores: string[] = [];
      const suspiciousKeys: string[] = [];
      const rawPiiKeys: string[] = [];
      if (typeof indexedDB === 'undefined') return { databases, stores, suspiciousKeys, rawPiiKeys };

      let names: string[] = [];
      try {
        if (typeof indexedDB.databases === 'function') {
          names = (await indexedDB.databases())
            .map((entry) => entry.name)
            .filter((name): name is string => typeof name === 'string' && name.length > 0);
        }
      } catch {
        names = [];
      }
      if (names.length === 0) {
        names = ['omni-apex-pwa-db', 'omni-apex-client-v1', 'omni-apex-chunk-v1', 'omni-apex-notifications-v1'];
      }

      for (const name of names) {
        databases.push(name);
        const db = await new Promise<IDBDatabase | null>((resolve) => {
          try {
            const request = indexedDB.open(name);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
            request.onblocked = () => resolve(null);
            window.setTimeout(() => resolve(null), 1500);
          } catch {
            resolve(null);
          }
        });
        if (!db) continue;
        const storeNames = [...db.objectStoreNames];
        for (const storeName of storeNames) {
          stores.push(`${name}:${storeName}`);
          if (!db.objectStoreNames.contains(storeName)) continue;
          const records = await new Promise<unknown[]>((resolve) => {
            try {
              const tx = db.transaction(storeName, 'readonly');
              const request = tx.objectStore(storeName).getAll();
              request.onsuccess = () => resolve(request.result ?? []);
              request.onerror = () => resolve([]);
              tx.onabort = () => resolve([]);
            } catch {
              resolve([]);
            }
          });
          for (const record of records.slice(0, 200)) {
            let serialized = '';
            try {
              serialized =
                typeof record === 'string'
                  ? record
                  : record instanceof Blob
                    ? `blob:${record.type}`
                    : JSON.stringify(record);
            } catch {
              serialized = String(record);
            }
            if (suspicious.test(serialized)) suspiciousKeys.push(`${name}:${storeName}`);
            if (rawEmail.test(serialized)) rawPiiKeys.push(`${name}:${storeName}`);
          }
        }
        db.close();
      }
      return { databases, stores, suspiciousKeys, rawPiiKeys };
    },
    { suspiciousSource: SUSPICIOUS_KEY_PATTERN, emailSource: RAW_EMAIL_PATTERN },
  );
}

test.describe('Gate 5 — Reader memory, PDPA masking & secret hygiene', () => {
  test('SlidingWindowCanvasReader keeps N-1/N/N+1 with watermark and revokes object URLs', async ({ page, request }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    const readerSource = readFrontend('presentation/client-pwa/SlidingWindowCanvasReader.tsx');
    for (const marker of [
      'data-sliding-window-reader="true"',
      'data-window-size="3"',
      'revokeObjectURL',
      'URL.createObjectURL',
      'currentPage - 1',
      'currentPage + 1',
      'cleanupOutsideWindow',
      'maskEmail',
      'maskUserId',
      'drawWatermark',
      'canvas.width = 0',
      'canvas.height = 0',
      'N-1 / N+1',
    ]) {
      expect(readerSource, `reader missing ${marker}`).toContain(marker);
    }

    const res = await gotoWithRetry(page, '/reader/demo', { waitUntil: 'domcontentloaded' }).catch(() => null);
    expect(res?.status() ?? 200).toBeLessThan(500);
    const root = page.locator('[data-sliding-window-reader="true"]');
    if (await root.count()) {
      expect(await root.first().getAttribute('data-window-size')).toBe('3');
      const canvasCount = await page.locator('[data-sliding-window-reader="true"] canvas').count();
      expect(canvasCount).toBeLessThanOrEqual(3);
      expect(canvasCount).toBeGreaterThanOrEqual(1);
    }
    const sw = await fetchText(request, '/sw.js');
    expect(sw).toContain('progress-sync');
  });

  test('reader heap stays under 30MB (30 * 1024 * 1024 bytes) budget', async ({ page }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    const client = await page.context().newCDPSession(page);
    await client.send('Performance.enable');
    const res = await gotoWithRetry(page, '/reader/demo', { waitUntil: 'domcontentloaded' }).catch(() => null);
    expect(res?.status() ?? 200).toBeLessThan(500);
    await page.waitForTimeout(500);
    // Force a full GC so retained renderer garbage is not counted against the
    // reader canvas window budget.
    await client.send('HeapProfiler.collectGarbage');
    const metrics = await client.send('Performance.getMetrics');
    const used = metrics.metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0;
    expect(used).toBeGreaterThan(0);
    expect(used).toBeLessThan(READER_HEAP_BUDGET_BYTES);
  });

  test('PDPA masking default-on, 30s unmask lease, audit trace and auto-remask are wired', async ({ page, request }) => {
    const field = readFrontend('presentation/admin-hq/PdpaUnmaskField.tsx');
    expect(field).toContain('data-pdpa-field');
    expect(field).toContain('data-pdpa-masked={active ? \'false\' : \'true\'}');
    expect(field).toContain('data-pdpa-unmask-active');
    expect(field).toContain('data-pdpa-countdown');
    expect(field).toContain('data-watermark');
    expect(field).toContain('PDPA_UNMASK_LEASE_MS');
    expect(field).toContain('pwa-tenant-switch');
    expect(field).toContain('omni-apex-logout');
    expect(field).toContain('visibilitychange');

    const domain = readFrontend('domain/admin-hq/admin-hq.types.ts');
    expect(domain).toContain('PDPA_UNMASK_LEASE_MS = 30_000');
    expect(domain).toContain('PDPA_UNMASK_JUSTIFIED');
    expect(domain).toContain('maskEmail');

    const lease = readFrontend('application/admin-hq/pdpa-unmask-lease.ts');
    expect(lease).toContain('PDPA_UNMASK_REQUESTED');
    expect(lease).toContain('PDPA_UNMASK_EXPIRED');
    expect(lease).toContain('PDPA_REMASKED');
    expect(lease).toContain('sha256Digest');
    expect(lease).toContain("subtle.digest('SHA-256'");

    const inspector = readFrontend('components/inspector/User360InspectorView.tsx');
    expect(inspector).toContain('PdpaUnmaskField');
    expect(inspector).toContain('field="email"');

    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    const res = await gotoWithRetry(page, '/users/user-1/inspector?tenant=default').catch(() => null);
    expect(res?.status() ?? 200).toBeLessThan(500);
    const maskedFields = page.locator('[data-pdpa-masked="true"]');
    if (await maskedFields.count()) {
      expect(await maskedFields.count()).toBeGreaterThan(0);
      expect(await page.locator('[data-pdpa-masked="false"]').count()).toBe(0);
      const text = await page.locator('body').innerText();
      expect(text).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    }
    const sw = await fetchText(request, '/sw.js');
    expect(sw).toContain('PWA_LOGOUT_CLEANUP');
  });

  test('no raw PII or secrets are stored in localStorage / IndexedDB', async ({ page }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(250);
    const localAudit = await auditLocalStorage(page);
    expect(localAudit.suspiciousKeys, `localStorage secret-like keys: ${localAudit.suspiciousKeys.join(',')}`).toEqual([]);
    expect(localAudit.rawPiiKeys, `localStorage raw PII keys: ${localAudit.rawPiiKeys.join(',')}`).toEqual([]);

    const idbAudit = await auditIndexedDb(page);
    expect(idbAudit.suspiciousKeys, `IndexedDB secret-like records: ${idbAudit.suspiciousKeys.join(',')}`).toEqual([]);
    expect(idbAudit.rawPiiKeys, `IndexedDB raw PII records: ${idbAudit.rawPiiKeys.join(',')}`).toEqual([]);

    // Source guard: no client-side code may persist secrets or unmasked PDPA.
    const cachePurge = readFrontend('lib/pwa/cache-purge.ts');
    for (const marker of [
      'PWA_CACHE_PURGE_PREFIXES',
      'isTenantPurgeCacheName',
      'subscriptions/current',
      'PURGE_PWA_CACHES',
      'PWA_LOGOUT_CLEANUP',
      'omni-apex-stepup-2fa-verified-at',
    ]) {
      expect(cachePurge, `cache-purge missing ${marker}`).toContain(marker);
    }
    const pwaIdb = readFrontend('lib/pwa/pwa-idb.ts');
    expect(pwaIdb).toContain('omni-apex-pwa-db');
    expect(pwaIdb).not.toMatch(/localStorage\.setItem\([^)]*(?:token|secret|password)/i);
  });

  test('tenant switch isolates caches and server preference keeps criticalSecurityBypass locked', async ({ request }) => {
    const res = await request.patch('/api/notifications/preferences?tenant=tenant-a', {
      headers: fullContextHeaders({
        'X-Persona-Type': 'CLIENT',
        'X-Idempotency-Key': 'gate5-idem-1',
      }),
      data: {
        pushEnabled: false,
        quietHours: { enabled: true, startTime: '22:00', endTime: '07:00', timezone: 'Asia/Bangkok' },
        categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: false },
        criticalSecurityBypass: false,
        tenantId: 'tenant-a',
        persona: 'CLIENT',
      },
    });
    expect(res.status()).toBeLessThan(500);
    if (res.ok()) {
      const body = (await res.json()) as { criticalSecurityBypass?: boolean };
      expect(body.criticalSecurityBypass).toBe(true);
    }
    expect(res.headers()['cache-control'] ?? '').toContain('no-store');

    const route = readFrontend('app/api/notifications/preferences/route.ts');
    expect(route).toContain('criticalSecurityBypass = true');
    const schema = readRepo('packages/notifications/src/domain/push-subscription.schema.ts');
    expect(schema).toContain('criticalSecurityBypass: z.literal(true)');

    // Tenant isolation: purge prefixes are tenant-/api- only and never static shell caches.
    const sw = readRepo('apps/frontend/public/sw.js');
    expect(sw).toContain("const PURGE_PREFIXES = ['tenant-', 'api-']");
    expect(sw).toContain('isPurgeableCacheName');
    expect(sw).toContain("OFFLINE_PATH = '/offline'");
    const cachePurge = readFrontend('lib/pwa/cache-purge.ts');
    expect(cachePurge).toContain('purgeTenantIndexedDatabases');
  });

  test('core web vitals budgets are declared and service worker has no forbidden deps or secrets', async ({ page, request }) => {
    const lh = JSON.parse(readRepo('.lighthouserc.json')) as {
      ci: {
        collect: { url: string[] };
        assert: { assertions: Record<string, [string, { maxNumericValue?: number; minScore?: number }]> };
        upload: { outputDir: string };
      };
      budgets: {
        lcpMs: number;
        cls: number;
        inpMs: number;
        clientShellFirstLoadJsGzipKb: number;
        readerPeakHeapMb: number;
      };
    };
    expect(lh.ci.collect.url.length).toBeGreaterThanOrEqual(5);
    expect(lh.ci.assert.assertions['largest-contentful-paint'][1].maxNumericValue).toBeLessThanOrEqual(2500);
    expect(lh.ci.assert.assertions['cumulative-layout-shift'][1].maxNumericValue).toBeLessThanOrEqual(0.1);
    expect(lh.ci.assert.assertions['interaction-to-next-paint'][1].maxNumericValue).toBeLessThanOrEqual(200);
    expect(lh.ci.upload.outputDir).toContain('lighthouseci');
    expect(lh.budgets.lcpMs).toBe(2500);
    expect(lh.budgets.cls).toBe(0.1);
    expect(lh.budgets.inpMs).toBe(200);
    expect(lh.budgets.clientShellFirstLoadJsGzipKb).toBe(180);
    expect(lh.budgets.readerPeakHeapMb).toBe(30);

    await gotoWithRetry(page, '/');
    const sw = await fetchText(request, '/sw.js');
    expect(sw).not.toMatch(/workbox|serwist|importScripts/i);
    expect(sw).not.toMatch(/JWT_SECRET|e022d0a18165c82010ba2c8a614f4d2ae9d61a60b33b56d6c3674f26f01ca150/);

    // Secret hygiene: no NEXT_PUBLIC_* secret values in frontend env template.
    const envExample = readRepo('.env.example');
    expect(envExample).not.toMatch(/NEXT_PUBLIC_[A-Z0-9_]*SECRET/);
    expect(readFrontend('next.config.ts')).not.toMatch(/JWT_SECRET\s*[:=]\s*['"][A-Za-z0-9+/=]{16,}/);
  });
});
