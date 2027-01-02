/**
 * SSOT Phase 167 D8/D12/D13/D18 — Offline PWA Service Worker (vanilla engine)
 * Canonical: apps/frontend/public/sw.js
 * (legacy src/frontend/public/sw.js)
 * - Keeps the Phase 062 budget deviation: hand-rolled cache strategies
 *   instead of any third-party toolkit (zero-new-dep policy).
 * - Phase 168 matrix: CacheFirst `/_next/static/*`, `/icons/*`, fonts;
 *   StaleWhileRevalidate `/api/v1/catalog*`, `/pdp/*`;
 *   NetworkFirst 3s `/api/v1/library*`, `/api/v1/orders*`;
 *   NetworkOnly `/api/v1/cart*`, `/checkout/*`, `/wallet*`, `/receipt/*`,
 *   `/api/v1/finance/*`.
 * - Caching matrix (D8): static CacheFirst; catalog SWR; user data NetworkFirst
 *   (3s timeout); checkout/finance/admin/auth/payments/KYC NetworkOnly.
 * - Reader chunks remain CacheFirst (`ebook-chunks`) with 100 entries / 7d.
 * - Push notifications + notificationclick + app badge + background sync +
 *   logout/tenant-switch cache purge messages. Never caches `tenant-` data for
 *   NetworkOnly finance/identity routes (Zero Stale Financial Data).
 */
'use strict';

const SW_VERSION = 'zene-pwa-v172-1';
const STATIC_CACHE = 'static-assets-v1';
const CATALOG_CACHE = 'tenant-catalog-v1';
const USER_DATA_CACHE = 'tenant-user-data-v1';
const CHUNK_BASE = 'ebook-chunks';
const OFFLINE_PATH = '/offline';
const BULK_PATH = '/api/v1/offline-sync/bulk';
const DEFAULT_ICON = '/icons/icon-192.png';
const DEFAULT_BADGE = '/icons/badge-72.png';
const CHUNK_MAX_ENTRIES = 100;
const CHUNK_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const STATIC_MAX_ENTRIES = 150;
const STATIC_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const CATALOG_MAX_ENTRIES = 80;
const CATALOG_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const USER_DATA_MAX_ENTRIES = 50;
const USER_DATA_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const USER_DATA_TIMEOUT_MS = 3000;
const MAX_MB_PER_TENANT = 150;
const PURGE_PREFIXES = ['tenant-', 'api-'];
// Literal NetworkOnly prefixes (Phase 167/168/170): /admin/, /finance/,
// /api/v1/admin/, /api/v1/finance/, /api/v1/kyc/, /api/v1/clearing/,
// /api/v1/audit/, /api/v1/payout/.
const NETWORK_ONLY_PATTERNS = [
  /^\/checkout(?:\/|$)/,
  /^\/finance(?:\/|$)/,
  /^\/admin(?:\/|$)/,
  /^\/api\/auth(?:\/|$)/,
  /^\/api\/payments(?:\/|$)/,
  /^\/api\/v1\/auth(?:\/|$)/,
  /^\/api\/v1\/payment(?:\/|$)/,
  /^\/api\/v1\/cart(?:\/|$)/,
  /^\/api\/v1\/kyc(?:\/|$)/,
  /^\/api\/v1\/admin(?:\/|$)/,
  /^\/api\/v1\/finance(?:\/|$)/,
  /^\/api\/v1\/payout(?:\/|$)/,
  /^\/api\/v1\/creator\/payout(?:\/|$)/,
  /^\/api\/v1\/affiliate\/payout(?:\/|$)/,
  /^\/api\/pwa\/push-subscription(?:\/|$)/,
  /^\/wallet(?:\/|$)/,
  /^\/receipt(?:s)?(?:\/|$)/,
  /^\/api\/checkout(?:\/|$)/,
  /^\/api\/wallet(?:\/|$)/,
  /^\/api\/receipts(?:\/|$)/,
  /^\/api\/v1\/wallet(?:\/|$)/,
  /^\/api\/v1\/receipts(?:\/|$)/,
  // Phase 170: clearinghouse/receiving-bank/slip/KYC/audit APIs stay NetworkOnly.
  /^\/financial-clearinghouse(?:\/|$)/,
  /^\/api\/v1\/clearing(?:\/|$)/,
  /^\/api\/v1\/audit(?:\/|$)/,
  /^\/api\/v1\/slips(?:\/|$)/,
  // Phase 171/172: every notification API response (feed, badge, preferences,
  // /api/notifications/read-all, /api/notifications/[id]/read,
  // /api/notifications/subscriptions/current) may carry financial/security
  // state and must never be served from CacheStorage.
  /^\/api\/notifications(?:\/|$)/,
];

