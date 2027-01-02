// SSOT Phase 171 §4 — Push permission & VAPID subscription adapter
// Canonical: packages/notifications/src/infrastructure/push-permission.adapter.ts
// - NEVER calls Notification.requestPermission() automatically; it is only
//   invoked by an explicit user gesture after PushConsentSheet consent.
// - Detects LINE LIFF WebView where Web Push is unavailable and falls back to
//   in-app stream (never flips StateBoundary to ERROR).
// - VAPID public key comes from server config (never hardcoded).
import type { NotificationPersona } from '../domain/notification.types';

export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface BrowserPushSubscriptionJSON {
  endpoint: string;
  keys?: { p256dh?: string; auth?: string };
  expirationTime?: number | null;
}

export interface PushPermissionAdapter {
  isSupported(): boolean;
  isLiffWebView(): boolean;
  getPermission(): PushPermissionState;
  /** Only call after explicit user consent (user gesture). */
  requestPermission(): Promise<PushPermissionState>;
  registerServiceWorker(): Promise<ServiceWorkerRegistration | null>;
  subscribeVapid(vapidPublicKey: string): Promise<BrowserPushSubscriptionJSON | null>;
  currentSubscription(): Promise<BrowserPushSubscriptionJSON | null>;
  unsubscribeCurrent(): Promise<boolean>;
  deviceId(): string;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = typeof atob === 'function' ? atob(base64) : '';
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function detectLiffWebView(userAgent?: string): boolean {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string' ? navigator.userAgent : '');
  return /\bLine\/\d/i.test(ua) || /LIFF/i.test(ua);
}

export function subscriptionToJson(sub: PushSubscription): BrowserPushSubscriptionJSON {
  const json = sub.toJSON ? sub.toJSON() : {};
  return {
    endpoint: json.endpoint ?? sub.endpoint,
    keys: json.keys
      ? { p256dh: json.keys.p256dh, auth: json.keys.auth }
      : undefined,
    expirationTime: json.expirationTime ?? null,
  };
}

export function isValidSubscriptionJson(input: BrowserPushSubscriptionJSON | null): input is BrowserPushSubscriptionJSON & {
  keys: { p256dh: string; auth: string };
} {
  return Boolean(
    input &&
      typeof input.endpoint === 'string' &&
      input.endpoint.startsWith('https://') &&
      input.keys &&
      typeof input.keys.p256dh === 'string' &&
      input.keys.p256dh.length > 0 &&
      typeof input.keys.auth === 'string' &&
      input.keys.auth.length > 0,
  );
}

export function createPushPermissionAdapter(options: {
  userAgent?: string;
  persona?: NotificationPersona;
  deviceIdFactory?: () => string;
} = {}): PushPermissionAdapter {
  const ua = options.userAgent;
  let cachedDeviceId: string | null = null;

  function isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  return {
    isSupported,
    isLiffWebView: () => detectLiffWebView(ua),

    getPermission(): PushPermissionState {
      if (!isSupported()) return detectLiffWebView(ua) ? 'unsupported' : 'unsupported';
      const permission = typeof Notification !== 'undefined' ? Notification.permission : 'default';
      if (permission === 'granted' || permission === 'denied' || permission === 'default') {
        return permission;
      }
      return 'default';
    },

    async requestPermission(): Promise<PushPermissionState> {
      if (!isSupported()) return 'unsupported';
      if (typeof Notification === 'undefined') return 'unsupported';
      // Explicit user-gesture invocation only — this module never calls this
      // function on module load or mount.
      const result = await Notification.requestPermission();
      return result === 'granted' || result === 'denied' || result === 'default'
        ? result
        : 'default';
    },

    async registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
      try {
        return await navigator.serviceWorker.ready;
      } catch {
        return null;
      }
    },

    async subscribeVapid(vapidPublicKey: string): Promise<BrowserPushSubscriptionJSON | null> {
      if (!isSupported() || !vapidPublicKey) return null;
      try {
        const registration = await this.registerServiceWorker();
        if (!registration || !('pushManager' in registration)) return null;
        const existing = await registration.pushManager.getSubscription();
        if (existing) return subscriptionToJson(existing);
        const subscribed = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
        return subscriptionToJson(subscribed);
      } catch {
        // Permission denied / push service unavailable: fallback to in-app feed.
        return null;
      }
    },

    async currentSubscription(): Promise<BrowserPushSubscriptionJSON | null> {
      if (!isSupported()) return null;
      try {
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        return existing ? subscriptionToJson(existing) : null;
      } catch {
        return null;
      }
    },

    async unsubscribeCurrent(): Promise<boolean> {
      if (!isSupported()) return false;
      try {
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        if (!existing) return true;
        return await existing.unsubscribe();
      } catch {
        return false;
      }
    },

    deviceId(): string {
      if (cachedDeviceId) return cachedDeviceId;
      if (options.deviceIdFactory) {
        cachedDeviceId = options.deviceIdFactory();
        return cachedDeviceId;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          const existing = localStorage.getItem('omni-apex-device-id');
          if (existing) {
            cachedDeviceId = existing;
            return existing;
          }
          const created = `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
          localStorage.setItem('omni-apex-device-id', created);
          cachedDeviceId = created;
          return created;
        }
      } catch {
        // private mode
      }
      cachedDeviceId = 'device-unknown';
      return cachedDeviceId;
    },
  };
}
