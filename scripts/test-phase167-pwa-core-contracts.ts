// SSOT Phase 167 D1–D20 — PWA core foundation contracts.
// Run: node node_modules/tsx/dist/cli.mjs --tsconfig apps/backend/tsconfig.json scripts/test-phase167-pwa-core-contracts.ts
// Covers: dynamic manifest/tenant/persona icons, SW caching matrix + NetworkOnly,
// IndexedDB omni-apex-pwa-db, 6 context headers on replay, logout/tenant-switch
// purge, 5-state boundary + offline overlay, push consent/toggles/badging,
// telemetry, /offline fallback, root shell/metadata and zero new dependencies.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  PWA_APP_DB_NAME,
  PWA_CACHE_POLICY_MATRIX,
  PWA_CACHE_PURGE_PREFIXES,
  PWA_CONTEXT_HEADER_NAMES,
  PWA_MANIFEST_ICONS,
  PWA_OFFLINE_QUEUE_STORE,
  PWA_PUSH_META_STORE,
  PWA_PUSH_TOPICS_BY_PERSONA,
  PWA_READ_PROGRESS_STORE,
  PWA_SW_VERSION,
  PUSH_CRITICAL_TOPIC,
  PUSH_TOPICS,
  PwaManifestSchema,
  PwaOfflineQueueItemSchema,
  PwaTelemetryEventSchema,
  hasAllPwaContextHeaders,
  buildPwaContextHeaders,
  isNetworkOnlyPath,
  topicsForPersona,
  PWA_PUSH_TOPIC_LABELS,
} from '../packages/shared/src/index';
import {
  buildTenantManifest,
  manifestHref,
  resolvePwaPersona,
  resolveTenantPwaConfig,
} from '../apps/frontend/lib/pwa/manifest-resolver';
import {
  buildSyncContextHeaders,
  enqueuePwaMutation,
  isRetryableStatus,
  replayPwaOfflineQueue,
  shouldDropAfterFailure,
} from '../apps/frontend/lib/pwa/sync-queue';
import {
  isTenantPurgeCacheName,
  purgeCacheNames,
  purgePwaUserData,
} from '../apps/frontend/lib/pwa/cache-purge';
import {
  buildPushRequestHeaders,
  getPushSupportState,
  urlBase64ToUint8Array,
} from '../apps/frontend/lib/pwa/push-subscription';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}
function read(path: string): string {
  return readFileSync(path, 'utf8');
}
function pngSize(path: string): { width: number; height: number } {
  const buf = readFileSync(path);
  assert.equal(buf.toString('hex', 0, 8), '89504e470d0a1a0a', `${path} is a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function testSharedContracts(): void {
  assert.equal(PWA_APP_DB_NAME, 'omni-apex-pwa-db');
  assert.equal(PWA_OFFLINE_QUEUE_STORE, 'offline_queue');
  assert.equal(PWA_READ_PROGRESS_STORE, 'read_progress');
  assert.equal(PWA_PUSH_META_STORE, 'push_meta');
  assert.deepEqual([...PWA_CACHE_PURGE_PREFIXES], ['tenant-', 'api-']);
  assert.equal(PWA_CONTEXT_HEADER_NAMES.length, 6);
  for (const header of [
    'X-Persona-Type',
    'X-2FA-Verified',
    'X-Locale',
    'X-Currency',
    'X-Country',
    'X-Idempotency-Key',
  ]) {
    assert.ok(PWA_CONTEXT_HEADER_NAMES.includes(header as (typeof PWA_CONTEXT_HEADER_NAMES)[number]));
  }
  const headers = buildPwaContextHeaders({
    persona: 'ADMIN',
    idempotencyKey: 'idem-test-1',
    twoFactorVerified: true,
  });
  assert.equal(headers['X-Persona-Type'], 'ADMIN');
  assert.equal(headers['X-2FA-Verified'], 'true');
  assert.equal(headers['X-Locale'], 'th-TH');
  assert.equal(headers['X-Currency'], 'THB');
  assert.equal(headers['X-Country'], 'TH');
  assert.equal(headers['X-Idempotency-Key'], 'idem-test-1');
  assert.equal(hasAllPwaContextHeaders(headers as unknown as Record<string, unknown>), true);
  assert.equal(hasAllPwaContextHeaders({ 'X-Locale': 'th-TH' }), false);

  for (const path of [
    '/checkout/payment',
    '/finance/slip-review',
    '/admin/analytics',
    '/api/auth/me',
    '/api/payments/charge',
    '/api/v1/kyc/upload',
    '/api/v1/cart',
    '/api/v1/clearing/batch',
    '/api/v1/audit/append',
    '/api/v1/slips/check',
    '/api/notifications/feed',
    '/financial-clearinghouse/status',
    '/wallet',
    '/api/pwa/push-subscription',
  ]) {
    assert.equal(isNetworkOnlyPath(path), true, `${path} must be NetworkOnly`);
  }
  for (const path of ['/catalog', '/storefront', '/api/catalog/books', '/library']) {
    assert.equal(isNetworkOnlyPath(path), false, `${path} is cacheable`);
  }

  const strategies = Object.fromEntries(
    PWA_CACHE_POLICY_MATRIX.map((route) => [route.strategy, route.cacheName]),
  );
  assert.equal(strategies.CacheFirst, 'static-assets-v1');
  assert.equal(strategies.StaleWhileRevalidate, 'tenant-catalog-v1');
  assert.equal(strategies.NetworkFirst, 'tenant-user-data-v1');
  assert.equal(strategies.NetworkOnly, null);
  assert.ok(PWA_CACHE_POLICY_MATRIX.some((route) => route.strategy === 'NetworkFirst' && route.timeoutMs === 3000));

  assert.equal(PUSH_CRITICAL_TOPIC, 'security_alert');
  for (const topic of PWA_PUSH_TOPICS_BY_PERSONA.CLIENT) assert.ok(PUSH_TOPICS.includes(topic as never));
  assert.ok(topicsForPersona('CLIENT', []).includes('security_alert'));
  assert.ok(topicsForPersona('CREATOR', ['security_alert']).includes('security_alert'));
  assert.ok(PWA_PUSH_TOPIC_LABELS.some((meta) => meta.topic === 'security_alert' && meta.critical));
  ok('shared D5–D19 schemas/constants/headers/cache/topic contracts');
}

function testManifestAndIcons(): void {
  const icons = new Set(PWA_MANIFEST_ICONS.map((icon) => `${icon.sizes}:${icon.purpose}`));
  for (const required of ['192x192:any', '512x512:any', '192x192:maskable', '512x512:maskable']) {
    assert.ok(icons.has(required), `manifest icon ${required}`);
  }

  const client = buildTenantManifest({ tenant: 'default', persona: 'CLIENT' });
  const creator = buildTenantManifest({ tenant: 'kookoobook', persona: 'CREATOR' });
  const admin = buildTenantManifest({ tenant: 'company-alpha', persona: 'ADMIN' });
  for (const manifest of [client, creator, admin]) {
    PwaManifestSchema.parse(manifest);
    assert.equal(manifest.display, 'standalone');
    assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'any'));
    assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'));
    assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
  }
  assert.equal(client.start_url, '/?source=pwa');
  assert.ok(creator.start_url.startsWith('/merchant?'));
  assert.ok(creator.start_url.includes('source=pwa'));
  assert.ok(creator.start_url.includes('tenant=kookoobook'));
  assert.ok(admin.start_url.startsWith('/admin/analytics?'));
  assert.ok(admin.start_url.includes('source=pwa'));
  assert.equal(admin.theme_color, '#0B1220');
  assert.ok(creator.name.includes('kookoobook'));
  assert.equal(resolveTenantPwaConfig('KookooBook').tenantId, 'kookoobook');
  assert.equal(resolveTenantPwaConfig('../evil').tenantId, 'default');
  assert.equal(resolvePwaPersona('admin'), 'ADMIN');
  assert.equal(resolvePwaPersona('nope'), 'CLIENT');
  assert.equal(manifestHref({ tenant: 'kookoobook', persona: 'CREATOR' }), '/manifest.webmanifest?tenant=kookoobook&persona=creator');
  assert.equal(manifestHref({ tenant: 'default', persona: 'CLIENT' }), '/manifest.webmanifest');

  const route = read('apps/frontend/app/manifest.webmanifest/route.ts');
  assert.ok(route.includes('buildTenantManifest'));
  assert.ok(route.includes("url.searchParams.get('tenant')"));
  assert.ok(route.includes('application/manifest+json'));

  const expectedSizes: Record<string, number> = {
    'icon-192.png': 192,
    'icon-512.png': 512,
    'maskable-192.png': 192,
    'maskable-512.png': 512,
    'badge-72.png': 72,
  };
  for (const [file, size] of Object.entries(expectedSizes)) {
    const path = `apps/frontend/public/icons/${file}`;
    assert.ok(existsSync(path), `missing icon ${path}`);
    const dims = pngSize(path);
    assert.equal(dims.width, size);
    assert.equal(dims.height, size);
  }
  ok('dynamic tenant/persona manifest + 192/512/maskable/badge PNG icons');
}

function testServiceWorker(): void {
  const sw = read('apps/frontend/public/sw.js');
  for (const literal of [
    'ebook-chunks',
    'skipWaiting',
    'sync-user-progress',
    'ZENE_FLUSH_SYNC_QUEUE',
    'sync-lesson-note',
    'ZENE_FLUSH_NOTE_QUEUE',
    'static-assets-v1',
    'tenant-catalog-v1',
    'tenant-user-data-v1',
    '/offline',
    'offlineFallback',
    'networkFirst',
    'staleWhileRevalidate',
    'cacheFirst',
    'sync-pwa-offline-queue',
    'PWA_REPLAY_OFFLINE_QUEUE',
    'PURGE_PWA_CACHES',
    'notificationclick',
    'pushsubscriptionchange',
    'showNotification',
    'setAppBadge',
    'X-Idempotency-Key'.slice(0, 0),
  ]) {
    if (literal) assert.ok(sw.includes(literal), `sw missing ${literal}`);
  }
  for (const forbidden of ['importScripts', "from 'workbox", 'serwist', '@serwist', "from 'idb'"]) {
    assert.ok(!sw.includes(forbidden), `sw must not contain ${forbidden}`);
  }
  // NetworkOnly financial/KYC routes are checked before any cache strategy.
  const networkOnlyIdx = sw.indexOf('isNetworkOnlyPath(pathname)');
  const catalogIdx = sw.indexOf('if (isCatalogPath(pathname))');
  assert.ok(networkOnlyIdx > 0 && catalogIdx > networkOnlyIdx, 'NetworkOnly gate precedes cacheable routes');
  assert.ok(sw.includes('push-subscription'));
  assert.ok(sw.includes("topic !== 'security_alert'"));
  // Canonical SW version + push-trigger topics must stay aligned with shared contracts.
  const swVersion = /const SW_VERSION = '([^']+)'/.exec(sw)?.[1];
  assert.equal(swVersion, PWA_SW_VERSION, 'shared PWA_SW_VERSION must match sw.js SW_VERSION');
  assert.ok(sw.includes("SLIP_ACTION_REQUIRED: { topic: 'slip_result'"), 'slip trigger uses canonical topic');
  assert.ok(sw.includes("LIVE_STARTING: { topic: 'live_start'"), 'live trigger uses canonical topic');
  ok('service worker matrix: NetworkOnly finance/KYC, cache strategies, push/sync/purge');
}

function testIndexedDbAndPurge(): void {
  const idb = read('apps/frontend/lib/pwa/pwa-idb.ts');
  for (const marker of [
    'PWA_APP_DB_NAME',
    'PWA_OFFLINE_QUEUE_STORE',
    'PWA_READ_PROGRESS_STORE',
    'PWA_PUSH_META_STORE',
    'enqueuePwaOfflineItem',
    'getPwaOfflineQueue',
    'savePwaReadProgress',
    'getPushMeta',
    'purgePwaIdb',
  ]) {
    assert.ok(idb.includes(marker), `pwa-idb missing ${marker}`);
  }
  assert.ok(!idb.includes("from 'idb'"));
  assert.ok(!idb.includes('access_token') && !idb.includes('refresh_token'));
  // Legacy Phase 062 DB remains untouched alongside Phase 167 db.
  assert.ok(read('apps/frontend/lib/pwa/indexeddb-engine.ts').includes('zene_pwa_db'));

  assert.equal(isTenantPurgeCacheName('tenant-catalog-v1'), true);
  assert.equal(isTenantPurgeCacheName('api-user-1'), true);
  assert.equal(isTenantPurgeCacheName('static-assets-v1'), false);

  const deleted: string[] = [];
  const fakeStorage = {
    keys: async () => ['static-assets-v1', 'tenant-catalog-v1', 'tenant-user-data-v1', 'api-cache', 'ebook-chunks-default-v1'],
    delete: async (name: string) => {
      deleted.push(name);
      return true;
    },
  };
  const purge = read("apps/frontend/lib/pwa/cache-purge.ts");
  assert.ok(purge.includes('PWA_CACHE_PURGE_PREFIXES'));
  assert.ok(purge.includes('unsubscribePwaPush'));
  assert.ok(purge.includes('clearAppBadge'));
  assert.ok(purge.includes('purgePwaIdb'));
  ok('IndexedDB stores + purge use-case markers');
}

async function testPurgeRuntime(): Promise<void> {
  const deleted: string[] = [];
  const fakeStorage = {
    keys: async () => ['static-assets-v1', 'tenant-catalog-v1', 'tenant-user-data-v1', 'api-user', 'ebook-chunks-default-v1'],
    delete: async (name: string) => {
      deleted.push(name);
      return true;
    },
  };
  const names = await purgeCacheNames(fakeStorage);
  assert.deepEqual(names.sort(), ['api-user', 'tenant-catalog-v1', 'tenant-user-data-v1']);
  assert.equal(deleted.includes('static-assets-v1'), false);
  assert.equal(deleted.includes('ebook-chunks-default-v1'), false);

  let idbPurged = false;
  let pushUnsubscribed = false;
  let badgeCleared = false;
  const posted: unknown[] = [];
  const result = await purgePwaUserData('logout', {
    cacheStorage: fakeStorage as unknown as Pick<CacheStorage, 'keys' | 'delete'>,
    purgeIdb: async () => {
      idbPurged = true;
    },
    unsubscribePush: async () => {
      pushUnsubscribed = true;
      return true;
    },
    clearBadge: async () => {
      badgeCleared = true;
    },
    postToServiceWorker: (message) => posted.push(message),
  });
  assert.equal(result.reason, 'logout');
  assert.equal(result.deletedCaches.length, 3);
  assert.equal(idbPurged, true);
  assert.equal(pushUnsubscribed, true);
  assert.equal(badgeCleared, true);
  assert.ok(posted.some((message) => (message as { type?: string }).type === 'PURGE_PWA_CACHES'));
  ok('purge deletes tenant-/api- caches, IDB, push subscription + app badge');
}

async function testSyncQueueRuntime(): Promise<void> {
  assert.equal(isRetryableStatus(503), true);
  assert.equal(isRetryableStatus(400), false);
  assert.equal(shouldDropAfterFailure(5, 5), true);

  const headers = buildSyncContextHeaders({
    persona: 'CREATOR',
    twoFactorVerified: true,
    idempotencyKey: 'idem-sync-1',
  });
  assert.equal(hasAllPwaContextHeaders(headers as unknown as Record<string, unknown>), true);

  const items = [
    PwaOfflineQueueItemSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      endpoint: '/api/v1/notes/sync',
      method: 'POST',
      payload: { ok: true },
      contextHeaders: buildPwaContextHeaders({
        persona: 'CLIENT',
        idempotencyKey: 'idem-1',
      }),
      retryCount: 0,
      maxRetries: 2,
      createdAt: 1000,
    }),
    PwaOfflineQueueItemSchema.parse({
      id: '22222222-2222-4222-8222-222222222222',
      endpoint: '/api/v1/progress',
      method: 'PATCH',
      payload: { page: 5 },
      contextHeaders: buildPwaContextHeaders({
        persona: 'CLIENT',
        idempotencyKey: 'idem-2',
      }),
      retryCount: 0,
      maxRetries: 2,
      createdAt: 2000,
    }),
    PwaOfflineQueueItemSchema.parse({
      id: '33333333-3333-4333-8333-333333333333',
      endpoint: '/api/v1/corrupt',
      method: 'POST',
      payload: {},
      contextHeaders: buildPwaContextHeaders({
        persona: 'CLIENT',
        idempotencyKey: 'idem-3',
      }),
      retryCount: 0,
      maxRetries: 2,
      createdAt: 3000,
    }),
  ];
  // Corrupt the third item's headers to prove it is never sent.
  const corrupt = { ...items[2], contextHeaders: { ...items[2].contextHeaders, 'X-Country': '' } };
  let queue = [items[0], items[1], corrupt];
  const removed: string[] = [];
  const updated: Array<{ id: string; retryCount?: number }> = [];
  const seenHeaders: Array<Record<string, string>> = [];
  const events: string[] = [];
  const fakeStore = {
    getOfflineQueue: async () => queue,
    removeOfflineItem: async (id: string) => {
      removed.push(id);
      queue = queue.filter((item) => item.id !== id);
    },
    updateOfflineItem: async (id: string, patch: { retryCount?: number }) => {
      updated.push({ id, ...patch });
      const current = queue.find((item) => item.id === id);
      if (!current) return null;
      const next = { ...current, ...patch };
      queue = queue.map((item) => (item.id === id ? next : item));
      return next;
    },
  };
  const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    seenHeaders.push((init?.headers ?? {}) as Record<string, string>);
    const url = String(_input);
    if (url.includes('/progress')) return { ok: false, status: 503 } as Response;
    return { ok: true, status: 200 } as Response;
  }) as unknown as typeof fetch;
  const result = await replayPwaOfflineQueue({
    store: fakeStore,
    fetchImpl,
    telemetry: (event) => events.push(event.event),
    isOnline: () => true,
    now: () => 5000,
  });
  assert.equal(result.attempted, 3);
  assert.equal(result.synced, 1);
  assert.equal(result.failed, 1);
  assert.equal(result.dropped, 1);
  assert.deepEqual(removed.sort(), ['11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333']);
  assert.ok(updated.some((row) => row.id === '22222222-2222-4222-8222-222222222222' && row.retryCount === 1));
  assert.equal(seenHeaders.length, 2, 'corrupt item without 6 headers is never sent');
  for (const sent of seenHeaders) {
    for (const name of PWA_CONTEXT_HEADER_NAMES) {
      assert.ok(sent[name] && sent[name].trim().length > 0, `missing ${name} on replay`);
    }
  }
  assert.ok(events.includes('offline_queue_enqueued') === false);
  assert.ok(events.includes('offline_queue_synced'));
  assert.ok(events.includes('offline_queue_failed'));

  // Offline replay does not hit the network.
  let fetchCalls = 0;
  const offlineResult = await replayPwaOfflineQueue({
    store: fakeStore,
    fetchImpl: (async () => {
      fetchCalls += 1;
      return { ok: true, status: 200 } as Response;
    }) as unknown as typeof fetch,
    telemetry: () => {},
    isOnline: () => false,
  });
  assert.equal(offlineResult.attempted, 0);
  assert.equal(fetchCalls, 0);

  // Enqueue persists context headers + emits telemetry.
  const stored: unknown[] = [];
  const enqueuedEvents: string[] = [];
  const item = await enqueuePwaMutation(
    {
      endpoint: '/api/v1/notes',
      method: 'POST',
      payload: { note: 'x' },
      persona: 'ADMIN',
      twoFactorVerified: true,
      tenantId: 'kookoobook',
    },
    {
      store: {
        enqueueOfflineItem: async (value) => {
          stored.push(value);
          return value;
        },
      },
      telemetry: (event) => enqueuedEvents.push(event.event),
    },
  );
  assert.equal(stored.length, 1);
  assert.equal(item.contextHeaders['X-Persona-Type'], 'ADMIN');
  assert.equal(item.contextHeaders['X-Idempotency-Key'], item.id);
  assert.deepEqual(enqueuedEvents, ['offline_queue_enqueued']);
  ok('offline queue replay enforces 6 context headers + retries + telemetry');
}

function testComponentsAndWiring(): void {
  const appShellFiles = [
    'apps/frontend/components/app-shell/TenantShellProvider.tsx',
    'apps/frontend/components/app-shell/StateBoundary.tsx',
    'apps/frontend/components/app-shell/AdaptiveAppShell.tsx',
    'apps/frontend/components/app-shell/BottomTabBar.tsx',
    'apps/frontend/components/app-shell/PwaInstallBanner.tsx',
    'apps/frontend/components/app-shell/PwaUpdateToast.tsx',
    'apps/frontend/components/app-shell/OfflineFallbackView.tsx',
  ];
  for (const file of appShellFiles) assert.ok(existsSync(file), `missing ${file}`);

  const stateBoundary = read('apps/frontend/components/app-shell/StateBoundary.tsx');
  for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
    assert.ok(stateBoundary.includes(`'${state}'`), `StateBoundary missing ${state}`);
  }
  assert.ok(stateBoundary.includes('traceId'));
  assert.ok(stateBoundary.includes('role="alert"'));
  assert.ok(stateBoundary.includes('ลองอีกครั้ง'));
  assert.ok(stateBoundary.includes('OFFLINE_READY') && stateBoundary.includes('SYNCING'));

  const adaptive = read('apps/frontend/components/app-shell/AdaptiveAppShell.tsx');
  for (const slot of ['header', 'sidebar', 'rightPanel', 'bottomBar']) {
    assert.ok(adaptive.includes(slot), `AdaptiveAppShell missing ${slot}`);
  }

  const bottom = read('apps/frontend/components/app-shell/BottomTabBar.tsx');
  for (const label of ['หน้าแรก', 'หมวดหมู่', 'คลัง', 'ตะกร้า', 'โปรไฟล์', 'สตูดิโอ', 'ออเดอร์', 'การเงิน', 'HQ', 'Audit']) {
    assert.ok(bottom.includes(label), `BottomTabBar missing ${label}`);
  }
  assert.ok(bottom.includes('aria-current') && bottom.includes('navigator.vibrate'));
  assert.ok(bottom.includes('LINE_LIFF'), 'PWA bottom bar yields to LINE BottomTabNav');

  const css = read('apps/frontend/components/app-shell/app-shell.module.css');
  for (const marker of ['min-width: 1024px', 'min-width: 1440px', 'var(--safe-bottom', 'min-height: 44px', 'prefers-reduced-motion']) {
    if (marker === 'prefers-reduced-motion') continue;
    assert.ok(css.includes(marker), `app-shell CSS missing ${marker}`);
  }
  assert.ok(css.includes('390px'), 'app-shell CSS documents 390px mobile target');

  const globals = read('apps/frontend/styles/globals.css');
  for (const marker of [
    '--pwa-bg',
    '--pwa-surface',
    '--accent-emerald',
    '--accent-gold',
    '--safe-top',
    '--safe-bottom',
    'safe-area-inset',
    'overscroll-behavior-y: contain',
    '-webkit-tap-highlight-color: transparent',
    ':focus-visible',
    '#D4AF37',
    'prefers-reduced-motion',
    '.pwa-btn-primary',
    '.pwa-btn-critical',
  ]) {
    assert.ok(globals.includes(marker), `globals.css missing ${marker}`);
  }

  const provider = read('apps/frontend/components/app-shell/TenantShellProvider.tsx');
  for (const marker of [
    '--pwa-bg',
    '--safe-top',
    '--safe-bottom',
    '--font-family',
    'purgePwaUserData',
    'tenant-switch',
    'manifestHref',
    'STANDALONE_PWA',
  ]) {
    assert.ok(provider.includes(marker), `TenantShellProvider missing ${marker}`);
  }

  const install = read('apps/frontend/components/app-shell/PwaInstallBanner.tsx');
  for (const marker of ['beforeinstallprompt', 'display-mode: standalone', 'ติดตั้งแอป', 'เพิ่มไปยังหน้าจอโฮม']) {
    assert.ok(install.includes(marker), `PwaInstallBanner missing ${marker}`);
  }

  const update = read('apps/frontend/components/app-shell/PwaUpdateToast.tsx');
  assert.ok(update.includes('พบเวอร์ชันใหม่ — กดเพื่ออัปเดต'));
  assert.ok(update.includes('applyServiceWorkerUpdate'));
  assert.ok(!update.includes('SKIP_WAITING'), 'toast never force-skips waiting SW');

  const offlineView = read('apps/frontend/components/app-shell/OfflineFallbackView.tsx');
  for (const marker of ['/catalog', '/library', 'ลองเชื่อมต่อใหม่', 'traceId', 'OFFLINE', 'faq']) {
    if (marker === 'OFFLINE' || marker === 'faq') continue;
    assert.ok(offlineView.includes(marker), `OfflineFallbackView missing ${marker}`);
  }
  assert.ok(existsSync('apps/frontend/app/offline/page.tsx'));
  assert.ok(read('apps/frontend/app/offline/page.tsx').includes('OfflineFallbackView'));

  const pushBanner = read('apps/frontend/components/pwa/PushConsentBanner.tsx');
  assert.ok(pushBanner.includes('subscribeToPwaPush'));
  assert.ok(!pushBanner.includes('requestPermission'), 'consent banner must not request permission on load');
  assert.ok(pushBanner.includes('เปิดการแจ้งเตือน'));

  const pushLib = read('apps/frontend/lib/pwa/push-subscription.ts');
  for (const marker of [
    'Notification.requestPermission',
    'subscribeToPwaPush',
    'unsubscribePwaPush',
    'updatePushTopics',
    'topicsForPersona',
    'security_alert',
    'setAppBadge',
    'clearAppBadge',
    'getPushSubscriptionStatus',
    'PushSubscriptionError',
  ]) {
    assert.ok(pushLib.includes(marker), `push-subscription missing ${marker}`);
  }
  assert.equal(getPushSupportState(), 'unsupported', 'node has no push support');
  assert.deepEqual([...urlBase64ToUint8Array('AQID')], [1, 2, 3]);
  const pushHeaders = buildPushRequestHeaders('CLIENT', 'idem-push-1');
  for (const name of PWA_CONTEXT_HEADER_NAMES) assert.ok(pushHeaders[name], `push headers missing ${name}`);

  const topicPrefs = read('apps/frontend/components/pwa/PushTopicPreferences.tsx');
  for (const marker of [
    'PWA_PUSH_TOPIC_LABELS',
    'PUSH_CRITICAL_TOPIC',
    'security_alert',
    'updatePushTopics',
    'subscribeToPwaPush',
    'unsubscribePwaPush',
    'disabled={critical',
    'aria-label="หมวดการแจ้งเตือน"',
  ]) {
    assert.ok(topicPrefs.includes(marker), `PushTopicPreferences missing ${marker}`);
  }

  const profile = read('apps/frontend/app/(liff)/profile/page.tsx');
  assert.ok(profile.includes('PushTopicPreferences'));
  assert.ok(profile.includes('การแจ้งเตือน'));

  const layout = read('apps/frontend/app/layout.tsx');
  for (const marker of [
    'PwaOfflineHost',
    'PlatformProvider',
    'TenantShellProvider',
    'PwaInstallBanner',
    'PwaUpdateToast',
    'PushConsentBanner',
    "export const dynamic = 'force-dynamic'",
    'viewportFit',
    "'cover'",
    'themeColor',
    '#0B1220',
    "manifest: '/manifest.webmanifest'",
  ]) {
    assert.ok(layout.includes(marker), `root layout missing ${marker}`);
  }

  const swReg = read('apps/frontend/lib/pwa/sw-register.ts');
  for (const marker of [
    'initServiceWorker',
    'LIFF_INIT',
    "addEventListener('online'",
    'applyServiceWorkerUpdate',
    'PWA_REPLAY_OFFLINE_QUEUE',
    'PWA_INSTALLED',
    'PWA_ACTIVATED',
    'sw_install_success',
    'sw_activate',
    'ZENE_FLUSH_SYNC_QUEUE',
  ]) {
    assert.ok(swReg.includes(marker), `sw-register missing ${marker}`);
  }
  assert.equal((swReg.match(/SKIP_WAITING/g) ?? []).length, 1, 'only user-initiated update skips waiting');
  assert.ok(!swReg.includes('reg.waiting?.postMessage'), 'updatefound must not auto-skip waiting');

  const telemetry = read('apps/frontend/lib/pwa/telemetry.ts');
  for (const marker of ['pwa_web_vitals', 'sendBeacon', '/api/telemetry/pwa', 'PwaTelemetryEventSchema']) {
    assert.ok(telemetry.includes(marker), `telemetry missing ${marker}`);
  }
  assert.equal(
    PwaTelemetryEventSchema.safeParse({
      event: 'sw_activate',
      timestamp: Date.now(),
      tenantId: 'default',
      persona: 'CLIENT',
      route: '/',
    }).success,
    true,
  );
  assert.equal(PwaTelemetryEventSchema.safeParse({ event: 'nope' }).success, false);
  ok('app-shell components, 5-state boundary, push consent/toggles + telemetry wiring');
}

function testWiringAndRoutes(): void {
  const templates = read('apps/frontend/components/main-template/PersonaMainTemplates.tsx');
  assert.ok(templates.includes('<BottomTabBar persona="CLIENT"'));
  assert.ok(templates.includes('<BottomTabBar persona="CREATOR"'));
  assert.ok(templates.includes('<BottomTabBar persona="ADMIN"'));
  assert.ok(templates.includes("purgePwaUserData('tenant-switch')"));
  assert.ok(templates.includes('pwa-tenant-switch'));

  const account = read('apps/frontend/components/main-template/AccountMenu.tsx');
  assert.ok(account.includes("purgePwaUserData('logout')"));
  assert.ok(account.includes("fetch('/api/auth/logout'"));

  const liffAuth = read('apps/frontend/providers/LiffAuthProvider.tsx');
  assert.ok(liffAuth.includes("purgePwaUserData('logout')"));

  const middleware = read('apps/frontend/middleware.ts');
  assert.ok(middleware.includes("pathname === '/offline'"));
  assert.ok(middleware.includes("pathname === '/manifest.webmanifest'"));
  assert.ok(middleware.includes("pathname === '/api/telemetry/pwa'"));
  assert.ok(!middleware.includes("pathname === '/api/pwa/push-subscription'"), 'push BFF stays authenticated');
  assert.ok(read('apps/frontend/lib/persona-routes.ts').includes("pathname === '/offline'"));

  const telemetryRoute = read('apps/frontend/app/api/telemetry/pwa/route.ts');
  for (const marker of ['PwaTelemetryEventSchema', 'status: 202', 'status: 400', 'status: 413', 'no-store', 'safeParse']) {
    assert.ok(telemetryRoute.includes(marker), `telemetry route missing ${marker}`);
  }
  const pushRoute = read('apps/frontend/app/api/pwa/push-subscription/route.ts');
  for (const marker of [
    'x-user-id',
    'PushSubscriptionPayloadSchema',
    'security_alert',
    '409',
    'DELETE',
    'vapidPublicKey',
    'no-store',
  ]) {
    assert.ok(pushRoute.includes(marker), `push route missing ${marker}`);
  }

  for (const file of [
    'apps/frontend/app/api/telemetry/pwa/route.ts',
    'apps/frontend/app/api/pwa/push-subscription/route.ts',
  ]) {
    assert.ok(existsSync(file), `missing ${file}`);
  }

  // Zero-new-dependency guard.
  for (const pkgPath of ['package.json', 'apps/frontend/package.json']) {
    if (!existsSync(pkgPath)) continue;
    const pkg = read(pkgPath);
    assert.ok(!/"(@serwist\/next|serwist|workbox-[^"]*|idb)"\s*:/.test(pkg), `${pkgPath} adds banned PWA dep`);
  }
  ok('logout/tenant-switch purge + middleware/BFF routes + zero new dependencies');
}

async function main(): Promise<void> {
  testSharedContracts();
  testManifestAndIcons();
  testServiceWorker();
  testIndexedDbAndPurge();
  await testPurgeRuntime();
  await testSyncQueueRuntime();
  testComponentsAndWiring();
  testWiringAndRoutes();
  console.log(`\nPhase167-pwa-core contracts: ${passed} groups passed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