function tenantOf(url) {
  try {
    const u = new URL(url);
    return u.searchParams.get('tenant') || 'default';
  } catch {
    return 'default';
  }
}

function chunkCacheName(tenant) {
  return `${CHUNK_BASE}-${tenant || 'default'}-v1`;
}

function isNetworkOnlyPath(pathname) {
  return NETWORK_ONLY_PATTERNS.some((re) => re.test(pathname));
}

function isPurgeableCacheName(name) {
  return PURGE_PREFIXES.some((prefix) => name.startsWith(prefix));
}

function isStaticAsset(request, pathname) {
  if (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/fonts/')
  ) {
    return true;
  }
  return (
    request.destination === 'style' ||
    request.destination === 'script' ||
    request.destination === 'font'
  );
}

function isCatalogPath(pathname) {
  return (
    pathname === '/storefront' ||
    pathname === '/catalog' ||
    pathname.startsWith('/catalog/') ||
    pathname.startsWith('/pdp/') ||
    pathname.startsWith('/api/catalog/') ||
    pathname.startsWith('/api/categories/') ||
    pathname.startsWith('/api/v1/catalog') ||
    pathname.startsWith('/api/v1/categories')
  );
}

function isUserDataPath(pathname) {
  return (
    pathname === '/cart' ||
    pathname.startsWith('/cart/') ||
    pathname.startsWith('/api/library/') ||
    pathname.startsWith('/api/orders/') ||
    pathname.startsWith('/api/v1/library') ||
    pathname.startsWith('/api/v1/orders') ||
    pathname.startsWith('/api/v1/cart')
  );
}

// ---------- cache helpers ----------
function stampResponse(response) {
  const headers = new Headers(response.headers);
  headers.set('x-zene-cached-at', String(Date.now()));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function putCache(cache, request, response) {
  if (!response || !response.ok || response.status !== 200) return;
  try {
    await cache.put(request, stampResponse(response.clone()));
  } catch {
    await enforceQuota().catch(() => undefined);
  }
}

async function trimCache(cache, maxEntries, maxAgeMs) {
  try {
    const keys = await cache.keys();
    const now = Date.now();
    const fresh = [];
    for (const req of keys) {
      const res = await cache.match(req);
      const stamped = res ? res.headers.get('x-zene-cached-at') : null;
      const age = stamped ? now - Number(stamped) : 0;
      if (stamped && age > maxAgeMs) {
        await cache.delete(req);
      } else {
        fresh.push({ req, age });
      }
    }
    fresh.sort((a, b) => b.age - a.age);
    while (fresh.length > maxEntries) {
      const evict = fresh.pop();
      if (evict) await cache.delete(evict.req);
    }
  } catch {
    // trimming best-effort
  }
}

async function trimChunkCache(cache) {
  await trimCache(cache, CHUNK_MAX_ENTRIES, CHUNK_MAX_AGE_MS);
}

async function enforceQuota() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage, quota } = await navigator.storage.estimate();
      const cap = MAX_MB_PER_TENANT * 1024 * 1024;
      if (typeof usage === 'number' && typeof quota === 'number' && (usage > cap || usage > quota * 0.9)) {
        const names = await caches.keys();
        for (const name of names) {
          if (name.startsWith(CHUNK_BASE)) await caches.delete(name);
        }
      }
    }
  } catch {
    // quota best-effort
  }
}

