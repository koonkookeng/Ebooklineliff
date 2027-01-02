// SSOT Phase 171 §6 — Offline notification mutation outbox (IndexedDB)
// Canonical: packages/notifications/src/infrastructure/notification-outbox.ts
// - Persists mark-read / read-all intents while offline keyed by tenant+persona
//   and replays them with the EXACT SAME X-Idempotency-Key when online.
// - Stores only notification ids and idempotency keys (no PII/body content).
import type { NotificationPersona } from '../domain/notification.types';

export const NOTIFICATION_OUTBOX_DB = 'omni-apex-notifications-v1';
export const NOTIFICATION_OUTBOX_STORE = 'outbox';

export interface NotificationOutboxEntry {
  key: string;
  tenantId: string;
  persona: NotificationPersona;
  endpoint: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  idempotencyKey: string;
  payload: Record<string, unknown>;
  createdAt: number;
  retryCount: number;
}

export interface NotificationOutboxPort {
  enqueue(entry: NotificationOutboxEntry): Promise<void>;
  list(tenantId: string, persona: NotificationPersona): Promise<NotificationOutboxEntry[]>;
  remove(key: string): Promise<void>;
  clearTenant(tenantId: string): Promise<void>;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(NOTIFICATION_OUTBOX_DB, 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(NOTIFICATION_OUTBOX_STORE)) {
        db.createObjectStore(NOTIFICATION_OUTBOX_STORE, { keyPath: 'key' });
      }
    };
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('tx aborted'));
  });
}

export function createIndexedDbNotificationOutbox(): NotificationOutboxPort {
  return {
    async enqueue(entry) {
      const db = await openDb();
      try {
        const tx = db.transaction(NOTIFICATION_OUTBOX_STORE, 'readwrite');
        tx.objectStore(NOTIFICATION_OUTBOX_STORE).put(entry);
        await txDone(tx);
      } finally {
        db.close();
      }
    },
    async list(tenantId, persona) {
      const db = await openDb();
      try {
        const tx = db.transaction(NOTIFICATION_OUTBOX_STORE, 'readonly');
        const req = tx.objectStore(NOTIFICATION_OUTBOX_STORE).getAll();
        const rows = await new Promise<NotificationOutboxEntry[]>((resolve, reject) => {
          req.onsuccess = () => resolve((req.result ?? []) as NotificationOutboxEntry[]);
          req.onerror = () => reject(req.error);
        });
        return rows
          .filter((row) => row.tenantId === tenantId && row.persona === persona)
          .sort((a, b) => a.createdAt - b.createdAt);
      } finally {
        db.close();
      }
    },
    async remove(key) {
      const db = await openDb();
      try {
        const tx = db.transaction(NOTIFICATION_OUTBOX_STORE, 'readwrite');
        tx.objectStore(NOTIFICATION_OUTBOX_STORE).delete(key);
        await txDone(tx);
      } finally {
        db.close();
      }
    },
    async clearTenant(tenantId) {
      const db = await openDb();
      try {
        const tx = db.transaction(NOTIFICATION_OUTBOX_STORE, 'readwrite');
        const store = tx.objectStore(NOTIFICATION_OUTBOX_STORE);
        const req = store.getAll();
        const rows = await new Promise<NotificationOutboxEntry[]>((resolve, reject) => {
          req.onsuccess = () => resolve((req.result ?? []) as NotificationOutboxEntry[]);
          req.onerror = () => reject(req.error);
        });
        for (const row of rows) {
          if (row.tenantId === tenantId) store.delete(row.key);
        }
        await txDone(tx);
      } finally {
        db.close();
      }
    },
  };
}

export function createMemoryNotificationOutbox(): NotificationOutboxPort {
  const rows = new Map<string, NotificationOutboxEntry>();
  return {
    async enqueue(entry) {
      rows.set(entry.key, entry);
    },
    async list(tenantId, persona) {
      return [...rows.values()]
        .filter((row) => row.tenantId === tenantId && row.persona === persona)
        .sort((a, b) => a.createdAt - b.createdAt);
    },
    async remove(key) {
      rows.delete(key);
    },
    async clearTenant(tenantId) {
      for (const [key, row] of rows) {
        if (row.tenantId === tenantId) rows.delete(key);
      }
    },
  };
}
