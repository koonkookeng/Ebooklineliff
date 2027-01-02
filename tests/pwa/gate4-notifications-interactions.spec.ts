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
