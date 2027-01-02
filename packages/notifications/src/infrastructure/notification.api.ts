// SSOT Phase 171 §2/§4 — Notification REST client (6 headers + idempotency)
// Canonical: packages/notifications/src/infrastructure/notification.api.ts
// - Every mutation sends the six context headers and a stable
//   X-Idempotency-Key (outbox replays reuse the same key).
// - Never caches finance/security payloads in CacheStorage or localStorage.
import {
  buildNotificationHeaders,
  hasAllNotificationContextHeaders,
  type NotificationCategory,
  type NotificationFeedPage,
  type NotificationPersona,
  type NotificationPreferenceDTO,
  type NotificationApiHeaders,
} from '../domain/notification.types';
import {
  NotificationFeedPageSchema,
  NotificationPreferenceSchema,
  PushSubscriptionInputSchema,
  type PushSubscriptionInput,
  type PushSubscriptionRecord,
  type NotificationPreferenceUpdate,
} from '../domain/push-subscription.schema';

export interface NotificationRequestResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  traceId: string | null;
  error?: string;
}

export interface NotificationApiClientOptions {
  persona: NotificationPersona;
  tenantId: string;
  deviceId?: string;
  locale?: string;
  currency?: string;
  country?: string;
  twoFactorVerified?: boolean;
  fetchImpl?: typeof fetch;
  idempotencyKeyFactory?: () => string;
}

let counter = 0;
export function newIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  counter += 1;
  return `notif-${Date.now().toString(36)}-${counter.toString(36)}`;
}

function defaultDeviceId(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem('omni-apex-device-id');
      if (existing) return existing;
      const created = `device-${newIdempotencyKey()}`;
      // Device identifier only — never tokens or PII.
      localStorage.setItem('omni-apex-device-id', created);
      return created;
    }
  } catch {
    // private mode fallback
  }
  return 'device-unknown';
}

function tenantQuery(tenantId: string): string {
  return `tenant=${encodeURIComponent(tenantId)}`;
}

export interface NotificationApiClient {
  readonly persona: NotificationPersona;
  readonly tenantId: string;
  buildHeaders(idempotencyKey: string, twoFactorVerified?: boolean): NotificationApiHeaders;
  fetchFeed(input?: {
    cursor?: string | null;
    category?: NotificationCategory;
    limit?: number;
  }): Promise<NotificationRequestResult<NotificationFeedPage>>;
  getBadge(): Promise<NotificationRequestResult<{ unreadBadgeCount: number }>>;
  markRead(id: string, idempotencyKey: string): Promise<NotificationRequestResult<{ id: string; readAt: string; unreadBadgeCount: number }>>;
  markAllRead(idempotencyKey: string): Promise<NotificationRequestResult<{ unreadBadgeCount: number }>>;
  getPreferences(): Promise<NotificationRequestResult<NotificationPreferenceDTO>>;
  updatePreferences(
    update: NotificationPreferenceUpdate,
    idempotencyKey: string,
    twoFactorVerified?: boolean,
  ): Promise<NotificationRequestResult<NotificationPreferenceDTO>>;
  getVapidPublicKey(): Promise<NotificationRequestResult<{ vapidPublicKey: string }>>;
  registerSubscription(
    subscription: PushSubscriptionInput,
    idempotencyKey: string,
  ): Promise<NotificationRequestResult<PushSubscriptionRecord>>;
  deleteCurrentSubscription(idempotencyKey: string): Promise<NotificationRequestResult<{ revoked: boolean }>>;
}