// ---------- strategies ----------
async function cacheFirst(event, request, cacheName, maxEntries, maxAgeMs) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) {
    event.waitUntil(trimCache(cache, maxEntries, maxAgeMs));
    return hit;
  }
  try {
    const res = await fetch(request);
    if (res && res.ok) {
      await putCache(cache, request, res);
      event.waitUntil(trimCache(cache, maxEntries, maxAgeMs));
    }
    return res;
  } catch {
    return Response.error();
  }
}

async function cacheFirstChunk(event) {
  const cache = await caches.open(chunkCacheName(tenantOf(event.request.url)));
  const hit = await cache.match(event.request);
  if (hit) {
    event.waitUntil(trimChunkCache(cache));
    return hit;
  }
  try {
    const res = await fetch(event.request);
    if (res && res.ok) {
      await putCache(cache, event.request, res);
      event.waitUntil(trimChunkCache(cache));
    }
    return res;
  } catch {
    return Response.error();
  }
}

async function staleWhileRevalidate(event, request, cacheName, maxEntries, maxAgeMs) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then(async (res) => {
      if (res && res.ok) {
        await putCache(cache, request, res.clone());
        event.waitUntil(trimCache(cache, maxEntries, maxAgeMs));
      }
      return res;
    })
    .catch(() => hit || Response.error());
  if (hit) {
    event.waitUntil(network.then(() => undefined).catch(() => undefined));
    return hit;
  }
  return network;
}

async function networkFirst(event, request, cacheName, maxEntries, maxAgeMs, timeoutMs) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then(async (res) => {
      if (res && res.ok) {
        await putCache(cache, request, res.clone());
        event.waitUntil(trimCache(cache, maxEntries, maxAgeMs));
      }
      return res;
    })
    .catch(() => {
      if (hit) return hit;
      throw new Error('offline');
    });
  if (!hit) {
    try {
      return await network;
    } catch (err) {
      if (request.mode === 'navigate') return offlineFallback(event);
      throw err;
    }
  }
  const timeout = new Promise((resolve) => setTimeout(() => resolve(hit), timeoutMs));
  const winner = await Promise.race([network, timeout]);
  event.waitUntil(network.then(() => undefined).catch(() => undefined));
  return winner;
}

