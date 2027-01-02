// SSOT Phase 171 §3/§4/§6 — Notification Center orchestration
// Canonical: packages/notifications/src/application/notification-center.service.ts
// - Cursor pagination, mark-read / mark-all-read, server badge sync, cross-tab
//   broadcast, and offline outbox replay using the same X-Idempotency-Key.
import type {
  NotificationCategory,
  NotificationFeedItem,
  NotificationFeedPage,
  NotificationPersona,
} from '../domain/notification.types';
import type { NotificationApiClient } from '../infrastructure/notification.api';
import { newIdempotencyKey } from '../infrastructure/notification.api';
import type { BadgeAdapter } from '../infrastructure/badge.adapter';
import type {
  NotificationBroadcastAdapter,
  NotificationBroadcastMessage,
} from '../infrastructure/broadcast-channel.adapter';
import type { NotificationOutboxPort } from '../infrastructure/notification-outbox';

export interface NotificationCenterState {
  persona: NotificationPersona;
  tenantId: string;
  category: NotificationCategory;
  items: NotificationFeedItem[];
  nextCursor: string | null;
  unreadBadgeCount: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  traceId: string | null;
}

export interface NotificationCenterServiceDeps {
  api: NotificationApiClient;
  persona: NotificationPersona;
  tenantId: string;
  badge?: BadgeAdapter;
  broadcast?: NotificationBroadcastAdapter;
  outbox?: NotificationOutboxPort;
  isOnline?: () => boolean;
  /** Unique per service instance so same-persona tabs can sync without self-looping. */
  tabId?: string;
  onStateChange?: (state: NotificationCenterState) => void;
}

export interface NotificationCenterService {
  getState(): NotificationCenterState;
  load(category?: NotificationCategory): Promise<NotificationCenterState>;
  loadMore(): Promise<NotificationCenterState>;
  markRead(id: string, idempotencyKey?: string): Promise<{ queued: boolean; idempotencyKey: string }>;
  markAllRead(idempotencyKey?: string): Promise<{ queued: boolean; idempotencyKey: string }>;
  syncBadge(): Promise<number>;
  replayOutbox(): Promise<{ replayed: number; failed: number }>;
  handleBroadcast(message: NotificationBroadcastMessage): void;
  resetForTenant(tenantId: string): void;
  subscribeState(handler: (state: NotificationCenterState) => void): () => void;
}

function dedupeById(items: NotificationFeedItem[]): NotificationFeedItem[] {
  const map = new Map<string, NotificationFeedItem>();
  for (const item of items) map.set(item.id, item);
  return [...map.values()];
}

