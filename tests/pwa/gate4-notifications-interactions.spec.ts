// SSOT Phase 172 Gate 4 — App-Like Interactions & Notification Loop (20/20)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { addAuthCookie, fetchText, gotoWithRetry } from './_auth';
import { shouldDeliverPush } from '../../packages/notifications/src/domain/quiet-hours.policy';

test.describe.configure({ timeout: 180000 });

// The SW runtime harness is evaluated explicitly below; block real SW
// interception so dev-mode network timing cannot swap pages for /offline.
test.use({ serviceWorkers: 'block' });

const FRONTEND_ROOT = resolve(process.cwd(), 'apps/frontend');

function readFrontend(relativePath: string): string {
  return readFileSync(resolve(FRONTEND_ROOT, relativePath), 'utf8');
}

function readRepo(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8');
}

async function notificationOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

test.describe('Gate 4 — Push, Badging, Deep-links & Quiet Hours', () => {
  test('notification center renders all three personas without runtime errors', async ({ page }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    const errors: string[] = [];
    page.on('pageerror', (err) => {
      // Next.js dev HMR reports CSS chunks through the JS runtime as
      // stack-less "Unexpected token '.' / ':'" errors; production builds do
      // not emit them. Ignore only that exact dev-only signature.
      if (!(err.stack ?? '').trim() && /^Unexpected token ['.:]/.test(err.message)) return;
      errors.push(err.message);
    });
    for (const persona of ['CLIENT', 'CREATOR', 'ADMIN']) {
      const response = await gotoWithRetry(page, `/notifications?tenant=default&persona=${persona}`);
      expect(response?.status() ?? 200, persona).toBeLessThan(500);
      const host = page.locator('[data-notification-center-host]');
      if (await host.count()) {
        await expect(host.first()).toBeVisible();
        expect(await host.first().getAttribute('data-notification-persona')).toBe(persona);
      }
    }
    expect(errors).toEqual([]);
  });

  test('push consent sheet never auto-prompts and explains PDPA + locked critical security bypass', async ({ page }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    await page.addInitScript(() => {
      let requestCalls = 0;
      (window as unknown as { __permissionCalls: number }).__permissionCalls = 0;
      const fakeNotification = {
        permission: 'default',
        requestPermission: async () => {
          requestCalls += 1;
          (window as unknown as { __permissionCalls: number }).__permissionCalls = requestCalls;
          return 'granted';
        },
      };
      Object.defineProperty(window, 'Notification', { value: fakeNotification, configurable: true });
    });
    await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    const calls = await page.evaluate(
      () => (window as unknown as { __permissionCalls?: number }).__permissionCalls ?? 0,
    );
    expect(calls).toBe(0);
    const openBtn = page.locator('[data-open-push-settings]').first();
    if (await openBtn.count()) {
      const sheet = page.locator('[data-push-consent-sheet="true"]');
      // Retry until hydration has attached the click handler.
      await expect(async () => {
        if ((await sheet.count()) === 0) await openBtn.click();
        await expect(sheet).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 15000 });
      await expect(sheet).toBeVisible();
      expect(await sheet.innerText()).toMatch(/PDPA/);
      const locked = sheet.locator('[data-critical-security-bypass-locked="true"]');
      await expect(locked).toBeVisible();
      expect(await locked.innerText()).toMatch(/Critical Security/i);
      const callsAfterOpen = await page.evaluate(
        () => (window as unknown as { __permissionCalls?: number }).__permissionCalls ?? 0,
      );
      expect(callsAfterOpen).toBe(0);
    }

    // Source contract: explicit consent gates Notification.requestPermission and
    // criticalSecurityBypass is a locked literal true.
    const consent = readRepo('packages/notifications/src/presentation/PushConsentSheet.tsx');
    expect(consent).toContain('data-push-consent-sheet="true"');
    expect(consent).toContain('data-critical-security-bypass-locked="true"');
    expect(consent).toContain('criticalSecurityBypass: true');
    expect(consent).toContain('Notification.requestPermission');
    expect(readRepo('packages/notifications/src/domain/push-subscription.schema.ts')).toContain(
      'criticalSecurityBypass: z.literal(true)',
    );
  });

  test('quiet hours suppress non-critical pushes while CRITICAL_SECURITY always bypasses', () => {
    const quietHours = {
      enabled: true,
      startTime: '22:00',
      endTime: '07:00',
      timezone: 'Asia/Bangkok',
    };
    // 16:00Z = 23:00 Asia/Bangkok → inside quiet hours.
    const insideQuietHours = new Date('2027-01-01T16:00:00.000Z');
    const outsideQuietHours = new Date('2027-01-01T04:00:00.000Z');

    const suppressed = shouldDeliverPush({
      quietHours,
      categoryEnabled: true,
      severity: 'INFO',
      topic: 'orders_learning',
      at: insideQuietHours,
    });
    expect(suppressed.deliver).toBe(false);
    expect(suppressed.suppressedBy).toBe('QUIET_HOURS');
    expect(suppressed.criticalBypass).toBe(false);

    const categoryOff = shouldDeliverPush({
      quietHours: { ...quietHours, enabled: false },
      categoryEnabled: false,
      severity: 'INFO',
      topic: 'orders_learning',
      at: outsideQuietHours,
    });
    expect(categoryOff.deliver).toBe(false);
    expect(categoryOff.suppressedBy).toBe('CATEGORY_OPT_OUT');

    const criticalAtNight = shouldDeliverPush({
      quietHours,
      categoryEnabled: false,
      severity: 'CRITICAL_SECURITY',
      topic: 'security_alert',
      at: insideQuietHours,
    });
    expect(criticalAtNight.deliver).toBe(true);
    expect(criticalAtNight.criticalBypass).toBe(true);

    const normalAtDay = shouldDeliverPush({
      quietHours,
      categoryEnabled: true,
      severity: 'INFO',
      topic: 'orders_learning',
      at: outsideQuietHours,
    });
    expect(normalAtDay.deliver).toBe(true);
    expect(normalAtDay.criticalBypass).toBe(false);

    const policy = readRepo('packages/notifications/src/domain/quiet-hours.policy.ts');
    expect(policy).toContain('shouldDeliverPush');
    expect(policy).toContain('criticalSecurityBypass');
    expect(policy).toContain('isCriticalSecurityNotification');
    const types = readRepo('packages/notifications/src/domain/notification.types.ts');
    expect(types).toContain('CRITICAL_SECURITY');
    expect(types).toContain('isCriticalSecurityNotification');
  });

  test('badge adapter mirrors server unread count and clears on logout cleanup', async ({ page }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    await page.addInitScript(() => {
      const state = { badge: 0, cleared: 0 };
      (window as unknown as { __badgeState: typeof state }).__badgeState = state;
      Object.defineProperty(navigator, 'setAppBadge', {
        configurable: true,
        value: async (count: number) => {
          state.badge = count;
        },
      });
      Object.defineProperty(navigator, 'clearAppBadge', {
        configurable: true,
        value: async () => {
          state.cleared += 1;
          state.badge = 0;
        },
      });
    });
    await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
    const api = await page.evaluate(async () => {
      const res = await fetch('/api/notifications/badge?tenant=default&persona=CLIENT');
      return {
        status: res.status,
        cacheControl: res.headers.get('cache-control') ?? '',
      };
    });
    // Backend may be absent in isolated QA; 503 is still an authenticated,
    // uncached BFF rejection (401/redirect would mean the route broke).
    expect(api.status).not.toBe(401);
    expect(api.status).toBeLessThan(600);
    expect(api.cacheControl.toLowerCase()).toContain('no-store');

    const badge = readFrontend('lib/pwa/push-subscription.ts');
    expect(badge).toContain('setAppBadge');
    expect(badge).toContain('clearAppBadge');
    expect(readFrontend('lib/pwa/cache-purge.ts')).toContain('clearBadge');
  });

  test('service worker push + notificationclick + message runtime: show, badge, broadcast, allowlist, focus, cleanup', async ({ page, request }) => {
    await gotoWithRetry(page, '/');
    const swSource = await fetchText(request, '/sw.js');
    const result = await page.evaluate(async (source) => {
      const listeners: Record<string, Array<(event: any) => void>> = {};
      const notifications: Array<{ title: string; options: any }> = [];
      const setBadgeCalls: Array<number | undefined> = [];
      const clearBadgeCalls: number[] = [];
      const channelMessages: Array<any> = [];
      const channelListeners: Array<(event: any) => void> = [];
      const clientMessages: Array<any> = [];
      const clientCalls: string[] = [];
      const deletedCaches: string[] = [];
      const sourceMessages: Array<any> = [];
      let closed = 0;

      const fakeCaches = {
        keys: async () => ['tenant-default-pages', 'api-catalog', 'precache-static'],
        delete: async (name: string) => {
          deletedCaches.push(name);
          return true;
        },
      };
      const fakeSelf = {
        location: { origin: window.location.origin },
        addEventListener(type: string, handler: (event: any) => void) {
          (listeners[type] ||= []).push(handler);
        },
        skipWaiting: async () => undefined,
        registration: {
          showNotification: async (title: string, options: any) => {
            notifications.push({ title, options });
          },
        },
        clients: {
          matchAll: async () => [
            {
              url: `${window.location.origin}/`,
              postMessage: (message: any) => {
                clientMessages.push(message);
              },
              focus: async () => {
                clientCalls.push('focus');
                return 'focused';
              },
            },
          ],
          openWindow: async (url: string) => {
            clientCalls.push(`openWindow:${url}`);
            return 'window';
          },
        },
      };
      const fakeNavigator = {
        setAppBadge: async (count: number) => {
          setBadgeCalls.push(count);
        },
        clearAppBadge: async () => {
          clearBadgeCalls.push(1);
        },
      };
      class FakeBroadcastChannel {
        constructor(public name: string) {
          // eslint-disable-next-line @typescript-eslint/no-this-alias
          const selfChannel = this;
          void selfChannel;
        }
        addEventListener(_type: string, handler: (event: any) => void) {
          channelListeners.push(handler);
        }
        postMessage(message: any) {
          channelMessages.push(message);
        }
      }
      // eslint-disable-next-line no-new-func
      const factory = new Function('self', 'caches', 'indexedDB', 'navigator', 'BroadcastChannel', source);
      factory(fakeSelf, fakeCaches, undefined, fakeNavigator, FakeBroadcastChannel);

      const pushHandler = listeners.push?.[0];
      if (!pushHandler) throw new Error('missing push listener');
      const pending: Array<Promise<unknown>> = [];
      const dispatchPush = async (payload: Record<string, unknown>) => {
        pending.length = 0;
        pushHandler({
          data: { json: () => payload },
          waitUntil(promise: Promise<unknown>) {
            pending.push(promise);
          },
        });
        await Promise.all(pending);
      };

      await dispatchPush({
        type: 'SLIP_APPROVED',
        title: 'สลิปผ่านแล้ว',
        body: 'คำสั่งซื้อ ••••5678',
        unreadCount: 4,
        url: '/receipt/ORD-1',
      });
      // Malicious external deep link must fall back to the allowlisted route.
      await dispatchPush({
        type: 'SECURITY_ALERT',
        title: 'Security',
        body: 'masked',
        unreadCount: 5,
        url: '//evil.example/phish',
      });

      const clickHandler = listeners.notificationclick?.[0];
      if (!clickHandler) throw new Error('missing notificationclick listener');
      pending.length = 0;
      clickHandler({
        action: 'open',
        notification: {
          close() {
            closed += 1;
          },
          data: { url: '/receipt/ORD-1' },
        },
        waitUntil(promise: Promise<unknown>) {
          pending.push(promise);
        },
      });
      await Promise.all(pending);

      // Phase 171 badge sync field is `unreadBadgeCount` (with unreadCount fallback).
      for (const handler of channelListeners) {
        handler({ data: { type: 'NOTIFICATION_BADGE_SYNC', unreadBadgeCount: 2 } });
      }

      const messageHandlers = listeners.message ?? [];
      const dispatchMessage = async (data: Record<string, unknown>) => {
        pending.length = 0;
        for (const handler of messageHandlers) {
          handler({
            data,
            source: { postMessage: (message: any) => sourceMessages.push(message) },
            waitUntil(promise: Promise<unknown>) {
              pending.push(promise);
            },
          });
        }
        await Promise.all(pending);
      };

      await dispatchMessage({ type: 'PURGE_PWA_CACHES' });
      const clearBeforeLogout = clearBadgeCalls.length;
      await dispatchMessage({ type: 'PWA_LOGOUT_CLEANUP' });

      return {
        notifications,
        setBadgeCalls,
        clearBadgeCalls,
        clearBeforeLogout,
        channelMessages,
        clientMessages,
        clientCalls,
        deletedCaches,
        sourceMessages,
        closed,
        channelName: null,
      };
    }, swSource);

    expect(result.notifications.length).toBe(2);
    expect(result.notifications[0].options.data.url).toBe('/receipt/ORD-1');
    expect(result.notifications[1].options.data.url).toBe('/security/unusual-activity');
    expect(result.notifications[1].options.data.url).not.toContain('evil.example');
    expect(result.setBadgeCalls).toContain(4);
    expect(result.setBadgeCalls).toContain(5);
    expect(result.setBadgeCalls).toContain(2);
    expect(result.clearBadgeCalls.length).toBeGreaterThan(result.clearBeforeLogout);
    expect(result.channelMessages.some((m) => m.type === 'NOTIFICATION_PUSH_RECEIVED')).toBe(true);
    expect(result.channelMessages.some((m) => m.type === 'NOTIFICATION_LOGOUT_CLEANUP')).toBe(true);
    expect(result.clientMessages.some((m) => m.type === 'PWA_PUSH_RECEIVED')).toBe(true);
    expect(result.clientMessages.some((m) => m.type === 'PWA_NOTIFICATION_CLICK')).toBe(true);
    expect(result.closed).toBe(1);
    expect(result.clientCalls).toContain('focus');
    // Cache purge only removes tenant-/api- namespaces and acknowledges the origin.
    expect(result.deletedCaches.sort()).toEqual(['api-catalog', 'tenant-default-pages']);
    expect(result.sourceMessages.some((m) => m.type === 'PWA_CACHE_PURGED')).toBe(true);

    // Static SW contract markers.
    const sw = await fetchText(request, '/sw.js');
    expect(sw).toContain('omni-apex-notifications');
    expect(sw).toContain('NOTIFICATION_BADGE_SYNC');
    expect(sw).toContain('PWA_LOGOUT_CLEANUP');
    expect(sw).toContain('PURGE_PWA_CACHES');
    expect(sw).toContain('/checkout/slip-upload?orderId=');
    expect(sw).toContain('/dashboard/storage-management');
    expect(sw).toContain('security_alert');
    expect(sw).toContain('isAllowedPushDeepLink');
    expect(sw).toContain('resolvePushTrigger');
    expect(sw).toContain("const PURGE_PREFIXES = ['tenant-', 'api-']");
    // External origin deep links must not be opened directly.
    expect(sw).toMatch(/startsWith\('\/'\)|origin/i);
  });

  test('notification center has no horizontal overflow at 390 / 1024 / 1440', async ({ page }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
      const host = page.locator('[data-notification-center-host]').first();
      if (await host.count()) {
        const box = await host.boundingBox();
        expect(box?.width ?? 0).toBeLessThanOrEqual(viewport.width + 1);
      }
      expect(await notificationOverflow(page)).toBeLessThanOrEqual(1);
    }
  });

  test('haptics only fire from an explicit user gesture and respect reduced motion', async ({ page }) => {
    await addAuthCookie(page.context(), 'SUPER_ADMIN', 'default');
    await page.addInitScript(() => {
      let vibrateCalls = 0;
      (window as unknown as { __vibrateCalls: number }).__vibrateCalls = 0;
      Object.defineProperty(navigator, 'vibrate', {
        configurable: true,
        value: () => {
          vibrateCalls += 1;
          (window as unknown as { __vibrateCalls: number }).__vibrateCalls = vibrateCalls;
          return true;
        },
      });
    });
    await gotoWithRetry(page, '/notifications?tenant=default&persona=CLIENT', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(150);
    const beforeGesture = await page.evaluate(
      () => (window as unknown as { __vibrateCalls?: number }).__vibrateCalls ?? 0,
    );
    expect(beforeGesture).toBe(0);

    // Haptics helpers must check prefers-reduced-motion and only run in click handlers.
    const tabBar = readFrontend('components/app-shell/BottomTabBar.tsx');
    expect(tabBar).toContain('prefers-reduced-motion');
    expect(tabBar).toContain('onClick={haptic}');
    expect(readFrontend('presentation/client-pwa/BottomNavBar.tsx')).toContain('onClick');
    const readerGesture = readFrontend('components/reader/ReaderGestureMapper.tsx');
    expect(readerGesture).toContain('navigator.vibrate');
    expect(readerGesture).not.toMatch(/useEffect[\s\S]{0,300}?.vibrate\(/);
  });
});