export function createNotificationApiClient(
  options: NotificationApiClientOptions,
): NotificationApiClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const deviceId = options.deviceId ?? defaultDeviceId();

  function buildHeaders(idempotencyKey: string, twoFactorVerified?: boolean): NotificationApiHeaders {
    return buildNotificationHeaders({
      persona: options.persona,
      idempotencyKey,
      twoFactorVerified: twoFactorVerified ?? options.twoFactorVerified ?? false,
      locale: options.locale,
      currency: options.currency,
      country: options.country,
    });
  }

  async function request<T>(
    path: string,
    init: RequestInit,
    headers: NotificationApiHeaders,
    guard?: (value: unknown) => T,
  ): Promise<NotificationRequestResult<T>> {
    if (!hasAllNotificationContextHeaders(headers as unknown as Record<string, unknown>)) {
      return { ok: false, status: 0, data: null, traceId: null, error: 'MISSING_CONTEXT_HEADERS' };
    }
    try {
      const res = await fetchImpl(path, {
        ...init,
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
          'X-Tenant-Id': options.tenantId,
        },
      });
      const traceId = res.headers.get('x-trace-id') || res.headers.get('x-request-id');
      let body: unknown = null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        body = await res.json().catch(() => null);
      }
      const record = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
      const effectiveTrace =
        typeof record.traceId === 'string' ? record.traceId : traceId;
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data: null,
          traceId: effectiveTrace,
          error:
            typeof record.message === 'string'
              ? record.message
              : typeof record.error === 'string'
                ? record.error
                : `HTTP_${res.status}`,
        };
      }
      const payload = 'data' in record ? record.data : record;
      return {
        ok: true,
        status: res.status,
        data: guard ? guard(payload) : (payload as T),
        traceId: effectiveTrace,
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        data: null,
        traceId: null,
        error: err instanceof Error ? err.message : 'NETWORK_ERROR',
      };
    }
  }

  return {
    persona: options.persona,
    tenantId: options.tenantId,
    buildHeaders,

    fetchFeed(input = {}) {
      const qs = new URLSearchParams({
        tenant: options.tenantId,
        persona: options.persona,
        limit: String(input.limit ?? 20),
      });
      if (input.cursor) qs.set('cursor', input.cursor);
      if (input.category && input.category !== 'ALL') qs.set('category', input.category);
      return request<NotificationFeedPage>(
        `/api/notifications/feed?${qs.toString()}`,
        { method: 'GET' },
        buildHeaders(newIdempotencyKey()),
        (value) => NotificationFeedPageSchema.parse(value),
      );
    },

    getBadge() {
      return request<{ unreadBadgeCount: number }>(
        `/api/notifications/badge?${tenantQuery(options.tenantId)}&persona=${options.persona}`,
        { method: 'GET' },
        buildHeaders(newIdempotencyKey()),
      );
    },

    markRead(id, idempotencyKey) {
      return request<{ id: string; readAt: string; unreadBadgeCount: number }>(
        `/api/notifications/${encodeURIComponent(id)}/read?${tenantQuery(options.tenantId)}`,
        { method: 'POST', body: JSON.stringify({ id, tenantId: options.tenantId }) },
        buildHeaders(idempotencyKey),
      );
    },

    markAllRead(idempotencyKey) {
      return request<{ unreadBadgeCount: number }>(
        `/api/notifications/read-all?${tenantQuery(options.tenantId)}`,
        {
          method: 'POST',
          body: JSON.stringify({ tenantId: options.tenantId, persona: options.persona }),
        },
        buildHeaders(idempotencyKey),
      );
    },

    getPreferences() {
      return request<NotificationPreferenceDTO>(
        `/api/notifications/preferences?${tenantQuery(options.tenantId)}`,
        { method: 'GET' },
        buildHeaders(newIdempotencyKey()),
        (value) => NotificationPreferenceSchema.parse(value),
      );
    },

    updatePreferences(update, idempotencyKey, twoFactorVerified) {
      return request<NotificationPreferenceDTO>(
        `/api/notifications/preferences?${tenantQuery(options.tenantId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...update,
            // Locked SSOT invariant: user can never disable critical security.
            criticalSecurityBypass: true,
            tenantId: options.tenantId,
            persona: options.persona,
          }),
        },
        buildHeaders(idempotencyKey, twoFactorVerified),
        (value) => NotificationPreferenceSchema.parse(value),
      );
    },

    getVapidPublicKey() {
      return request<{ vapidPublicKey: string }>(
        `/api/notifications/config?${tenantQuery(options.tenantId)}`,
        { method: 'GET' },
        buildHeaders(newIdempotencyKey()),
      );
    },

    registerSubscription(subscription, idempotencyKey) {
      const parsed = PushSubscriptionInputSchema.parse({
        ...subscription,
        tenantId: options.tenantId,
        persona: options.persona,
        deviceId: subscription.deviceId || deviceId,
      });
      return request<PushSubscriptionRecord>(
        `/api/notifications/subscriptions?${tenantQuery(options.tenantId)}`,
        { method: 'POST', body: JSON.stringify(parsed) },
        buildHeaders(idempotencyKey),
      );
    },

    deleteCurrentSubscription(idempotencyKey) {
      return request<{ revoked: boolean }>(
        `/api/notifications/subscriptions/current?${tenantQuery(options.tenantId)}&persona=${options.persona}`,
        { method: 'DELETE' },
        buildHeaders(idempotencyKey),
      );
    },
  };
}