export function createNotificationCenterService(
  deps: NotificationCenterServiceDeps,
): NotificationCenterService {
  const {
    api,
    persona,
    tenantId,
    badge,
    broadcast,
    outbox,
    isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  } = deps;
  let tabSequence = 0;
  const tabId =
    deps.tabId ??
    `${persona.toLowerCase()}-tab-${Date.now().toString(36)}-${(tabSequence += 1).toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

  let state: NotificationCenterState = {
    persona,
    tenantId,
    category: 'ALL',
    items: [],
    nextCursor: null,
    unreadBadgeCount: 0,
    loading: false,
    loadingMore: false,
    error: null,
    traceId: null,
  };

  const stateListeners = new Set<(next: NotificationCenterState) => void>();

  function emit(): NotificationCenterState {
    const snapshot = { ...state, items: [...state.items] };
    deps.onStateChange?.(snapshot);
    for (const listener of stateListeners) {
      try {
        listener(snapshot);
      } catch {
        // isolate listeners
      }
    }
    return state;
  }

  function publishBadge(count: number): void {
    const normalized = Math.max(0, Math.floor(count));
    state.unreadBadgeCount = normalized;
    if (badge) void badge.syncFromServer(normalized);
    broadcast?.publish({
      type: 'NOTIFICATION_BADGE_SYNC',
      unreadBadgeCount: normalized,
      source: persona,
      tabId,
    });
  }

  /** A message is "mine" when it has no tabId (legacy) and matches persona. */
  function isOwnBroadcast(message: { source?: string; tabId?: string }): boolean {
    if (message.source !== persona) return false;
    return !message.tabId || message.tabId === tabId;
  }

  function publishFeedUpdated(): void {
    broadcast?.publish({ type: 'NOTIFICATION_FEED_UPDATED', source: persona, tabId });
  }

  function applyPage(page: NotificationFeedPage, append: boolean): void {
    state.items = append ? dedupeById([...state.items, ...page.items]) : [...page.items];
    state.nextCursor = page.nextCursor;
    publishBadge(page.unreadBadgeCount);
    state.loading = false;
    state.loadingMore = false;
    state.error = null;
    state.traceId = null;
  }

  const service: NotificationCenterService = {
    getState() {
      return { ...state, items: [...state.items] };
    },

    async load(category?: NotificationCategory) {
      if (category) state.category = category;
      state.loading = true;
      state.error = null;
      emit();
      try {
        const res = await api.fetchFeed({ category: state.category, limit: 20 });
        if (!res.ok || !res.data) {
          state.loading = false;
          state.error = res.error ?? 'NOTIFICATION_FEED_FAILED';
          state.traceId = res.traceId;
          return emit();
        }
        applyPage(res.data, false);
        return emit();
      } catch (err) {
        state.loading = false;
        state.error = err instanceof Error ? err.message : 'NOTIFICATION_FEED_FAILED';
        state.traceId = state.traceId ?? `notif-${Date.now().toString(36)}`;
        return emit();
      }
    },

    async loadMore() {
      if (!state.nextCursor || state.loadingMore) return service.getState();
      state.loadingMore = true;
      emit();
      const res = await api.fetchFeed({
        category: state.category,
        cursor: state.nextCursor,
        limit: 20,
      });
      if (!res.ok || !res.data) {
        state.loadingMore = false;
        state.error = res.error ?? 'NOTIFICATION_PAGE_FAILED';
        state.traceId = res.traceId;
        return emit();
      }
      applyPage(res.data, true);
      return emit();
    },

    async markRead(id, idempotencyKey = newIdempotencyKey()) {
      const readAt = new Date().toISOString();
      const target = state.items.find((item) => item.id === id);
      if (target && !target.readAt) {
        state.items = state.items.map((item) => (item.id === id ? { ...item, readAt } : item));
        // Badge count is strictly server-driven: wait for the API response
        // (or outbox replay) to publish `unreadBadgeCount`.
        emit();
      }
      if (!isOnline()) {
        await outbox?.enqueue({
          key: `${tenantId}:${persona}:${id}:${idempotencyKey}`,
          tenantId,
          persona,
          endpoint: `/api/notifications/${encodeURIComponent(id)}/read`,
          method: 'POST',
          idempotencyKey,
          payload: { id, tenantId },
          createdAt: Date.now(),
          retryCount: 0,
        });
        return { queued: true, idempotencyKey };
      }
      const res = await api.markRead(id, idempotencyKey);
      if (res.ok && res.data) {
        publishBadge(res.data.unreadBadgeCount);
        publishFeedUpdated();
        emit();
      } else if (res.status === 0) {
        await outbox?.enqueue({
          key: `${tenantId}:${persona}:${id}:${idempotencyKey}`,
          tenantId,
          persona,
          endpoint: `/api/notifications/${encodeURIComponent(id)}/read`,
          method: 'POST',
          idempotencyKey,
          payload: { id, tenantId },
          createdAt: Date.now(),
          retryCount: 0,
        });
        return { queued: true, idempotencyKey };
      } else {
        state.error = res.error ?? 'MARK_READ_FAILED';
        state.traceId = res.traceId;
        emit();
      }
      return { queued: false, idempotencyKey };
    },

    async markAllRead(idempotencyKey = newIdempotencyKey()) {
      const readAt = new Date().toISOString();
      state.items = state.items.map((item) => (item.readAt ? item : { ...item, readAt }));
      emit();
      if (!isOnline()) {
        await outbox?.enqueue({
          key: `${tenantId}:${persona}:all:${idempotencyKey}`,
          tenantId,
          persona,
          endpoint: '/api/notifications/read-all',
          method: 'POST',
          idempotencyKey,
          payload: { tenantId, persona },
          createdAt: Date.now(),
          retryCount: 0,
        });
        return { queued: true, idempotencyKey };
      }
      const res = await api.markAllRead(idempotencyKey);
      if (res.ok && res.data) {
        publishBadge(res.data.unreadBadgeCount);
        publishFeedUpdated();
        emit();
      } else if (res.status === 0) {
        await outbox?.enqueue({
          key: `${tenantId}:${persona}:all:${idempotencyKey}`,
          tenantId,
          persona,
          endpoint: '/api/notifications/read-all',
          method: 'POST',
          idempotencyKey,
          payload: { tenantId, persona },
          createdAt: Date.now(),
          retryCount: 0,
        });
        return { queued: true, idempotencyKey };
      } else {
        state.error = res.error ?? 'MARK_ALL_READ_FAILED';
        state.traceId = res.traceId;
        emit();
      }
      return { queued: false, idempotencyKey };
    },

    async syncBadge() {
      const res = await api.getBadge();
      if (res.ok && res.data) {
        publishBadge(res.data.unreadBadgeCount);
        emit();
        return state.unreadBadgeCount;
      }
      return state.unreadBadgeCount;
    },

    async replayOutbox() {
      if (!outbox) return { replayed: 0, failed: 0 };
      const entries = await outbox.list(tenantId, persona);
      let replayed = 0;
      let failed = 0;
      for (const entry of entries) {
        // Replay uses the exact same X-Idempotency-Key as the offline attempt.
        const isReadAll = entry.endpoint === '/api/notifications/read-all';
        const res = isReadAll
          ? await api.markAllRead(entry.idempotencyKey)
          : await api.markRead(
              String(entry.payload.id ?? ''),
              entry.idempotencyKey,
            );
        if (res.ok) {
          await outbox.remove(entry.key);
          replayed += 1;
          if (res.data && 'unreadBadgeCount' in res.data) {
            publishBadge((res.data as { unreadBadgeCount: number }).unreadBadgeCount);
          }
        } else if (res.status >= 400 && res.status < 500) {
          // Permanently invalid / already applied: drop to avoid poison loop.
          await outbox.remove(entry.key);
          failed += 1;
        } else {
          failed += 1;
        }
      }
      emit();
      return { replayed, failed };
    },

    handleBroadcast(message) {
      if (message.type === 'NOTIFICATION_BADGE_SYNC' && !isOwnBroadcast(message)) {
        state.unreadBadgeCount = Math.max(0, Math.floor(message.unreadBadgeCount));
        if (badge) void badge.syncFromServer(state.unreadBadgeCount);
        emit();
      }
      if (message.type === 'NOTIFICATION_FEED_UPDATED' && !isOwnBroadcast(message)) {
        void service.load(state.category);
      }
      if (message.type === 'NOTIFICATION_PUSH_RECEIVED') {
        if (typeof message.unreadCount === 'number') {
          state.unreadBadgeCount = Math.max(0, Math.floor(message.unreadCount));
          if (badge) void badge.syncFromServer(state.unreadBadgeCount);
        }
        void service.load(state.category);
      }
      if (message.type === 'NOTIFICATION_LOGOUT_CLEANUP') {
        state.items = [];
        state.nextCursor = null;
        state.unreadBadgeCount = 0;
        emit();
      }
    },

    resetForTenant(nextTenantId) {
      state = {
        ...state,
        tenantId: nextTenantId,
        items: [],
        nextCursor: null,
        unreadBadgeCount: 0,
        error: null,
        traceId: null,
      };
      emit();
    },

    subscribeState(handler) {
      stateListeners.add(handler);
      return () => {
        stateListeners.delete(handler);
      };
    },
  };

  return service;
}