async function offlineFallback(event) {
  try {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(OFFLINE_PATH);
    if (cached) return cached;
    const res = await fetch(OFFLINE_PATH);
    if (res && res.ok) {
      event.waitUntil(putCache(cache, OFFLINE_PATH, res.clone()));
      return res;
    }
  } catch {
    // fall through to inline fallback
  }
  return new Response(
    '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ออฟไลน์</title></head><body style="font-family:sans-serif;background:#0B1220;color:#e2e8f0;padding:24px"><h1>ออฟไลน์</h1><p>ไม่สามารถเชื่อมต่อเครือข่ายได้ กรุณาลองใหม่อีกครั้ง</p><a href="/offline" style="color:#10B981">หน้าออฟไลน์</a></body></html>',
    { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}

async function handleNavigation(event, request) {
  try {
    return await fetch(request);
  } catch {
    try {
      const cached = await caches.match(request);
      if (cached) return cached;
    } catch {
      // cache lookup failed
    }
    return offlineFallback(event);
  }
}

async function bulkWithQueue(event) {
  try {
    return await fetch(event.request.clone());
  } catch {
    try {
      const body = await event.request.clone().json().catch(() => null);
      const clients = await self.clients.matchAll({ includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({ type: 'ZENE_BULK_QUEUED', body });
      }
    } catch {
      // queue handoff best-effort
    }
    return new Response(JSON.stringify({ success: false, queued: true, processedCount: 0, failedIds: [] }), {
      status: 202,
      headers: { 'content-type': 'application/json' },
    });
  }
}

// ---------- lifecycle ----------
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(STATIC_CACHE);
        await Promise.allSettled([
          cache.add(OFFLINE_PATH),
          cache.add('/icons/icon-192.png'),
          cache.add('/icons/icon-512.png'),
          cache.add('/icons/badge-72.png'),
        ]);
      } catch {
        // precache is best-effort
      }
      // Do NOT skipWaiting here (D17): an updated worker must stay waiting so
      // the page can show "พบเวอร์ชันใหม่" and preserve in-progress forms. The
      // message handler below skips waiting only after the user taps update.
      try {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'PWA_INSTALLED', version: SW_VERSION });
      } catch {
        // no clients
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.map((name) => {
          if (
            name === STATIC_CACHE ||
            name === CATALOG_CACHE ||
            name === USER_DATA_CACHE ||
            name.startsWith(CHUNK_BASE) ||
            isPurgeableCacheName(name)
          ) {
            return undefined;
          }
          if (/^(static-assets|tenant-catalog|tenant-user-data)-/.test(name)) return caches.delete(name);
          return undefined;
        }),
      );
      await self.clients.claim().catch(() => undefined);
      try {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'PWA_ACTIVATED', version: SW_VERSION });
      } catch {
        // no clients
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.method === 'POST' && url.pathname.includes(BULK_PATH)) {
    event.respondWith(bulkWithQueue(event));
    return;
  }
  if (request.method !== 'GET') return;
  const pathname = url.pathname;
  if (pathname === '/sw.js') return;

  if (isNetworkOnlyPath(pathname)) {
    event.respondWith(
      fetch(request).catch((err) => {
        if (request.mode === 'navigate') return offlineFallback(event);
        throw err;
      }),
    );
    return;
  }

  if (pathname.includes('/api/reader/chunk') || pathname.includes('/api/v1/reader/retina-chunk')) {
    event.respondWith(cacheFirstChunk(event));
    return;
  }

  if (isStaticAsset(request, pathname)) {
    event.respondWith(cacheFirst(event, request, STATIC_CACHE, STATIC_MAX_ENTRIES, STATIC_MAX_AGE_MS));
    return;
  }

  if (isCatalogPath(pathname)) {
    event.respondWith(
      staleWhileRevalidate(event, request, CATALOG_CACHE, CATALOG_MAX_ENTRIES, CATALOG_MAX_AGE_MS),
    );
    return;
  }

  if (isUserDataPath(pathname)) {
    event.respondWith(
      networkFirst(
        event,
        request,
        USER_DATA_CACHE,
        USER_DATA_MAX_ENTRIES,
        USER_DATA_MAX_AGE_MS,
        USER_DATA_TIMEOUT_MS,
      ),
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(event, request));
  }
});

// ---------- background sync ----------
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-user-progress' || event.tag === 'sync-offline-progress') {
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'ZENE_FLUSH_SYNC_QUEUE' });
      })(),
    );
  }
  // Atomic Phase 065: offline lesson-note outbox drain (BDD-3). The page owns
  // the IndexedDB outbox; the SW fans out and the open LIFF client flushes
  // via POST /api/v1/notes/sync (LWW). No client → browser retries the tag.
  if (event.tag === 'sync-lesson-note') {
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'ZENE_FLUSH_NOTE_QUEUE' });
      })(),
    );
  }
  // Phase 168: IndexedDB progress_queue flush from page (6 context headers).
  if (event.tag === 'progress-sync') {
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'CLIENT_PROGRESS_SYNC' });
      })(),
    );
  }
  // Phase 167: offline_queue replay (6 context headers enforced page-side).
  if (event.tag === 'sync-pwa-offline-queue') {
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'PWA_REPLAY_OFFLINE_QUEUE' });
      })(),
    );
  }
  // Phase 169: resumable chunk upload resume signal (page owns IndexedDB manifest).
  if (event.tag === 'sync-chunk-upload') {
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'CREATOR_CHUNK_UPLOAD_SYNC' });
      })(),
    );
  }
  // Phase 171: notification outbox replay (same X-Idempotency-Key per mutation).
  if (event.tag === 'notification-outbox') {
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'NOTIFICATION_OUTBOX_REPLAY' });
      })(),
    );
  }
});

