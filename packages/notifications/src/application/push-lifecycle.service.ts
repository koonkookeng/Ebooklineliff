// SSOT Phase 171 §4 — Push subscription lifecycle orchestration
// Canonical: packages/notifications/src/application/push-lifecycle.service.ts
// - Subscribe (after explicit PDPA consent), rotate, revoke and logout cleanup.
// - Never prompts Notification.requestPermission() on mount; callers must pass
//   `consentGranted: true` from a user gesture.
import type { NotificationPersona } from '../domain/notification.types';
import type { NotificationApiClient } from '../infrastructure/notification.api';
import {
  isValidSubscriptionJson,
  type BrowserPushSubscriptionJSON,
  type PushPermissionAdapter,
} from '../infrastructure/push-permission.adapter';
import type { BadgeAdapter } from '../infrastructure/badge.adapter';

export interface PushLifecycleDeps {
  api: NotificationApiClient;
  permissions: PushPermissionAdapter;
  badge?: BadgeAdapter;
  persona: NotificationPersona;
  tenantId: string;
  deviceId?: string;
  idempotencyKeyFactory?: () => string;
  /** Optional hook to clear notification caches on logout/tenant switch. */
  purgeLocalCaches?: (reason: 'logout' | 'tenant-switch') => Promise<void>;
  postToServiceWorker?: (message: unknown) => void;
}

export interface PushSubscribeResult {
  status: 'SUBSCRIBED' | 'DENIED' | 'UNSUPPORTED_FALLBACK' | 'FAILED';
  endpoint?: string;
  traceId?: string | null;
  error?: string;
}

export interface PushLifecycleService {
  getState(): 'IDLE' | 'SUBSCRIBED' | 'DENIED' | 'UNSUPPORTED_FALLBACK';
  /** Only call after the user explicitly consented in PushConsentSheet. */
  subscribe(input: {
    consentGranted: boolean;
    vapidPublicKey?: string;
    rotatedFrom?: string;
  }): Promise<PushSubscribeResult>;
  /** pushsubscriptionchange handler: rotate endpoint and update backend. */
  rotate(): Promise<PushSubscribeResult>;
  revoke(): Promise<{ revoked: boolean; traceId: string | null }>;
  logoutCleanup(reason?: 'logout' | 'tenant-switch'): Promise<{
    serverRevoked: boolean;
    browserUnsubscribed: boolean;
    badgeCleared: boolean;
  }>;
}

let fallbackCounter = 0;
function defaultKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  fallbackCounter += 1;
  return `push-${Date.now().toString(36)}-${fallbackCounter.toString(36)}`;
}

