// SSOT Phase 167 D7/D18 — Background Sync replay queue
// Canonical: apps/frontend/lib/pwa/sync-queue.ts
// - Persists offline mutations in `offline_queue` (omni-apex-pwa-db).
// - Replays every request with the 6 mandatory context headers
//   (X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country,
//   X-Idempotency-Key) and bounded retries.
// - Emits offline_queue_enqueued / offline_queue_synced / offline_queue_failed.
// - Zero new deps: native fetch + native IndexedDB.
'use client';

import {
  buildPwaContextHeaders,
  hasAllPwaContextHeaders,
  PWA_CONTEXT_HEADER_NAMES,
  PwaOfflineQueueItemSchema,
  type PwaContextHeaders,
  type PwaOfflineQueueItem,
  type PwaPersona,
} from '@repo/shared';
import { newIdempotencyKey } from '../context-headers';
import { pwaIdb, type PwaIdbStore } from './pwa-idb';
import { trackPwaEvent } from './telemetry';

export type PwaOfflineMethod = 'POST' | 'PATCH' | 'PUT';

export interface EnqueuePwaMutationInput {
  endpoint: string;
  method: PwaOfflineMethod;
  payload: unknown;
  persona?: PwaPersona;
  twoFactorVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
  idempotencyKey?: string;
  maxRetries?: number;
  tenantId?: string;
}

export interface ReplayQueueDeps {
  store?: Pick<PwaIdbStore, 'getOfflineQueue' | 'removeOfflineItem' | 'updateOfflineItem'>;
  fetchImpl?: typeof fetch;
  telemetry?: typeof trackPwaEvent;
  isOnline?: () => boolean;
  now?: () => number;
}

export interface ReplayQueueResult {
  attempted: number;
  synced: number;
  failed: number;
  dropped: number;
  remaining: number;
  syncedIds: string[];
  failedIds: string[];
}

function newUuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through to idempotency key fallback
  }
  // RFC 4122-shaped deterministic-enough fallback for old WebViews.
  const seed = newIdempotencyKey().replace(/^idem-/, '').replace(/[^a-f0-9]/gi, '');
  const hex = (seed + Date.now().toString(16) + Math.random().toString(16).slice(2)).padEnd(32, '0').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function defaultOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

/** Build the 6 mandatory context headers for a queued mutation. */
export function buildSyncContextHeaders(input: {
  persona?: PwaPersona;
  twoFactorVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
  idempotencyKey: string;
}): PwaContextHeaders {
  return buildPwaContextHeaders({
    persona: input.persona ?? 'CLIENT',
    twoFactorVerified: input.twoFactorVerified ?? false,
    locale: input.locale,
    currency: input.currency,
    country: input.country,
    idempotencyKey: input.idempotencyKey,
  });
}

export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || (status >= 500 && status <= 599);
}

export function shouldDropAfterFailure(retryCount: number, maxRetries: number): boolean {
  return retryCount >= maxRetries;
}

/** Enqueue an offline mutation with validated payload + headers. */
export async function enqueuePwaMutation(
  input: EnqueuePwaMutationInput,
  deps: { store?: Pick<PwaIdbStore, 'enqueueOfflineItem'>; telemetry?: typeof trackPwaEvent } = {},
): Promise<PwaOfflineQueueItem> {
  const id = newUuid();
  const headers = buildSyncContextHeaders({
    persona: input.persona,
    twoFactorVerified: input.twoFactorVerified,
    locale: input.locale,
    currency: input.currency,
    country: input.country,
    idempotencyKey: input.idempotencyKey ?? id,
  });
  const item = PwaOfflineQueueItemSchema.parse({
    id,
    endpoint: input.endpoint,
    method: input.method,
    payload: input.payload ?? null,
    contextHeaders: headers,
    retryCount: 0,
    maxRetries: input.maxRetries ?? 5,
    createdAt: Date.now(),
  });
  const store = deps.store ?? pwaIdb;
  await store.enqueueOfflineItem(item);
  const telemetry = deps.telemetry ?? trackPwaEvent;
  telemetry({
    event: 'offline_queue_enqueued',
    ...(input.tenantId ? { tenantId: input.tenantId } : {}),
    persona: input.persona,
    data: { endpoint: item.endpoint, method: item.method, id: item.id },
  });
  return item;
}

