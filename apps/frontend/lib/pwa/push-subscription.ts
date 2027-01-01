// SSOT Phase 167 D12/D19 — Web Push subscription + topic consent + badging
// Canonical: apps/frontend/lib/pwa/push-subscription.ts
// - NEVER calls Notification.requestPermission() on page load; only inside
//   subscribeToPwaPush() which is invoked from an explicit user gesture.
// - Enforces per-persona topic allow-list and the mandatory `security_alert`
//   critical topic.
// - Syncs subscription metadata to the BFF + local `push_meta` store.
// - Uses native PushManager + App Badging API (zero new deps).
'use client';

import {
  PWA_PUSH_SUBSCRIPTION_ENDPOINT,
  PushSubscriptionPayloadSchema,
  PushSubscriptionMetaSchema,
  topicsForPersona,
  buildPwaContextHeaders,
  PUSH_CRITICAL_TOPIC,
  type PwaPersona,
  type PushSubscriptionMeta,
  type PushTopic,
} from '@repo/shared';
import { newIdempotencyKey } from '../context-headers';
import { deletePushMeta, getPushMeta, savePushMeta } from './pwa-idb';
import { trackPwaEvent } from './telemetry';

export type PushSupportState = 'unsupported' | 'default' | 'granted' | 'denied';

export class PushSubscriptionError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'PushSubscriptionError';
    this.code = code;
  }
}

interface NavigatorWithBadge {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

function notifyPushStateChange(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event('pwa-push-state-change'));
  } catch {
    // event dispatch best-effort
  }
}

const SW_READY_TIMEOUT_MS = 1500;

/** Never hang logout/purge on `navigator.serviceWorker.ready` if no worker exists. */
function serviceWorkerReadyWithTimeout(
  timeoutMs = SW_READY_TIMEOUT_MS,
): Promise<ServiceWorkerRegistration> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.reject(new Error('serviceWorker unavailable'));
  }
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('serviceWorker timeout')), timeoutMs);
    }),
  ]);
}

export function isPwaPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export function getPushSupportState(): PushSupportState {
  if (!isPwaPushSupported()) return 'unsupported';
  const permission = getNotificationPermission();
  if (permission === 'granted') return 'granted';
  if (permission === 'denied') return 'denied';
  return 'default';
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = typeof atob === 'function' ? atob(base64) : '';
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export async function resolveVapidPublicKey(): Promise<string | null> {
  const envKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '').trim();
  if (envKey) return envKey;
  try {
    const res = await fetch(PWA_PUSH_SUBSCRIPTION_ENDPOINT, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { vapidPublicKey?: unknown } | null;
    return typeof data?.vapidPublicKey === 'string' && data.vapidPublicKey.trim()
      ? data.vapidPublicKey.trim()
      : null;
  } catch {
    return null;
  }
}

function subscriptionToPayload(
  subscription: PushSubscription,
  tenantId: string,
  persona: PwaPersona,
  topics: PushTopic[],
) {
  const json = subscription.toJSON() as {
    endpoint?: string;
    expirationTime?: number | null;
    keys?: { p256dh?: string; auth?: string };
  };
  return PushSubscriptionPayloadSchema.parse({
    endpoint: json.endpoint ?? subscription.endpoint,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
    expirationTime: json.expirationTime ?? null,
    tenantId,
    persona,
    topics: topics.length > 0 ? topics : [PUSH_CRITICAL_TOPIC],
  });
}

export function buildPushRequestHeaders(persona: PwaPersona, idempotencyKey = newIdempotencyKey()): Record<string, string> {
  return {
    'content-type': 'application/json',
    accept: 'application/json',
    ...buildPwaContextHeaders({ persona, idempotencyKey }),
  };
}

async function sendSubscriptionToBff(
  payload: ReturnType<typeof subscriptionToPayload>,
  method: 'POST' | 'PUT' = 'POST',
): Promise<void> {
  const res = await fetch(PWA_PUSH_SUBSCRIPTION_ENDPOINT, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: buildPushRequestHeaders(payload.persona),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new PushSubscriptionError('backend_rejected', `Push subscription rejected (${res.status})`);
  }
}

export interface SubscribePushInput {
  tenantId: string;
  persona: PwaPersona;
  topics?: readonly string[];
}

export interface SubscribePushResult {
  subscription: PushSubscription;
  meta: PushSubscriptionMeta;
  topics: PushTopic[];
}

/**
 * Explicit user-gesture consent flow. Requests browser permission once, then
 * subscribes and syncs with the BFF + local IndexedDB `push_meta`.
 */
export async function subscribeToPwaPush(input: SubscribePushInput): Promise<SubscribePushResult> {
  if (!isPwaPushSupported()) {
    throw new PushSubscriptionError('unsupported', 'อุปกรณ์นี้ไม่รองรับการแจ้งเตือนแบบ Push');
  }
  const topics = topicsForPersona(input.persona, input.topics ?? []);
  if (getNotificationPermission() === 'default') {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new PushSubscriptionError('permission_denied', 'ผู้ใช้ยังไม่ได้อนุญาตการแจ้งเตือน');
    }
  }
  if (getNotificationPermission() === 'denied') {
    throw new PushSubscriptionError('permission_denied', 'การแจ้งเตือนถูกปิดในเบราว์เซอร์');
  }
  const registration = await serviceWorkerReadyWithTimeout();
  if (!registration.pushManager) {
    throw new PushSubscriptionError('unsupported', 'ไม่พบ Push Manager');
  }
  const vapidKey = await resolveVapidPublicKey();
  let subscription = await registration.pushManager.getSubscription();
  if (vapidKey) {
    const applicationServerKey = urlBase64ToUint8Array(vapidKey);
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }
  } else if (!subscription) {
    throw new PushSubscriptionError('vapid_unavailable', 'ยังไม่ได้ตั้งค่า VAPID public key บนเซิร์ฟเวอร์');
  }
  const payload = subscriptionToPayload(subscription, input.tenantId, input.persona, topics);
  await sendSubscriptionToBff(payload, 'POST');
  const meta = PushSubscriptionMetaSchema.parse({
    endpoint: payload.endpoint,
    tenantId: input.tenantId,
    persona: input.persona,
    topics,
    updatedAt: Date.now(),
  });
  await savePushMeta(meta);
  notifyPushStateChange();
  trackPwaEvent({
    event: 'push_opt_in',
    tenantId: input.tenantId,
    persona: input.persona,
    data: { topics: topics.length, critical: true },
  });
  return { subscription, meta, topics };
}

