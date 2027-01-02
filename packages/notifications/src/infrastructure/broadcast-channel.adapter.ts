// SSOT Phase 171 §6 — Cross-tab & SW → UI notification state sync
// Canonical: packages/notifications/src/infrastructure/broadcast-channel.adapter.ts
// - Bridges BroadcastChannel('omni-apex-notifications') across open tabs and
//   the service worker so read-state / badge updates propagate immediately.
// - Falls back to a no-op adapter when BroadcastChannel is unavailable.

export const NOTIFICATION_BROADCAST_CHANNEL = 'omni-apex-notifications';

export type NotificationBroadcastMessage =
  | { type: 'NOTIFICATION_BADGE_SYNC'; unreadBadgeCount: number; source?: string; tabId?: string }
  | { type: 'NOTIFICATION_FEED_UPDATED'; source?: string; tabId?: string }
  | { type: 'NOTIFICATION_PUSH_RECEIVED'; topic?: string; tag?: string; url?: string; unreadCount?: number | null }
  | { type: 'NOTIFICATION_LOGOUT_CLEANUP' }
  | { type: 'NOTIFICATION_TENANT_SWITCH'; tenantId: string };

export interface NotificationBroadcastAdapter {
  publish(message: NotificationBroadcastMessage): void;
  subscribe(handler: (message: NotificationBroadcastMessage) => void): () => void;
  close(): void;
}

export function createBroadcastAdapter(
  channelName = NOTIFICATION_BROADCAST_CHANNEL,
  ChannelCtor: typeof BroadcastChannel | undefined =
    typeof BroadcastChannel !== 'undefined' ? BroadcastChannel : undefined,
): NotificationBroadcastAdapter {
  if (!ChannelCtor) {
    // fallback no-op
    return {
      publish() {},
      subscribe() {
        return () => {};
      },
      close() {},
    };
  }
  const Ctor = ChannelCtor;
  let channel: BroadcastChannel | null = null;
  const listeners = new Set<(message: NotificationBroadcastMessage) => void>();

  function ensure(): BroadcastChannel {
    if (!channel) {
      channel = new Ctor(channelName);
      channel.addEventListener('message', (event: MessageEvent) => {
        const data = event.data as NotificationBroadcastMessage | undefined;
        if (!data || typeof data.type !== 'string') return;
        for (const listener of listeners) {
          try {
            listener(data);
          } catch {
            // isolate listener failures
          }
        }
      });
    }
    return channel;
  }

  return {
    publish(message) {
      try {
        ensure().postMessage(message);
      } catch {
        // broadcast best-effort
      }
    },
    subscribe(handler) {
      listeners.add(handler);
      ensure();
      return () => {
        listeners.delete(handler);
      };
    },
    close() {
      listeners.clear();
      try {
        channel?.close();
      } catch {
        // ignore
      }
      channel = null;
    },
  };
}