function mergeHeaders(item: PwaOfflineQueueItem): Record<string, string> | null {
  const context = item.contextHeaders as unknown as Record<string, unknown>;
  if (!hasAllPwaContextHeaders(context)) return null;
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json',
  };
  for (const name of PWA_CONTEXT_HEADER_NAMES) {
    const value = context[name] ?? context[name.toLowerCase()];
    if (typeof value !== 'string' || !value.trim()) return null;
    headers[name] = value;
  }
  // The queue id is the durable idempotency identity across retries.
  if (!headers['X-Idempotency-Key']) headers['X-Idempotency-Key'] = item.id;
  return headers;
}

/** Replay queued mutations in creation order. Never throws to callers. */
export async function replayPwaOfflineQueue(deps: ReplayQueueDeps = {}): Promise<ReplayQueueResult> {
  const store = deps.store ?? pwaIdb;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const telemetry = deps.telemetry ?? trackPwaEvent;
  const isOnline = deps.isOnline ?? defaultOnline;
  const result: ReplayQueueResult = {
    attempted: 0,
    synced: 0,
    failed: 0,
    dropped: 0,
    remaining: 0,
    syncedIds: [],
    failedIds: [],
  };
  if (!isOnline()) {
    try {
      result.remaining = (await store.getOfflineQueue()).length;
    } catch {
      result.remaining = 0;
    }
    return result;
  }
  let items: PwaOfflineQueueItem[];
  try {
    items = await store.getOfflineQueue();
  } catch {
    return result;
  }
  for (const item of items) {
    result.attempted += 1;
    const headers = mergeHeaders(item);
    if (!headers) {
      // Corrupt item missing required context headers: never send it.
      await store.removeOfflineItem(item.id).catch(() => undefined);
      result.dropped += 1;
      result.failedIds.push(item.id);
      telemetry({ event: 'offline_queue_failed', data: { id: item.id, reason: 'missing_context_headers' } });
      continue;
    }
    try {
      const res = await fetchImpl(item.endpoint, {
        method: item.method,
        headers,
        body: JSON.stringify(item.payload ?? null),
        credentials: 'same-origin',
      });
      if (res.ok) {
        await store.removeOfflineItem(item.id);
        result.synced += 1;
        result.syncedIds.push(item.id);
        telemetry({
          event: 'offline_queue_synced',
          data: { id: item.id, endpoint: item.endpoint, status: res.status },
        });
        continue;
      }
      const shouldRetry = isRetryableStatus(res.status);
      const nextRetry = item.retryCount + 1;
      result.failed += 1;
      result.failedIds.push(item.id);
      if (!shouldRetry || shouldDropAfterFailure(nextRetry, item.maxRetries)) {
        await store.removeOfflineItem(item.id);
        result.dropped += 1;
        telemetry({
          event: 'offline_queue_failed',
          data: { id: item.id, endpoint: item.endpoint, status: res.status, dropped: true },
        });
      } else {
        await store.updateOfflineItem(item.id, { retryCount: nextRetry });
        telemetry({
          event: 'offline_queue_failed',
          data: { id: item.id, endpoint: item.endpoint, status: res.status, retryCount: nextRetry },
        });
      }
    } catch {
      const nextRetry = item.retryCount + 1;
      result.failed += 1;
      result.failedIds.push(item.id);
      if (shouldDropAfterFailure(nextRetry, item.maxRetries)) {
        await store.removeOfflineItem(item.id).catch(() => undefined);
        result.dropped += 1;
        telemetry({ event: 'offline_queue_failed', data: { id: item.id, reason: 'max_retries', dropped: true } });
      } else {
        await store.updateOfflineItem(item.id, { retryCount: nextRetry }).catch(() => undefined);
        telemetry({ event: 'offline_queue_failed', data: { id: item.id, reason: 'network', retryCount: nextRetry } });
      }
    }
  }
  try {
    result.remaining = (await store.getOfflineQueue()).length;
  } catch {
    result.remaining = Math.max(0, items.length - result.synced - result.dropped);
  }
  return result;
}

/** Ask the browser to schedule a Background Sync replay when supported. */
export async function requestPwaBackgroundSync(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
    const reg = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    };
    if (!reg.sync?.register) return false;
    await reg.sync.register('sync-pwa-offline-queue');
    return true;
  } catch {
    return false;
  }
}

export async function enqueueAndSchedule(input: EnqueuePwaMutationInput): Promise<PwaOfflineQueueItem> {
  const item = await enqueuePwaMutation(input);
  await requestPwaBackgroundSync();
  return item;
}