export function createPushLifecycleService(deps: PushLifecycleDeps): PushLifecycleService {
  const { api, permissions, badge, persona, tenantId } = deps;
  const keyFactory = deps.idempotencyKeyFactory ?? defaultKey;
  let state: PushLifecycleService['getState'] extends () => infer R ? R : never = 'IDLE';

  async function registerWithServer(
    sub: BrowserPushSubscriptionJSON,
    idempotencyKey: string,
    rotatedFrom?: string,
  ): Promise<PushSubscribeResult> {
    if (!isValidSubscriptionJson(sub)) {
      return { status: 'FAILED', error: 'INVALID_SUBSCRIPTION' };
    }
    const res = await api.registerSubscription(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
        expirationTime: sub.expirationTime ?? null,
        tenantId,
        persona,
        deviceId: deps.deviceId ?? permissions.deviceId(),
      },
      idempotencyKey,
    );
    if (!res.ok) {
      return { status: 'FAILED', endpoint: sub.endpoint, traceId: res.traceId, error: res.error };
    }
    state = 'SUBSCRIBED';
    return { status: 'SUBSCRIBED', endpoint: sub.endpoint, traceId: res.traceId };
  }

  return {
    getState() {
      return state;
    },

    async subscribe(input) {
      if (!input.consentGranted) {
        return { status: 'FAILED', error: 'CONSENT_REQUIRED' };
      }
      if (permissions.isLiffWebView() || !permissions.isSupported()) {
        // LINE LIFF WebView: fallback to in-app stream + LINE OA alert.
        state = 'UNSUPPORTED_FALLBACK';
        return { status: 'UNSUPPORTED_FALLBACK' };
      }
      const current = permissions.getPermission();
      let permission = current;
      if (permission !== 'granted') {
        // Explicit user gesture path only.
        permission = await permissions.requestPermission();
      }
      if (permission === 'denied') {
        state = 'DENIED';
        return { status: 'DENIED', error: 'PERMISSION_DENIED' };
      }
      if (permission === 'unsupported') {
        state = 'UNSUPPORTED_FALLBACK';
        return { status: 'UNSUPPORTED_FALLBACK' };
      }
      if (permission !== 'granted') return { status: 'FAILED', error: 'PERMISSION_NOT_GRANTED' };

      let vapidKey = input.vapidPublicKey;
      if (!vapidKey) {
        const config = await api.getVapidPublicKey();
        if (!config.ok || !config.data?.vapidPublicKey) {
          return { status: 'FAILED', traceId: config.traceId, error: 'VAPID_KEY_UNAVAILABLE' };
        }
        vapidKey = config.data.vapidPublicKey;
      }
      const sub = await permissions.subscribeVapid(vapidKey);
      if (!sub) return { status: 'FAILED', error: 'PUSH_SUBSCRIBE_FAILED' };
      return registerWithServer(sub, keyFactory(), input.rotatedFrom);
    },

    async rotate() {
      // Triggered by `pushsubscriptionchange`; re-subscribes and updates backend.
      const permission = permissions.getPermission();
      if (permission !== 'granted' || !permissions.isSupported()) {
        return { status: 'FAILED', error: 'ROTATION_NOT_PERMITTED' };
      }
      const config = await api.getVapidPublicKey();
      if (!config.ok || !config.data?.vapidPublicKey) {
        return { status: 'FAILED', traceId: config.traceId, error: 'VAPID_KEY_UNAVAILABLE' };
      }
      const previous = await permissions.currentSubscription();
      const rotated = await permissions.subscribeVapid(config.data.vapidPublicKey);
      if (!rotated) return { status: 'FAILED', error: 'PUSH_ROTATE_FAILED' };
      return registerWithServer(rotated, keyFactory(), previous?.endpoint);
    },

    async revoke() {
      const key = keyFactory();
      const res = await api.deleteCurrentSubscription(key);
      const browser = await permissions.unsubscribeCurrent().catch(() => false);
      return {
        revoked: Boolean(res.ok && res.data?.revoked) || browser,
        traceId: res.traceId,
      };
    },

    async logoutCleanup(reason = 'logout') {
      // 1) Delete server subscription with X-Idempotency-Key.
      const key = keyFactory();
      let serverRevoked = false;
      try {
        const res = await api.deleteCurrentSubscription(key);
        serverRevoked = res.ok;
      } catch {
        serverRevoked = false;
      }
      // 2) Unsubscribe browser push subscription.
      let browserUnsubscribed = false;
      try {
        browserUnsubscribed = await permissions.unsubscribeCurrent();
      } catch {
        browserUnsubscribed = false;
      }
      // 3) Clear app badge (server-driven count → 0).
      let badgeCleared = false;
      try {
        badgeCleared = badge ? await badge.clear() : false;
      } catch {
        badgeCleared = false;
      }
      // 4) Purge notification caches only for the old user/tenant.
      try {
        await deps.purgeLocalCaches?.(reason);
      } catch {
        // best-effort
      }
      try {
        deps.postToServiceWorker?.({
          type: reason === 'tenant-switch' ? 'NOTIFICATION_TENANT_SWITCH' : 'PWA_LOGOUT_CLEANUP',
        });
      } catch {
        // no SW controller
      }
      state = 'IDLE';
      return { serverRevoked, browserUnsubscribed, badgeCleared };
    },
  };
}