// ---------- push / notification / badging ----------
// Phase 168 Client PWA trigger matrix (type -> topic + deep link).
const PUSH_TRIGGERS = {
  SLIP_APPROVED: { topic: 'order_status', url: '/library', critical: false },
  SLIP_ACTION_REQUIRED: { topic: 'payment_slip', url: '/checkout/slip-upload', critical: true },
  FLASH_SALE_START: { topic: 'flash_sale', url: '/flash-sale', critical: false },
  LIVE_STARTING: { topic: 'live_session', url: '/live/', critical: false },
  SECURITY_ALERT: { topic: 'security_alert', url: '/security/unusual-activity', critical: true },
};

// Phase 169 Creator / Phase 170 Admin HQ trigger matrices (payloads carry refs only).
const CREATOR_PUSH_TRIGGERS = {
  NEW_ORDER: { topic: 'new_order', url: '/fulfillment', critical: false },
  HLS_READY: { topic: 'hls_ready', url: '/courses/[id]/builder', critical: false },
  PAYOUT_READY: { topic: 'payout_50tawi', url: '/seller/finance', critical: false, requiresStepUp: true },
  LOW_STOCK: { topic: 'low_stock', url: '/inventory', critical: false },
  KYC_APPEAL_RESULT: { topic: 'kyc_appeal', url: '/creator/appeals', critical: true },
};

const ADMIN_PUSH_TRIGGERS = {
  DLQ_CRITICAL: { topic: 'dlq_critical', url: '/dashboard/storage-management', critical: true },
  SLIP_MISMATCH: { topic: 'slip_mismatch', url: '/finance/slip-review', critical: false },
  KYC_SLA_BREACH: { topic: 'kyc_sla_breach', url: '/admin/kyc-queue', critical: false },
  DISPUTE_ESCALATED: { topic: 'dispute_escalated', url: '/dispute', critical: true },
  PDPA_UNMASK_REQUEST: { topic: 'pdpa_unmask', url: '/dashboard/audit-logs', critical: true },
  CIRCUIT_BREAKER_OPEN: { topic: 'security_alert', url: '/admin', critical: true },
};

// Phase 171: deep-link allowlist (mirrors @repo/notifications contract).
// External / protocol-relative / unknown destinations are rejected before
// focus/navigate/openWindow.
const PUSH_DEEP_LINK_ALLOWLIST = [
  '/',
  '/library',
  '/orders',
  '/receipt/',
  '/checkout/slip-upload',
  '/wallet',
  '/flash-sale',
  '/live/',
  '/security/unusual-activity',
  '/profile/kyc',
  '/dispute',
  '/merchant',
  '/merchant/products',
  '/merchant/studio',
  '/fulfillment',
  '/seller/finance',
  '/inventory',
  '/courses/',
  '/creator/appeals',
  '/creator/kyc',
  '/admin',
  '/admin/users',
  '/admin/kyc-queue',
  '/admin/kyc',
  '/admin/finance/clearing',
  '/admin/reconciliation',
  '/finance/receiving-banks',
  '/finance/slip-review',
  '/financial-clearinghouse',
  '/dashboard/audit-logs',
  '/dashboard/storage-management',
  '/notifications',
  '/moderation',
  '/hr-dashboard',
  '/sandbox',
  '/super-admin/tenants',
];

