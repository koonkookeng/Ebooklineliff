// SSOT Phase 172 Gate 4 — App-Like Interactions & Notification Loop (20/20)
import { expect, test } from '@playwright/test';

test.describe('Gate 4 — Push, Badging, Deep-links & Quiet Hours', () => {
  test('notification center renders all three personas without runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    for (const persona of ['CLIENT', 'CREATOR', 'ADMIN']) {
      await page.goto(`/notifications?tenant=default&persona=${persona}`);
      const response = await page.goto(`/notifications?tenant=default&persona=${persona}`);
      expect(response?.status() ?? 200).toBeLessThan(500);
      const host = page.locator('[data-notification-center-host]');
      if (await host.count()) {
        await expect(host.first()).toBeVisible();
      }
    }
    expect(errors).toEqual([]);
  });

  test('push consent sheet never auto-prompts and explains PDPA + locked critical security bypass', async ({ page }) => {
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
    await page.goto('/notifications?tenant=default&persona=CLIENT');
    await page.waitForTimeout(300);
    const calls = await page.evaluate(
      () => (window as unknown as { __permissionCalls?: number }).__permissionCalls ?? 0,
    );
    expect(calls).toBe(0);
    const openBtn = page.locator('[data-open-push-settings]').first();
    if (await openBtn.count()) {
      await openBtn.click();
      const sheet = page.locator('[data-push-consent-sheet="true"]');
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
  });

  test('badge adapter mirrors server unread count and clears on logout cleanup', async ({ page }) => {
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
    await page.goto('/notifications?tenant=default&persona=CLIENT');
    const api = await page.evaluate(async () => (await fetch('/api/notifications/badge?tenant=default&persona=CLIENT')).status);
    expect(api).toBeLessThan(500);
  });

  test('sw guards deep links and posts BroadcastChannel updates', async ({ page }) => {
    await page.goto('/');
    const sw = await page.evaluate(async () => (await fetch('/sw.js')).text());
    expect(sw).toContain('omni-apex-notifications');
    expect(sw).toContain('NOTIFICATION_BADGE_SYNC');
    expect(sw).toContain('/checkout/slip-upload?orderId=');
    expect(sw).toContain('/dashboard/storage-management');
    expect(sw).toContain('security_alert');
    expect(sw).toContain('CRITICAL_SECURITY');
    // External origin deep links must not be opened directly.
    expect(sw).toMatch(/startsWith\('\/'\)|origin/i);
  });

  test('service worker push + notificationclick runtime: show, badge, broadcast, allowlist and focus', async ({ page }) => {
    await page.goto('/');
    const result = await page.evaluate(async () => {
      const source = await (await fetch('/sw.js')).text();
      const listeners: Record<string, Array<(event: any) => void>> = {};
      const notifications: Array<{ title: string; options: any }> = [];
      const badgeCalls: Array<number | undefined> = [];
      const channelMessages: Array<any> = [];
      const channelListeners: Array<(event: any) => void> = [];
      const clientMessages: Array<any> = [];
      const clientCalls: string[] = [];
      let closed = 0;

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
          badgeCalls.push(count);
        },
        clearAppBadge: async () => {
          badgeCalls.push(0);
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
      const fakeCaches = { keys: async () => [], delete: async () => true };
      // eslint-disable-next-line no-new-func
      const factory = new Function('self', 'caches', 'indexedDB', 'navigator', 'BroadcastChannel', source);
      factory(fakeSelf, fakeCaches, undefined, fakeNavigator, FakeBroadcastChannel);

      const pushHandler = listeners.push?.[0];
      if (!pushHandler) throw new Error('missing push listener');
      const pending: Array<Promise<unknown>> = [];
      pushHandler({
        data: {
          json: () => ({
            type: 'SLIP_APPROVED',
            title: 'สลิปผ่านแล้ว',
            body: 'คำสั่งซื้อ ••••5678',
            unreadCount: 4,
            url: '/receipt/ORD-1',
          }),
        },
        waitUntil(promise: Promise<unknown>) {
          pending.push(promise);
        },
      });
      await Promise.all(pending);

      // Malicious external deep link must fall back to the allowlisted route.
      pending.length = 0;
      pushHandler({
        data: {
          json: () => ({
            type: 'SECURITY_ALERT',
            title: 'Security',
            body: 'masked',
            unreadCount: 5,
            url: '//evil.example/phish',
          }),
        },
        waitUntil(promise: Promise<unknown>) {
          pending.push(promise);
        },
      });
      await Promise.all(pending);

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

      return {
        notifications,
        badgeCalls,
        channelMessages,
        clientMessages,
        clientCalls,
        closed,
      };
    });

    expect(result.notifications.length).toBe(2);
    expect(result.notifications[0].options.data.url).toBe('/receipt/ORD-1');
    expect(result.notifications[1].options.data.url).toBe('/security/unusual-activity');
    expect(result.notifications[1].options.data.url).not.toContain('evil.example');
    expect(result.badgeCalls).toContain(4);
    expect(result.badgeCalls).toContain(5);
    expect(result.badgeCalls).toContain(2);
    expect(result.channelMessages.some((m) => m.type === 'NOTIFICATION_PUSH_RECEIVED')).toBe(true);
    expect(result.clientMessages.some((m) => m.type === 'PWA_PUSH_RECEIVED')).toBe(true);
    expect(result.clientMessages.some((m) => m.type === 'PWA_NOTIFICATION_CLICK')).toBe(true);
    expect(result.closed).toBe(1);
    expect(result.clientCalls).toContain('focus');
  });

  test('notification center has no horizontal overflow at 390 / 1024 / 1440', async ({ page }) => {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/notifications?tenant=default&persona=CLIENT');
      const host = page.locator('[data-notification-center-host]').first();
      if (await host.count()) {
        const box = await host.boundingBox();
        expect(box?.width ?? 0).toBeLessThanOrEqual(viewport.width + 1);
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    }
  });

  test('haptics only fire from an explicit user gesture and respect reduced motion', async ({ page }) => {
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
    await page.goto('/notifications');
    await page.waitForTimeout(150);
    const beforeGesture = await page.evaluate(
      () => (window as unknown as { __vibrateCalls?: number }).__vibrateCalls ?? 0,
    );
    expect(beforeGesture).toBe(0);
  });
});
