/**
 * SSOT Phase 171 — Unified Web Push, Badging & Notification Center contracts.
 * Run: node node_modules/tsx/dist/cli.mjs scripts/test-phase171-notification-orchestration-contracts.ts
 * Covers: 4-layer packages/notifications, payload/preference schemas, deep-link
 * allowlist, masking, quiet hours + locked criticalSecurityBypass, cursor
 * pagination/mark-read/badge sync, offline outbox same X-Idempotency-Key,
 * push subscribe/rotate/revoke/logout cleanup, BroadcastChannel sync,
 * BFF routes + 6 headers + no-store, shared /notifications integration with
 * Phase 024 stats/logs preserved, SW push/click/broadcast markers.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import {
  NOTIFICATION_CATEGORY_LABELS,
  NOTIFICATION_CONTEXT_HEADER_NAMES,
  NOTIFICATION_DEEP_LINK_ALLOWLIST,
  NOTIFICATION_CATEGORIES,
  PERSONA_NOTIFICATION_TABS,
  buildNotificationHeaders,
  hasAllNotificationContextHeaders,
  isAllowedDeepLink,
  isCriticalSecurityNotification,
  maskNotificationBody,
  type NotificationFeedItem,
  type NotificationPreferenceDTO,
  type NotificationPreferenceUpdate,
} from '../packages/notifications/src/domain/notification.types';
import {
  DEFAULT_QUIET_HOURS,
  isWithinQuietHours,
  normalizeTimeZone,
  quietHoursStatusLabel,
  shouldDeliverPush,
} from '../packages/notifications/src/domain/quiet-hours.policy';
import {
  NotificationFeedPageSchema,
  NotificationPreferenceSchema,
  NotificationPreferenceUpdateSchema,
  PushSubscriptionInputSchema,
} from '../packages/notifications/src/domain/push-subscription.schema';
import {
  createNotificationApiClient,
  type NotificationApiClient,
} from '../packages/notifications/src/infrastructure/notification.api';
import { createBadgeAdapter } from '../packages/notifications/src/infrastructure/badge.adapter';
import { createBroadcastAdapter, NOTIFICATION_BROADCAST_CHANNEL } from '../packages/notifications/src/infrastructure/broadcast-channel.adapter';
import {
  createMemoryNotificationOutbox,
  NOTIFICATION_OUTBOX_DB,
} from '../packages/notifications/src/infrastructure/notification-outbox';
import {
  createPushPermissionAdapter,
  detectLiffWebView,
  isValidSubscriptionJson,
  urlBase64ToUint8Array,
  type PushPermissionAdapter,
} from '../packages/notifications/src/infrastructure/push-permission.adapter';
import { createNotificationCenterService } from '../packages/notifications/src/application/notification-center.service';
import { isSharedPersonaRoute, personaRouteOwner } from '../apps/frontend/lib/persona-routes';
import { purgePwaUserData } from '../apps/frontend/lib/pwa/cache-purge';
import { createPushLifecycleService } from '../packages/notifications/src/application/push-lifecycle.service';
import {
  createConsentQuietHoursService,
  enforceCriticalSecurityBypass,
} from '../packages/notifications/src/application/consent-quiet-hours.service';

let passed = 0;
function ok(label: string): void {
  passed += 1;
  console.log(`  ✓ ${label}`);
}
function read(path: string): string {
  const candidates = [path, `apps/frontend/${path}`, `packages/notifications/${path}`];
  const full = candidates.find((candidate) => existsSync(candidate));
  assert.ok(full, `missing ${path}`);
  return readFileSync(full, 'utf8');
}

const NOTIFICATION_FILES = [
  'packages/notifications/package.json',
  'packages/notifications/tsconfig.json',
  'packages/notifications/src/index.ts',
  'packages/notifications/src/domain/notification.types.ts',
  'packages/notifications/src/domain/quiet-hours.policy.ts',
  'packages/notifications/src/domain/push-subscription.schema.ts',
  'packages/notifications/src/application/notification-center.service.ts',
  'packages/notifications/src/application/push-lifecycle.service.ts',
  'packages/notifications/src/application/consent-quiet-hours.service.ts',
  'packages/notifications/src/infrastructure/notification.api.ts',
  'packages/notifications/src/infrastructure/push-permission.adapter.ts',
  'packages/notifications/src/infrastructure/badge.adapter.ts',
  'packages/notifications/src/infrastructure/broadcast-channel.adapter.ts',
  'packages/notifications/src/infrastructure/notification-outbox.ts',
  'packages/notifications/src/presentation/NotificationCenterView.tsx',
  'packages/notifications/src/presentation/NotificationTabs.tsx',
  'packages/notifications/src/presentation/NotificationItemCard.tsx',
  'packages/notifications/src/presentation/PushConsentSheet.tsx',
  'packages/notifications/src/presentation/NotificationBellPopover.tsx',
];

function testStructureAndDomain(): void {
  for (const file of NOTIFICATION_FILES) assert.ok(existsSync(file), `missing ${file}`);
  const pkg = JSON.parse(read('packages/notifications/package.json'));
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  assert.deepEqual(Object.keys(deps), ['zod']);
  assert.equal(deps.zod, '^3.23.8');

  assert.deepEqual([...NOTIFICATION_CATEGORIES], ['ALL', 'ORDERS_LEARNING', 'FINANCE_SLIP', 'SYSTEM_SECURITY']);
  for (const persona of ['CLIENT', 'CREATOR', 'ADMIN'] as const) {
    assert.deepEqual([...PERSONA_NOTIFICATION_TABS[persona]], [
      'ALL',
      'ORDERS_LEARNING',
      'FINANCE_SLIP',
      'SYSTEM_SECURITY',
    ]);
    for (const category of NOTIFICATION_CATEGORIES) {
      assert.ok(NOTIFICATION_CATEGORY_LABELS[category][persona.toLowerCase() as 'client' | 'creator' | 'admin']);
    }
  }
  assert.deepEqual([...NOTIFICATION_CONTEXT_HEADER_NAMES], [
    'X-Persona-Type',
    'X-2FA-Verified',
    'X-Locale',
    'X-Currency',
    'X-Country',
    'X-Idempotency-Key',
  ]);
  const headers = buildNotificationHeaders({
    persona: 'ADMIN',
    idempotencyKey: 'idem-171',
    twoFactorVerified: true,
  });
  assert.equal(headers['X-Persona-Type'], 'ADMIN');
  assert.equal(headers['X-2FA-Verified'], 'true');
  assert.equal(headers['X-Idempotency-Key'], 'idem-171');
  assert.equal(hasAllNotificationContextHeaders(headers), true);

  for (const link of [
    '/library',
    '/receipt/abc',
    '/checkout/slip-upload?orderId=1',
    '/dashboard/storage-management',
    '/finance/slip-review',
    '/notifications',
  ]) {
    assert.equal(isAllowedDeepLink(link), true, link);
  }
  for (const link of ['https://evil.example', '//evil.example/path', 'javascript:alert(1)', '/unknown-route', '', 'relative']) {
    assert.equal(isAllowedDeepLink(link), false, link);
  }
  assert.ok(NOTIFICATION_DEEP_LINK_ALLOWLIST.includes('/notifications'));

  const masked = maskNotificationBody({
    title: 'Order update',
    body: 'ส่งถึง somchai@example.com โทร 0812345678',
    email: 'somchai@example.com',
    phone: '0812345678',
  });
  assert.ok(!masked.bodyMasked.includes('somchai@example.com'));
  assert.ok(!masked.bodyMasked.includes('0812345678'));
  assert.ok(masked.bodyMasked.includes('@example.com'));
  assert.ok(masked.bodyMasked.endsWith('5678'));

  assert.equal(isCriticalSecurityNotification({ severity: 'CRITICAL_SECURITY' }), true);
  assert.equal(isCriticalSecurityNotification({ topic: 'CIRCUIT_BREAKER_OPEN' }), true);
  assert.equal(isCriticalSecurityNotification({ topic: 'security_alert' }), true);
  assert.equal(isCriticalSecurityNotification({ severity: 'INFO', topic: 'new_order' }), false);

  assert.equal(
    NotificationFeedPageSchema.parse({
      items: [
        {
          id: 'n1',
          tenantId: 'default',
          persona: 'CLIENT',
          category: 'FINANCE_SLIP',
          severity: 'HIGH',
          title: 'สลิปไม่ผ่าน',
          bodyMasked: '••••',
          deepLink: '/checkout/slip-upload?orderId=1',
          traceId: 'trace-1',
          readAt: null,
          createdAt: new Date().toISOString(),
        },
      ],
      nextCursor: 'cursor-2',
      unreadBadgeCount: 1,
    }).unreadBadgeCount,
    1,
  );
  const pref = NotificationPreferenceSchema.parse({
    pushEnabled: true,
    quietHours: DEFAULT_QUIET_HOURS,
    categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: false },
    criticalSecurityBypass: true,
    serverUnreadBadgeCount: 3,
  });
  assert.equal(pref.criticalSecurityBypass, true);
  assert.equal(
    NotificationPreferenceSchema.safeParse({ ...pref, criticalSecurityBypass: false }).success,
    false,
  );
  assert.equal(
    NotificationPreferenceUpdateSchema.safeParse({
      pushEnabled: true,
      quietHours: DEFAULT_QUIET_HOURS,
      categories: pref.categories,
      criticalSecurityBypass: false,
    }).success,
    false,
  );
  assert.equal(
    PushSubscriptionInputSchema.safeParse({
      endpoint: 'https://push.example/sub',
      keys: { p256dh: 'key', auth: 'auth' },
      tenantId: 'default',
      persona: 'CLIENT',
      deviceId: 'device-1',
    }).success,
    true,
  );
  assert.equal(
    PushSubscriptionInputSchema.safeParse({
      endpoint: 'http://insecure.example/sub',
      keys: { p256dh: 'key', auth: 'auth' },
      tenantId: 'default',
      persona: 'CLIENT',
      deviceId: 'device-1',
    }).success,
    false,
  );
  ok('4-layer notification files, taxonomy, schemas, headers, deep-link allowlist & masking');
}

function testQuietHours(): void {
  assert.equal(normalizeTimeZone('Asia/Bangkok'), 'Asia/Bangkok');
  assert.equal(normalizeTimeZone('Not/AZone'), 'Asia/Bangkok');
  const quiet = { enabled: true, startTime: '22:00', endTime: '07:00', timezone: 'Asia/Bangkok' };
  // 23:30 Bangkok = 16:30 UTC
  const night = new Date('2027-01-02T16:30:00.000Z');
  const noon = new Date('2027-01-02T05:00:00.000Z');
  assert.equal(isWithinQuietHours(quiet, night), true);
  assert.equal(isWithinQuietHours(quiet, noon), false);
  assert.equal(isWithinQuietHours({ ...quiet, enabled: false }, night), false);
  const daytime = { enabled: true, startTime: '09:00', endTime: '17:00', timezone: 'Asia/Bangkok' };
  assert.equal(isWithinQuietHours(daytime, noon), true);
  assert.equal(isWithinQuietHours(daytime, night), false);

  const suppressed = shouldDeliverPush({
    quietHours: quiet,
    categoryEnabled: true,
    severity: 'INFO',
    topic: 'new_order',
    at: night,
  });
  assert.equal(suppressed.deliver, false);
  assert.equal(suppressed.suppressedBy, 'QUIET_HOURS');
  assert.equal(suppressed.criticalBypass, false);

  const critical = shouldDeliverPush({
    quietHours: quiet,
    categoryEnabled: false,
    severity: 'CRITICAL_SECURITY',
    topic: 'CIRCUIT_BREAKER_OPEN',
    at: night,
  });
  assert.equal(critical.deliver, true);
  assert.equal(critical.criticalBypass, true);

  const optedOut = shouldDeliverPush({
    quietHours: { ...quiet, enabled: false },
    categoryEnabled: false,
    severity: 'INFO',
    topic: 'new_order',
  });
  assert.equal(optedOut.deliver, false);
  assert.equal(optedOut.suppressedBy, 'CATEGORY_OPT_OUT');

  assert.ok(quietHoursStatusLabel(quiet, night).includes('Critical Security'));
  assert.ok(quietHoursStatusLabel({ ...quiet, enabled: false }).includes('ปิด'));
  ok('Quiet Hours timezone/window evaluation + Critical Security bypass');
}

async function testApiAndBadgeAndBroadcast(): Promise<void> {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const body =
      String(url).includes('/preferences')
        ? {
            pushEnabled: true,
            quietHours: DEFAULT_QUIET_HOURS,
            categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: true },
            criticalSecurityBypass: true,
            serverUnreadBadgeCount: 2,
          }
        : String(url).includes('/feed')
          ? { items: [], nextCursor: null, unreadBadgeCount: 2 }
          : String(url).includes('/subscriptions/current')
            ? { revoked: true }
            : String(url).includes('/subscriptions')
              ? {
                  id: 'sub-1',
                  endpoint: 'https://push.example/sub',
                  keys: { p256dh: 'k', auth: 'a' },
                  tenantId: 'default',
                  persona: 'CLIENT',
                  deviceId: 'device-1',
                }
              : { unreadBadgeCount: 2 };
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json', 'x-trace-id': 'trace-notif' },
    });
  }) as typeof fetch;

  const api = createNotificationApiClient({
    persona: 'CLIENT',
    tenantId: 'default',
    deviceId: 'device-1',
    fetchImpl: fakeFetch,
  });
  const feed = await api.fetchFeed({ category: 'FINANCE_SLIP', cursor: 'abc', limit: 10 });
  assert.equal(feed.ok, true);
  assert.equal(feed.data?.unreadBadgeCount, 2);
  const firstUrl = calls[0].url;
  assert.ok(firstUrl.includes('/api/notifications/feed?'));
  assert.ok(firstUrl.includes('cursor=abc'));
  assert.ok(firstUrl.includes('category=FINANCE_SLIP'));
  const feedHeaders = new Headers(calls[0].init.headers);
  for (const header of NOTIFICATION_CONTEXT_HEADER_NAMES) {
    assert.ok(feedHeaders.get(header), `missing ${header}`);
  }
  assert.equal(calls[0].init.cache, 'no-store');

  const pref = await api.updatePreferences(
    {
      pushEnabled: true,
      quietHours: DEFAULT_QUIET_HOURS,
      categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: true },
      criticalSecurityBypass: true,
    },
    'idem-pref',
  );
  assert.equal(pref.ok, true);
  const prefCall = calls[calls.length - 1];
  const prefHeaders = new Headers(prefCall.init.headers);
  assert.equal(prefHeaders.get('X-Idempotency-Key'), 'idem-pref');
  const prefBody = JSON.parse(String(prefCall.init.body));
  assert.equal(prefBody.criticalSecurityBypass, true);

  // Badge adapter mirrors ONLY server values and guards unsupported navigators.
  let badgeSet = -1;
  let badgeCleared = 0;
  const badge = createBadgeAdapter({
    setAppBadge: async (count?: number) => {
      badgeSet = count ?? 0;
    },
    clearAppBadge: async () => {
      badgeCleared += 1;
    },
  });
  await badge.syncFromServer(7);
  assert.equal(badgeSet, 7);
  await badge.syncFromServer(0);
  assert.equal(badgeCleared, 1);
  assert.equal(await badge.syncFromServer(-5), true);
  assert.equal(
    await createBadgeAdapter({}).syncFromServer(3),
    false,
  );

  // BroadcastChannel adapter publishes/subscribes.
  const fakeChannel = class FakeBroadcastChannel {
    static channels: FakeBroadcastChannel[] = [];
    listeners: Array<(e: { data: unknown }) => void> = [];
    constructor(public name: string) {
      FakeBroadcastChannel.channels.push(this);
    }
    addEventListener(_type: string, listener: (e: { data: unknown }) => void) {
      this.listeners.push(listener);
    }
    postMessage(data: unknown) {
      for (const peer of FakeBroadcastChannel.channels) {
        if (peer === this) continue;
        if (peer.name !== this.name) continue;
        for (const listener of peer.listeners) listener({ data });
      }
    }
    close() {
      this.listeners = [];
    }
  } as unknown as typeof BroadcastChannel;

  assert.equal(NOTIFICATION_BROADCAST_CHANNEL, 'omni-apex-notifications');
  const sender = createBroadcastAdapter('omni-apex-notifications', fakeChannel);
  const receiver = createBroadcastAdapter('omni-apex-notifications', fakeChannel);
  const received: unknown[] = [];
  receiver.subscribe((message) => received.push(message));
  sender.publish({ type: 'NOTIFICATION_BADGE_SYNC', unreadBadgeCount: 5 });
  assert.equal(received.length, 1);
  assert.deepEqual(received[0], { type: 'NOTIFICATION_BADGE_SYNC', unreadBadgeCount: 5 });

  // Push permission adapter never auto-prompts.
  let promptCalls = 0;
  const fakeGlobal = globalThis as unknown as { Notification?: unknown };
  const priorNotification = fakeGlobal.Notification;
  fakeGlobal.Notification = {
    permission: 'default',
    requestPermission: async () => {
      promptCalls += 1;
      return 'granted';
    },
  };
  const adapter = createPushPermissionAdapter({ persona: 'CLIENT' });
  // In Node (no window/serviceWorker/PushManager) it reports unsupported and
  // still never calls requestPermission automatically.
  assert.equal(adapter.getPermission(), 'unsupported');
  assert.equal(promptCalls, 0);
  const liffAdapter = createPushPermissionAdapter({
    userAgent: 'Mozilla/5.0 Line/14.0.0 LIFF',
  });
  assert.equal(detectLiffWebView('Mozilla/5.0 Line/14.0.0'), true);
  assert.equal(liffAdapter.isLiffWebView(), true);
  if (priorNotification === undefined) delete fakeGlobal.Notification;
  else fakeGlobal.Notification = priorNotification;

  assert.equal(urlBase64ToUint8Array('AQID').length, 3);
  assert.equal(isValidSubscriptionJson({ endpoint: 'https://push.example/x', keys: { p256dh: 'k', auth: 'a' } }), true);
  assert.equal(isValidSubscriptionJson({ endpoint: 'https://push.example/x' }), false);
  assert.equal(
    isValidSubscriptionJson({ endpoint: 'http://push.example/x', keys: { p256dh: 'k', auth: 'a' } }),
    false,
  );
  ok('REST client 6 headers/no-store, server badge, BroadcastChannel + permission adapter');
}

function makeItem(id: string, overrides: Partial<NotificationFeedItem> = {}): NotificationFeedItem {
  return {
    id,
    tenantId: 'default',
    persona: 'CLIENT',
    category: 'ORDERS_LEARNING',
    severity: 'INFO',
    title: `Item ${id}`,
    bodyMasked: 'masked',
    deepLink: '/library',
    traceId: `trace-${id}`,
    readAt: null,
    createdAt: '2027-01-02T00:00:00.000Z',
    ...overrides,
  };
}

async function testCenterServiceAndOutbox(): Promise<void> {
  assert.equal(NOTIFICATION_OUTBOX_DB, 'omni-apex-notifications-v1');
  const pageCalls: Array<{ cursor?: string | null; category?: string }> = [];
  const readCalls: Array<{ id: string; key: string }> = [];
  const fakeApi = {
    persona: 'CLIENT',
    tenantId: 'default',
    buildHeaders: () => buildNotificationHeaders({ persona: 'CLIENT', idempotencyKey: 'k' }),
    fetchFeed: async (input: { cursor?: string | null; category?: string } = {}) => {
      pageCalls.push(input);
      if (!input.cursor) {
        return {
          ok: true,
          status: 200,
          traceId: 't1',
          data: {
            items: [makeItem('n1'), makeItem('n2')],
            nextCursor: 'cursor-2',
            unreadBadgeCount: 2,
          },
        };
      }
      return {
        ok: true,
        status: 200,
        traceId: 't2',
        data: {
          items: [makeItem('n2'), makeItem('n3')],
          nextCursor: null,
          unreadBadgeCount: 3,
        },
      };
    },
    getBadge: async () => ({ ok: true, status: 200, traceId: null, data: { unreadBadgeCount: 4 } }),
    markRead: async (id: string, key: string) => {
      readCalls.push({ id, key });
      return {
        ok: true,
        status: 200,
        traceId: null,
        data: { id, readAt: new Date().toISOString(), unreadBadgeCount: 1 },
      };
    },
    markAllRead: async () => ({
      ok: true,
      status: 200,
      traceId: null,
      data: { unreadBadgeCount: 0 },
    }),
    getPreferences: async () => ({
      ok: false,
      status: 500,
      traceId: null,
      data: null,
      error: 'unused',
    }),
    updatePreferences: async () => ({ ok: false, status: 500, traceId: null, data: null }),
    getVapidPublicKey: async () => ({ ok: false, status: 500, traceId: null, data: null }),
    registerSubscription: async () => ({ ok: false, status: 500, traceId: null, data: null }),
    deleteCurrentSubscription: async () => ({
      ok: true,
      status: 200,
      traceId: 'trace-del',
      data: { revoked: true },
    }),
  } as unknown as NotificationApiClient;

  const badgeCounts: number[] = [];
  const broadcasts: unknown[] = [];
  const outbox = createMemoryNotificationOutbox();
  let online = false;
  const service = createNotificationCenterService({
    api: fakeApi,
    persona: 'CLIENT',
    tenantId: 'default',
    badge: {
      set: async () => true,
      clear: async () => true,
      syncFromServer: async (count) => {
        badgeCounts.push(count);
        return true;
      },
    },
    broadcast: {
      publish: (message) => broadcasts.push(message),
      subscribe: () => () => {},
      close: () => {},
    },
    outbox,
    isOnline: () => online,
  });
  const states: number[] = [];
  const unsub = service.subscribeState((state) => states.push(state.items.length));
  assert.equal(states.length, 0);

  const loaded = await service.load('FINANCE_SLIP');
  assert.equal(loaded.items.length, 2);
  assert.equal(loaded.nextCursor, 'cursor-2');
  assert.deepEqual(pageCalls[0], { category: 'FINANCE_SLIP', limit: 20 });
  assert.equal(badgeCounts[0], 2);
  assert.ok(broadcasts.some((m) => (m as { type: string }).type === 'NOTIFICATION_BADGE_SYNC'));

  const more = await service.loadMore();
  assert.equal(more.items.length, 3);
  assert.deepEqual(more.items.map((i) => i.id), ['n1', 'n2', 'n3']);
  assert.equal(pageCalls[1].cursor, 'cursor-2');
  assert.equal(more.nextCursor, null);

  // Offline mark-read enqueues with original key and replays with SAME key.
  const queued = await service.markRead('n1', 'idem-offline-1');
  assert.equal(queued.queued, true);
  assert.equal(service.getState().items.find((i) => i.id === 'n1')?.readAt !== null, true);
  const pending = await outbox.list('default', 'CLIENT');
  assert.equal(pending.length, 1);
  assert.equal(pending[0].idempotencyKey, 'idem-offline-1');

  online = true;
  const replayed = await service.replayOutbox();
  assert.deepEqual(replayed, { replayed: 1, failed: 0 });
  assert.equal(readCalls.length, 1);
  assert.equal(readCalls[0].id, 'n1');
  assert.equal(readCalls[0].key, 'idem-offline-1');
  assert.equal((await outbox.list('default', 'CLIENT')).length, 0);

  service.handleBroadcast({ type: 'NOTIFICATION_BADGE_SYNC', unreadBadgeCount: 9, source: 'other-tab' });
  assert.equal(service.getState().unreadBadgeCount, 9);
  service.handleBroadcast({ type: 'NOTIFICATION_LOGOUT_CLEANUP' });
  assert.equal(service.getState().items.length, 0);
  service.handleBroadcast({ type: 'NOTIFICATION_BADGE_SYNC', unreadBadgeCount: 3, source: 'CLIENT' });
  assert.equal(service.getState().unreadBadgeCount, 0, 'logout cleared count and own broadcast must not loop');

  // Multi-tab same-persona sync: other tabId applies, own/legacy same-source ignored.
  const tabA = createNotificationCenterService({
    api: fakeApi,
    persona: 'CLIENT',
    tenantId: 'default',
    tabId: 'tab-a',
  });
  const tabB = createNotificationCenterService({
    api: fakeApi,
    persona: 'CLIENT',
    tenantId: 'default',
    tabId: 'tab-b',
  });
  tabB.handleBroadcast({
    type: 'NOTIFICATION_BADGE_SYNC',
    unreadBadgeCount: 8,
    source: 'CLIENT',
    tabId: 'tab-a',
  });
  assert.equal(tabB.getState().unreadBadgeCount, 8, 'same-persona other tab must sync');
  tabA.handleBroadcast({
    type: 'NOTIFICATION_BADGE_SYNC',
    unreadBadgeCount: 2,
    source: 'CLIENT',
    tabId: 'tab-a',
  });
  assert.equal(tabA.getState().unreadBadgeCount, 0, 'own tabId broadcast must not loop');
  tabA.handleBroadcast({
    type: 'NOTIFICATION_BADGE_SYNC',
    unreadBadgeCount: 2,
    source: 'CLIENT',
  });
  assert.equal(tabA.getState().unreadBadgeCount, 0, 'legacy same-source no-tabId still ignored');
  service.resetForTenant('tenant-b');
  assert.equal(service.getState().tenantId, 'tenant-b');
  assert.equal(service.getState().items.length, 0);

  online = true;
  const marked = await service.markRead('n2', 'idem-online');
  assert.equal(marked.queued, false);
  const allRead = await service.markAllRead('idem-all');
  assert.equal(allRead.queued, false);

  // Consent/preferences service locks criticalSecurityBypass true and re-syncs on 409.
  const enforced = enforceCriticalSecurityBypass({
    pushEnabled: true,
    quietHours: DEFAULT_QUIET_HOURS,
    categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: false },
    criticalSecurityBypass: true,
  });
  assert.equal(enforced.criticalSecurityBypass, true);
  let prefUpdateBody: Record<string, unknown> | null = null;
  let conflictMode = false;
  const prefApi = {
    ...fakeApi,
    getPreferences: async () => ({
      ok: true,
      status: 200,
      traceId: 'trace-pref-load',
      data: {
        pushEnabled: true,
        quietHours: DEFAULT_QUIET_HOURS,
        categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: true },
        criticalSecurityBypass: true,
        serverUnreadBadgeCount: 5,
      } satisfies NotificationPreferenceDTO,
    }),
    updatePreferences: async (update: NotificationPreferenceUpdate) => {
      prefUpdateBody = update as unknown as Record<string, unknown>;
      if (conflictMode) {
        return { ok: false, status: 409, traceId: 'trace-conflict', data: null, error: 'CONFLICT' };
      }
      return {
        ok: true,
        status: 200,
        traceId: 'trace-pref-save',
        data: { ...update, serverUnreadBadgeCount: 5 },
      };
    },
  } as unknown as NotificationApiClient;
  const consent = createConsentQuietHoursService(prefApi);
  const loadedPrefs = await consent.load();
  assert.equal(loadedPrefs.ok, true);
  assert.equal(loadedPrefs.preferences?.serverUnreadBadgeCount, 5);
  const saved = await consent.update({
    pushEnabled: true,
    quietHours: DEFAULT_QUIET_HOURS,
    categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: false },
    criticalSecurityBypass: true,
  });
  assert.equal(saved.ok, true);
  assert.equal(prefUpdateBody?.criticalSecurityBypass, true);
  conflictMode = true;
  const conflict = await consent.update({
    pushEnabled: false,
    quietHours: DEFAULT_QUIET_HOURS,
    categories: { ORDERS_LEARNING: true, FINANCE_SLIP: true, SYSTEM_SECURITY: true },
    criticalSecurityBypass: true,
  });
  assert.equal(conflict.ok, false);
  assert.equal(conflict.conflict, true);
  assert.ok(conflict.reSynced);

  unsub();
  ok('cursor pagination, outbox same idempotency key, broadcast sync, tenant reset + preferences conflict re-sync');
}

async function testPushLifecycle(): Promise<void> {
  let permission: 'default' | 'granted' | 'denied' = 'default';
  let requestCalls = 0;
  let unsubscribed = 0;
  let badgeCleared = 0;
  const registered: Array<{ endpoint: string; key: string }> = [];
  let deleted = 0;
  const permissions: PushPermissionAdapter = {
    isSupported: () => true,
    isLiffWebView: () => false,
    getPermission: () => permission,
    requestPermission: async () => {
      requestCalls += 1;
      permission = 'granted';
      return permission;
    },
    registerServiceWorker: async () => null,
    subscribeVapid: async () => ({
      endpoint: 'https://push.example/new',
      keys: { p256dh: 'p', auth: 'a' },
      expirationTime: null,
    }),
    currentSubscription: async () => ({
      endpoint: 'https://push.example/old',
      keys: { p256dh: 'p', auth: 'a' },
      expirationTime: null,
    }),
    unsubscribeCurrent: async () => {
      unsubscribed += 1;
      return true;
    },
    deviceId: () => 'device-1',
  };
  const lifecycleApi = {
    getVapidPublicKey: async () => ({
      ok: true,
      status: 200,
      traceId: null,
      data: { vapidPublicKey: 'BPublicKey' },
    }),
    registerSubscription: async (sub: { endpoint: string }, key: string) => {
      registered.push({ endpoint: sub.endpoint, key });
      return { ok: true, status: 200, traceId: 'trace-sub', data: { ...sub, id: 'sub-1', keys: { p256dh: 'p', auth: 'a' }, tenantId: 'default', persona: 'CLIENT', deviceId: 'device-1' } };
    },
    deleteCurrentSubscription: async () => {
      deleted += 1;
      return { ok: true, status: 200, traceId: 'trace-del', data: { revoked: true } };
    },
  } as unknown as NotificationApiClient;
  let purgeReason = '';
  let swMessage: unknown = null;
  let keyCounter = 0;
  const lifecycle = createPushLifecycleService({
    api: lifecycleApi,
    permissions,
    persona: 'CLIENT',
    tenantId: 'default',
    badge: {
      set: async () => true,
      clear: async () => {
        badgeCleared += 1;
        return true;
      },
      syncFromServer: async () => true,
    },
    idempotencyKeyFactory: () => `idem-lifecycle-${++keyCounter}`,
    purgeLocalCaches: async (reason) => {
      purgeReason = reason;
    },
    postToServiceWorker: (message) => {
      swMessage = message;
    },
  });

  // No consent → no prompt, no subscription.
  const noConsent = await lifecycle.subscribe({ consentGranted: false });
  assert.equal(noConsent.status, 'FAILED');
  assert.equal(noConsent.error, 'CONSENT_REQUIRED');
  assert.equal(requestCalls, 0);

  const subscribed = await lifecycle.subscribe({ consentGranted: true });
  assert.equal(subscribed.status, 'SUBSCRIBED');
  assert.equal(requestCalls, 1);
  assert.equal(registered.length, 1);
  assert.equal(registered[0].key, 'idem-lifecycle-1');

  const rotated = await lifecycle.rotate();
  assert.equal(rotated.status, 'SUBSCRIBED');
  assert.equal(registered.length, 2);
  assert.equal(registered[1].key, 'idem-lifecycle-2');

  const revoked = await lifecycle.revoke();
  assert.equal(revoked.revoked, true);
  assert.equal(unsubscribed >= 1, true);

  const cleanup = await lifecycle.logoutCleanup('logout');
  assert.equal(cleanup.serverRevoked, true);
  assert.equal(cleanup.browserUnsubscribed, true);
  assert.equal(cleanup.badgeCleared, true);
  assert.equal(purgeReason, 'logout');
  assert.equal((swMessage as { type?: string } | null)?.type, 'PWA_LOGOUT_CLEANUP');
  assert.equal(deleted >= 2, true);

  // LIFF fallback must not flip to ERROR or prompt.
  const liffLifecycle = createPushLifecycleService({
    api: lifecycleApi,
    permissions: { ...permissions, isLiffWebView: () => true },
    persona: 'CLIENT',
    tenantId: 'default',
  });
  const fallback = await liffLifecycle.subscribe({ consentGranted: true });
  assert.equal(fallback.status, 'UNSUPPORTED_FALLBACK');
  ok('push lifecycle subscribe/rotate/revoke/logout cleanup + LIFF fallback + consent gate');
}

function testRoutesAndIntegration(): void {
  const routes: Array<{ file: string; methods: string[]; mutation: boolean }> = [
    { file: 'apps/frontend/app/api/notifications/feed/route.ts', methods: ['GET'], mutation: false },
    { file: 'apps/frontend/app/api/notifications/badge/route.ts', methods: ['GET'], mutation: false },
    { file: 'apps/frontend/app/api/notifications/config/route.ts', methods: ['GET'], mutation: false },
    { file: 'apps/frontend/app/api/notifications/preferences/route.ts', methods: ['GET', 'PATCH'], mutation: true },
    { file: 'apps/frontend/app/api/notifications/subscriptions/route.ts', methods: ['POST'], mutation: true },
    { file: 'apps/frontend/app/api/notifications/subscriptions/current/route.ts', methods: ['DELETE'], mutation: true },
    { file: 'apps/frontend/app/api/notifications/[id]/read/route.ts', methods: ['POST'], mutation: true },
    { file: 'apps/frontend/app/api/notifications/read-all/route.ts', methods: ['POST'], mutation: true },
  ];
  for (const route of routes) {
    const source = read(route.file);
    assert.ok(source.includes("dynamic = 'force-dynamic'"), `${route.file} force-dynamic`);
    for (const method of route.methods) {
      assert.ok(source.includes(`export async function ${method}`), `${route.file} missing ${method}`);
    }
    if (route.mutation) {
      assert.ok(source.includes('requireMutationContextHeaders'), `${route.file} missing 6 header guard`);
    }
  }
  const shared = read('apps/frontend/app/api/notifications/_shared.ts');
  assert.ok(shared.includes("'Cache-Control': 'no-store, max-age=0'"));
  for (const header of NOTIFICATION_CONTEXT_HEADER_NAMES) {
    assert.ok(shared.includes(header), `shared missing ${header}`);
  }
  const prefRoute = read('apps/frontend/app/api/notifications/preferences/route.ts');
  assert.ok(prefRoute.includes('criticalSecurityBypass = true'));

  // Shared /notifications ownership: all personas allowed (no fixed owner).
  assert.equal(isSharedPersonaRoute('/notifications'), true);
  assert.equal(isSharedPersonaRoute('/notifications/preferences'), true);
  assert.equal(isSharedPersonaRoute('/admin'), false);
  assert.equal(personaRouteOwner('/notifications'), null);
  assert.equal(personaRouteOwner('/admin'), 'ADMIN');
  const adminShell = read('apps/frontend/components/app-shell/AdminGroupRouteShell.tsx');
  assert.ok(adminShell.includes('isSharedPersonaRoute'));
  assert.ok(adminShell.includes('PersonaMainTemplate'));
  const adminLayout = read('apps/frontend/app/(admin)/layout.tsx');
  assert.ok(adminLayout.includes('AdminGroupRouteShell'));
  for (const marker of ['TenantShellProvider', 'StepUpAuthProvider', 'AdminHqShell', 'dynamic = \'force-dynamic\'']) {
    assert.ok(adminLayout.includes(marker), `admin layout missing ${marker}`);
  }

  // Shared page preserves Phase 024 stats/logs and integrates new center.
  const page = read('apps/frontend/app/(admin)/notifications/page.tsx');
  assert.ok(page.includes('/api/v1/admin/notifications/stats'));
  assert.ok(page.includes('/api/v1/admin/notifications/logs'));
  assert.ok(page.includes('NotificationCenterView'));
  assert.ok(page.includes("'LIFF_INIT'") || page.includes('MSG_INIT'));
  assert.ok(page.includes('data-notification-center-host'));
  assert.ok(page.includes('const isAdmin = persona ==='));
  assert.ok(page.includes('if (!isAdmin) return;'));
  assert.ok(page.includes('if (!isAdmin) {'));
  const centerView = read('packages/notifications/src/presentation/NotificationCenterView.tsx');
  for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
    assert.ok(centerView.includes(state), `NotificationCenterView missing state ${state}`);
  }
  assert.ok(centerView.includes('safe-area-inset-bottom'));
  assert.ok(centerView.includes('overscroll-behavior: contain'));
  assert.ok(centerView.includes('D4AF37'));
  assert.ok(centerView.includes('NotificationTabs'));
  assert.ok(centerView.includes('PushConsentSheet'));

  const consentSheet = read('packages/notifications/src/presentation/PushConsentSheet.tsx');
  assert.ok(consentSheet.includes('criticalSecurityBypass: true'));
  assert.ok(consentSheet.includes('data-critical-security-bypass-locked'));
  assert.ok(consentSheet.includes('PDPA'));
  assert.ok(consentSheet.includes('QUIET_HOURS_TIME_PATTERN'));

  const bell = read('packages/notifications/src/presentation/NotificationBellPopover.tsx');
  assert.ok(bell.includes('/notifications'));
  assert.ok(bell.includes("'NOTIFICATION_BADGE_SYNC'"));
  const templates = read('apps/frontend/components/main-template/PersonaMainTemplates.tsx');
  assert.ok(templates.includes('NotificationBellPopover'));
  assert.ok(templates.includes('persona="CLIENT"'));
  assert.ok(templates.includes('persona="CREATOR"'));
  assert.ok(templates.includes('persona="ADMIN"'));

  const apiSource = read('packages/notifications/src/infrastructure/notification.api.ts');
  assert.ok(apiSource.includes("cache: 'no-store'"));
  assert.ok(!/localStorage\.setItem\(.+token|indexedDB/i.test(apiSource));

  const permissionSrc = read('packages/notifications/src/infrastructure/push-permission.adapter.ts');
  assert.ok(permissionSrc.includes('requestPermission()'));
  // Guard: requestPermission only within explicit requestPermission adapter method.
  const requestPermissionMatches = permissionSrc.replace(/\/\/.*$/gm, '').match(/\.requestPermission\(\)/g) ?? [];
  assert.equal(requestPermissionMatches.length, 1);

  // Logout cleanup wired in cache-purge.
  const purge = read('apps/frontend/lib/pwa/cache-purge.ts');
  assert.ok(purge.includes('/api/notifications/subscriptions/current'));
  assert.ok(purge.includes('PWA_LOGOUT_CLEANUP'));
  assert.ok(purge.includes('omni-apex-notifications-v1'));
  assert.ok(purge.includes('PWA_CACHE_PURGE_PREFIXES'));

  const sw = read('apps/frontend/public/sw.js');
  for (const marker of [
    'NOTIFICATION_BADGE_SYNC',
    'omni-apex-notifications',
    'PWA_PUSH_RECEIVED',
    'PWA_LOGOUT_CLEANUP',
    'PWA_PUSH_SUBSCRIPTION_CHANGE',
    'notificationclick',
    'pushsubscriptionchange',
    'PWA_BADGE_SYNC',
    'NOTIFICATION_OUTBOX_REPLAY',
    'notification-outbox',
    'pushsubscriptionchange',
    'unreadBadgeCount',
    "addEventListener('push'",
    'showNotification(',
    'openWindow(',
    'client.focus()',
  ]) {
    assert.ok(sw.includes(marker), `SW missing ${marker}`);
  }
  assert.match(sw, /msg\.unreadBadgeCount[\s\S]*msg\.unreadCount/);
  assert.match(sw, /data\.unreadBadgeCount[\s\S]*data\.unreadCount/);
  for (const link of ['/library', '/receipt/', '/checkout/slip-upload?orderId=', '/dashboard/storage-management']) {
    assert.ok(sw.includes(link), `SW missing deep link ${link}`);
  }
  const portal = read('packages/notifications/tsconfig.json');
  assert.ok(portal.includes('declaration'));
  const frontendTs = read('apps/frontend/tsconfig.json');
  assert.ok(frontendTs.includes('@repo/notifications'));
  const nextConfig = read('apps/frontend/next.config.ts');
  assert.ok(nextConfig.includes('@repo/notifications'));
  ok('BFF routes with 6 headers/no-store, shared /notifications integration, logout purge + SW markers');
}

async function testCleanupSequence(): Promise<void> {
  const order: string[] = [];
  const result = await purgePwaUserData('logout', {
    cacheStorage: {
      keys: async () => ['tenant-old', 'static-assets-v1'],
      delete: async (name: string) => {
        order.push(`cache:${name}`);
        return true;
      },
    },
    purgeIdb: async () => {
      order.push('idb');
    },
    clearClientDb: async () => {
      order.push('clientdb');
    },
    purgeTenantDbs: async () => {
      order.push('tenantdb');
    },
    revokeNotifications: async () => {
      order.push('revoke');
      return true;
    },
    unsubscribePush: async () => {
      order.push('unsubscribe');
      return true;
    },
    clearBadge: async () => {
      order.push('badge');
    },
    postToServiceWorker: (message) => {
      const type = (message as { type?: string }).type;
      if (type) order.push(`sw:${type}`);
    },
  });
  assert.deepEqual(order.slice(0, 3), ['revoke', 'unsubscribe', 'badge']);
  assert.ok(order.indexOf('cache:tenant-old') > order.indexOf('badge'), 'cache purge after badge clear');
  assert.ok(order.indexOf('idb') > order.indexOf('cache:tenant-old'), 'idb purge after cache purge');
  assert.equal(order.includes('cache:static-assets-v1'), false);
  assert.equal(result.reason, 'logout');
  assert.equal(result.pushUnsubscribed, true);
  assert.equal(result.badgeCleared, true);
  assert.equal(result.idbPurged, true);
  assert.deepEqual(result.deletedCaches, ['tenant-old']);
  assert.equal(order[order.length - 1], 'sw:PWA_LOGOUT_CLEANUP');
  ok('logout cleanup order: server revoke → unsubscribe → clear badge → cache/IDB purge');
}

async function main(): Promise<void> {
  console.log('Phase 171 — Notification orchestration contracts');
  testStructureAndDomain();
  testQuietHours();
  await testApiAndBadgeAndBroadcast();
  await testCenterServiceAndOutbox();
  await testPushLifecycle();
  testRoutesAndIntegration();
  await testCleanupSequence();
  console.log(`\n✅ Phase 171 contracts passed (${passed} groups)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