function isAllowedPushDeepLink(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return false;
  if (value.includes('\\') || /[\u0000-\u001f]/.test(value)) return false;
  try {
    const parsed = new URL(value, self.location.origin);
    if (parsed.origin !== self.location.origin) return false;
  } catch {
    return false;
  }
  const pathOnly = value.split('?')[0];
  return PUSH_DEEP_LINK_ALLOWLIST.some((prefix) => {
    if (prefix === '/') return pathOnly === '/';
    return pathOnly === prefix || pathOnly.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`);
  });
}

function resolvePushTrigger(payload) {
  const type = typeof payload.type === 'string' ? payload.type : '';
  const mapping =
    PUSH_TRIGGERS[type] || CREATOR_PUSH_TRIGGERS[type] || ADMIN_PUSH_TRIGGERS[type] || null;
  if (!mapping) return null;
  let url = isAllowedPushDeepLink(payload.url) ? payload.url : mapping.url;
  if (type === 'LIVE_STARTING' && payload.sessionId) {
    url = `/live/${encodeURIComponent(String(payload.sessionId))}`;
  }
  if (type === 'SLIP_APPROVED' && payload.orderId) {
    url = `/receipt/${encodeURIComponent(String(payload.orderId))}`;
  }
  if (type === 'SLIP_ACTION_REQUIRED' && payload.orderId) {
    url = `/checkout/slip-upload?orderId=${encodeURIComponent(String(payload.orderId))}`;
  }
  if (type === 'HLS_READY' && payload.courseId) {
    url = `/courses/${encodeURIComponent(String(payload.courseId))}/builder`;
  }
  if (!isAllowedPushDeepLink(url)) url = mapping.url;
  return { topic: mapping.topic, url, critical: mapping.critical, type };
}

// Phase 171: cross-tab notification sync via BroadcastChannel.
const NOTIFICATION_BC_NAME = 'omni-apex-notifications';
let notificationChannel = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    notificationChannel = new BroadcastChannel(NOTIFICATION_BC_NAME);
    notificationChannel.addEventListener('message', (event) => {
      const msg = event.data || {};
      if (msg.type === 'NOTIFICATION_BADGE_SYNC') {
        const badgeCount =
          typeof msg.unreadBadgeCount === 'number'
            ? msg.unreadBadgeCount
            : typeof msg.unreadCount === 'number'
              ? msg.unreadCount
              : undefined;
        if (typeof badgeCount === 'number') updateAppBadge(badgeCount);
      }
    });
  }
} catch {
  // BroadcastChannel unavailable: badge sync falls back to page polling
}

async function readPushMeta() {
  // Never create an empty DB from the SW before the page defines its stores.
  try {
    if (typeof indexedDB.databases === 'function') {
      const databases = await indexedDB.databases();
      if (!databases.some((entry) => entry.name === 'omni-apex-pwa-db')) return null;
    }
  } catch {
    // indexedDB.databases unsupported: fall through to guarded open
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('omni-apex-pwa-db', 1);
      request.onerror = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('push_meta')) {
          db.close();
          resolve(null);
          return;
        }
        try {
          const tx = db.transaction('push_meta', 'readonly');
          const getReq = tx.objectStore('push_meta').get('current');
          getReq.onsuccess = () => {
            db.close();
            resolve(getReq.result || null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

function updateAppBadge(unreadCount) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.setAppBadge === 'function') {
      if (typeof unreadCount === 'number' && unreadCount > 0) {
        navigator.setAppBadge(unreadCount).catch(() => undefined);
      } else if (typeof unreadCount === 'number') {
        navigator.clearAppBadge?.();
      }
    }
  } catch {
    // Badging API best-effort
  }
}

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let payload = {};
      try {
        if (event.data) {
          payload = event.data.json();
        }
      } catch {
        try {
          const text = event.data ? event.data.text() : '';
          payload = { title: 'Omni-Apex', body: text, tag: 'pwa-message', topic: 'security_alert', url: '/' };
        } catch {
          payload = {};
        }
      }
      const trigger = resolvePushTrigger(payload);
      const topic = trigger
        ? trigger.topic
        : typeof payload.topic === 'string'
          ? payload.topic
          : 'security_alert';
      const meta = await readPushMeta();
      if (
        meta &&
        Array.isArray(meta.topics) &&
        topic !== 'security_alert' &&
        !meta.topics.includes(topic)
      ) {
        return;
      }
      const unreadCount =
        typeof payload.unreadCount === 'number' && Number.isFinite(payload.unreadCount)
          ? Math.max(0, Math.floor(payload.unreadCount))
          : undefined;
      const url = trigger
        ? trigger.url
        : isAllowedPushDeepLink(payload.url)
          ? payload.url
          : '/';
      const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Omni-Apex';
      const tag = typeof payload.tag === 'string' && payload.tag ? payload.tag : `pwa-${topic}`;
      const critical =
        topic === 'security_alert' ||
        Boolean(payload.requireInteraction) ||
        Boolean(trigger && trigger.critical);
      const options = {
        body: typeof payload.body === 'string' ? payload.body : '',
        icon: typeof payload.icon === 'string' && payload.icon ? payload.icon : DEFAULT_ICON,
        badge: typeof payload.badge === 'string' && payload.badge ? payload.badge : DEFAULT_BADGE,
        tag,
        renotify: true,
        requireInteraction: critical,
        data: { url, topic, unreadCount: unreadCount ?? null },
        actions: [
          { action: 'open', title: 'เปิดดู' },
          { action: 'dismiss', title: 'ปิด' },
        ],
      };
      await self.registration.showNotification(title, options);
      updateAppBadge(unreadCount);
      try {
        if (notificationChannel) {
          notificationChannel.postMessage({
            type: 'NOTIFICATION_PUSH_RECEIVED',
            topic,
            tag,
            url,
            unreadCount: unreadCount ?? null,
            type_: payload.type,
          });
        }
      } catch {
        // BroadcastChannel best-effort
      }
      try {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) {
          client.postMessage({
            type: 'PWA_PUSH_RECEIVED',
            payload: { topic, tag, url, unreadCount, type: payload.type },
          });
        }
      } catch {
        // no clients to notify
      }
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  const data = event.notification.data || {};
  const targetPath = isAllowedPushDeepLink(data.url) ? data.url : '/';
  event.waitUntil(
    (async () => {
      let targetUrl = targetPath;
      try {
        targetUrl = new URL(targetPath, self.location.origin).href;
      } catch {
        targetUrl = new URL('/', self.location.origin).href;
      }
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of all) {
        try {
          if (client.url === targetUrl && 'focus' in client) return client.focus();
          if (typeof client.navigate === 'function') {
            const navigated = await client.navigate(targetUrl);
            if (navigated && 'focus' in navigated) return navigated.focus();
          }
          if ('focus' in client) {
            client.postMessage({ type: 'PWA_NOTIFICATION_CLICK', url: targetPath });
            return client.focus();
          }
        } catch {
          // try next client
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    })(),
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) {
          client.postMessage({ type: 'PWA_PUSH_SUBSCRIPTION_CHANGE' });
        }
      } catch {
        // no clients
      }
    })(),
  );
});

// ---------- messages ----------
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting().catch(() => undefined);
    return;
  }
  if (data.type === 'PURGE_PWA_CACHES') {
    event.waitUntil(
      (async () => {
        const names = await caches.keys();
        const deleted = [];
        for (const name of names) {
          if (!isPurgeableCacheName(name)) continue;
          const ok = await caches.delete(name);
          if (ok) deleted.push(name);
        }
        if (event.source && event.source.postMessage) {
          event.source.postMessage({ type: 'PWA_CACHE_PURGED', deleted });
        }
      })(),
    );
    return;
  }
  if (data.type === 'PWA_SYNC_NOW') {
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'PWA_REPLAY_OFFLINE_QUEUE' });
      })(),
    );
  }
  if (data.type === 'PWA_BADGE_SYNC') {
    const pwaBadgeCount =
      typeof data.unreadBadgeCount === 'number'
        ? data.unreadBadgeCount
        : typeof data.unreadCount === 'number'
          ? data.unreadCount
          : undefined;
    updateAppBadge(pwaBadgeCount);
  }
  if (data.type === 'NOTIFICATION_BADGE_SYNC') {
    const notifBadgeCount =
      typeof data.unreadBadgeCount === 'number'
        ? data.unreadBadgeCount
        : typeof data.unreadCount === 'number'
          ? data.unreadCount
          : undefined;
    updateAppBadge(notifBadgeCount);
    try {
      if (notificationChannel) notificationChannel.postMessage(data);
    } catch {
      // broadcast best-effort
    }
  }
  if (data.type === 'PWA_LOGOUT_CLEANUP') {
    event.waitUntil(
      (async () => {
        updateAppBadge(0);
        try {
          if (notificationChannel) notificationChannel.postMessage({ type: 'NOTIFICATION_LOGOUT_CLEANUP' });
        } catch {
          // ignore
        }
      })(),
    );
  }
});