export interface UpdatePushTopicsInput {
  tenantId: string;
  persona: PwaPersona;
  topics: readonly string[];
}

/** Update topic consent for an existing subscription (security_alert forced on). */
export async function updatePushTopics(input: UpdatePushTopicsInput): Promise<PushSubscriptionMeta | null> {
  const topics = topicsForPersona(input.persona, input.topics);
  if (!isPwaPushSupported()) return null;
  const registration = await serviceWorkerReadyWithTimeout();
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return null;
  const payload = subscriptionToPayload(subscription, input.tenantId, input.persona, topics);
  await sendSubscriptionToBff(payload, 'PUT');
  const meta = PushSubscriptionMetaSchema.parse({
    endpoint: payload.endpoint,
    tenantId: input.tenantId,
    persona: input.persona,
    topics,
    updatedAt: Date.now(),
  });
  await savePushMeta(meta);
  notifyPushStateChange();
  return meta;
}

/** Unsubscribe from Web Push, delete the backend record and clear app badge. */
export async function unsubscribePwaPush(options: { notifyBackend?: boolean; persona?: PwaPersona } = {}): Promise<boolean> {
  const notifyBackend = options.notifyBackend ?? true;
  let unsubscribed = false;
  let endpoint: string | null = null;
  try {
    if (isPwaPushSupported()) {
      const registration = await serviceWorkerReadyWithTimeout();
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        endpoint = subscription.endpoint;
        unsubscribed = await subscription.unsubscribe().catch(() => false);
      }
    }
  } catch {
    // best-effort teardown
  }
  if (notifyBackend && endpoint) {
    try {
      const headers = buildPushRequestHeaders(options.persona ?? 'CLIENT');
      await fetch(`${PWA_PUSH_SUBSCRIPTION_ENDPOINT}?endpoint=${encodeURIComponent(endpoint)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        cache: 'no-store',
        headers,
      });
    } catch {
      // offline logout: backend cleanup is retried server-side on next login
    }
  }
  await deletePushMeta().catch(() => undefined);
  await clearAppBadge();
  notifyPushStateChange();
  if (unsubscribed || endpoint) {
    trackPwaEvent({ event: 'push_opt_out', persona: options.persona });
  }
  return unsubscribed;
}

export async function getPushSubscriptionStatus(): Promise<{
  support: PushSupportState;
  subscribed: boolean;
  meta: PushSubscriptionMeta | null;
}> {
  const support = getPushSupportState();
  const meta = await getPushMeta().catch(() => null);
  if (!isPwaPushSupported() || support !== 'granted') {
    return { support, subscribed: false, meta };
  }
  try {
    const registration = await serviceWorkerReadyWithTimeout();
    const subscription = await registration.pushManager.getSubscription();
    return { support, subscribed: Boolean(subscription), meta };
  } catch {
    return { support, subscribed: false, meta };
  }
}

/** Update the OS app badge (D12). count <= 0 clears the badge. */
export async function syncAppBadge(unreadCount: number): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as unknown as NavigatorWithBadge;
  const count = Number.isFinite(unreadCount) ? Math.max(0, Math.floor(unreadCount)) : 0;
  try {
    if (count <= 0) {
      await nav.clearAppBadge?.();
    } else {
      await nav.setAppBadge?.(count);
    }
  } catch {
    // Badging API unsupported / permission denied
  }
}

export async function clearAppBadge(): Promise<void> {
  await syncAppBadge(0);
}
