// SSOT Phase 167 D5 (infrastructure/service-worker/idb.client)
// Canonical: apps/frontend/lib/pwa/pwa-idb.ts
// - Native IndexedDB wrapper for `omni-apex-pwa-db` v1 (zero-new-dep: no idb).
// - Stores: offline_queue, read_progress, push_meta.
// - NEVER stores access/refresh tokens, raw national IDs, full bank accounts
//   or unmasked PDPA data (D5 / PDPA zero-leak cache).
import {
  PWA_APP_DB_NAME,
  PWA_APP_DB_VERSION,
  PWA_OFFLINE_QUEUE_STORE,
  PWA_PUSH_META_STORE,
  PWA_READ_PROGRESS_STORE,
  PwaOfflineQueueItemSchema,
  PwaReadProgressRecordSchema,
  PushSubscriptionMetaRecordSchema,
  readProgressKey,
  type PwaOfflineQueueItem,
  type PwaReadProgress,
  type PwaReadProgressRecord,
  type PushSubscriptionMeta,
  type PushSubscriptionMetaRecord,
} from '@repo/shared';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function hasAllStores(db: IDBDatabase): boolean {
  return (
    db.objectStoreNames.contains(PWA_OFFLINE_QUEUE_STORE) &&
    db.objectStoreNames.contains(PWA_READ_PROGRESS_STORE) &&
    db.objectStoreNames.contains(PWA_PUSH_META_STORE)
  );
}

function openDbAt(version: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const request = indexedDB.open(PWA_APP_DB_NAME, version);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PWA_OFFLINE_QUEUE_STORE)) {
          const queue = db.createObjectStore(PWA_OFFLINE_QUEUE_STORE, { keyPath: 'id' });
          queue.createIndex('by_created_at', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(PWA_READ_PROGRESS_STORE)) {
          db.createObjectStore(PWA_READ_PROGRESS_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(PWA_PUSH_META_STORE)) {
          db.createObjectStore(PWA_PUSH_META_STORE, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('pwa idb open failed'));
      request.onblocked = () => reject(new Error('pwa idb blocked'));
    } catch (err) {
      reject(err instanceof Error ? err : new Error('pwa idb unavailable'));
    }
  });
}

async function openDb(): Promise<IDBDatabase> {
  if (!hasIndexedDb()) throw new Error('indexedDB unavailable');
  const db = await openDbAt(PWA_APP_DB_VERSION);
  if (hasAllStores(db)) return db;
  // Recover from an older/partial DB opened by another context (e.g. SW) by
  // bumping the version once so onupgradeneeded creates the missing stores.
  const nextVersion = db.version + 1;
  db.close();
  return openDbAt(nextVersion);
}

type TxMode = IDBTransactionMode;

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('pwa idb request failed'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: TxMode,
  run: (store: IDBObjectStore, done: Promise<void>) => Promise<T> | T,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      let result: T;
      try {
        const tx = db.transaction(storeName, mode);
        const done = new Promise<void>((res, rej) => {
          tx.oncomplete = () => res();
          tx.onerror = () => rej(tx.error ?? new Error('pwa idb tx failed'));
          tx.onabort = () => rej(tx.error ?? new Error('pwa idb tx aborted'));
        });
        const store = tx.objectStore(storeName);
        Promise.resolve(run(store, done))
          .then((value) => {
            result = value;
            return done;
          })
          .then(() => resolve(result))
          .catch(reject);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('pwa idb transaction failed'));
      }
    });
  } finally {
    db.close();
  }
}

// ---------- offline_queue ----------
export async function enqueuePwaOfflineItem(input: PwaOfflineQueueItem): Promise<PwaOfflineQueueItem> {
  const item = PwaOfflineQueueItemSchema.parse(input);
  await withStore(PWA_OFFLINE_QUEUE_STORE, 'readwrite', (store) => requestResult(store.put(item)));
  return item;
}

export async function getPwaOfflineQueue(): Promise<PwaOfflineQueueItem[]> {
  const items = await withStore<PwaOfflineQueueItem[]>(PWA_OFFLINE_QUEUE_STORE, 'readonly', (store) =>
    requestResult(store.getAll() as IDBRequest<PwaOfflineQueueItem[]>),
  );
  return items
    .map((raw) => PwaOfflineQueueItemSchema.safeParse(raw))
    .filter((r): r is { success: true; data: PwaOfflineQueueItem } => r.success)
    .map((r) => r.data)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function getPwaOfflineQueueCount(): Promise<number> {
  return withStore<number>(PWA_OFFLINE_QUEUE_STORE, 'readonly', (store) =>
    requestResult(store.count()),
  );
}

export async function removePwaOfflineItem(id: string): Promise<void> {
  await withStore(PWA_OFFLINE_QUEUE_STORE, 'readwrite', (store) => requestResult(store.delete(id)));
}

export async function updatePwaOfflineItem(
  id: string,
  patch: Partial<Pick<PwaOfflineQueueItem, 'retryCount' | 'lastTraceId'>>,
): Promise<PwaOfflineQueueItem | null> {
  const db = await openDb();
  try {
    return await new Promise<PwaOfflineQueueItem | null>((resolve, reject) => {
      const tx = db.transaction(PWA_OFFLINE_QUEUE_STORE, 'readwrite');
      const store = tx.objectStore(PWA_OFFLINE_QUEUE_STORE);
      let updated: PwaOfflineQueueItem | null = null;
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const current = PwaOfflineQueueItemSchema.safeParse(getReq.result);
        if (!current.success) {
          resolve(null);
          return;
        }
        const next = PwaOfflineQueueItemSchema.parse({ ...current.data, ...patch });
        updated = next;
        store.put(next);
      };
      tx.oncomplete = () => resolve(updated);
      tx.onerror = () => reject(tx.error ?? new Error('pwa idb update failed'));
      tx.onabort = () => reject(tx.error ?? new Error('pwa idb update aborted'));
    });
  } finally {
    db.close();
  }
}

// ---------- read_progress ----------
export async function savePwaReadProgress(
  input: PwaReadProgress & { synced?: boolean },
): Promise<PwaReadProgressRecord> {
  const record = PwaReadProgressRecordSchema.parse({
    key: readProgressKey(input.tenantId, input.productId),
    productId: input.productId,
    tenantId: input.tenantId,
    lastPageOrTimestamp: input.lastPageOrTimestamp,
    updatedAt: input.updatedAt,
    synced: input.synced ?? false,
  });
  await withStore(PWA_READ_PROGRESS_STORE, 'readwrite', (store) => requestResult(store.put(record)));
  return record;
}

export async function getPwaReadProgress(
  tenantId: string,
  productId: string,
): Promise<PwaReadProgressRecord | null> {
  const raw = await withStore<unknown>(PWA_READ_PROGRESS_STORE, 'readonly', (store) =>
    requestResult(store.get(readProgressKey(tenantId, productId))),
  );
  const parsed = PwaReadProgressRecordSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function listPwaReadProgress(tenantId?: string): Promise<PwaReadProgressRecord[]> {
  const rows = await withStore<unknown[]>(PWA_READ_PROGRESS_STORE, 'readonly', (store) =>
    requestResult(store.getAll()),
  );
  return rows
    .map((raw) => PwaReadProgressRecordSchema.safeParse(raw))
    .filter((r): r is { success: true; data: PwaReadProgressRecord } => r.success)
    .map((r) => r.data)
    .filter((r) => !tenantId || r.tenantId === tenantId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function markPwaReadProgressSynced(
  tenantId: string,
  productId: string,
): Promise<void> {
  const existing = await getPwaReadProgress(tenantId, productId);
  if (!existing) return;
  const next = PwaReadProgressRecordSchema.parse({
    ...existing,
    synced: true,
    updatedAt: Date.now(),
  });
  await withStore(PWA_READ_PROGRESS_STORE, 'readwrite', (store) => requestResult(store.put(next)));
}

// ---------- push_meta ----------
export async function getPushMeta(): Promise<PushSubscriptionMeta | null> {
  const raw = await withStore<unknown>(PWA_PUSH_META_STORE, 'readonly', (store) =>
    requestResult(store.get('current')),
  );
  const parsed = PushSubscriptionMetaRecordSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function savePushMeta(
  meta: PushSubscriptionMeta,
): Promise<PushSubscriptionMetaRecord> {
  const record = PushSubscriptionMetaRecordSchema.parse({ ...meta, key: 'current' });
  await withStore(PWA_PUSH_META_STORE, 'readwrite', (store) => requestResult(store.put(record)));
  return record;
}

export async function deletePushMeta(): Promise<void> {
  await withStore(PWA_PUSH_META_STORE, 'readwrite', (store) => requestResult(store.delete('current')));
}

// ---------- purge (D7) ----------
export async function purgePwaIdb(): Promise<void> {
  if (!hasIndexedDb()) return;
  await withStore(PWA_OFFLINE_QUEUE_STORE, 'readwrite', (store) => requestResult(store.clear())).catch(
    () => undefined,
  );
  await withStore(PWA_READ_PROGRESS_STORE, 'readwrite', (store) => requestResult(store.clear())).catch(
    () => undefined,
  );
  await withStore(PWA_PUSH_META_STORE, 'readwrite', (store) => requestResult(store.clear())).catch(
    () => undefined,
  );
}

export const pwaIdb = {
  enqueueOfflineItem: enqueuePwaOfflineItem,
  getOfflineQueue: getPwaOfflineQueue,
  getOfflineQueueCount: getPwaOfflineQueueCount,
  removeOfflineItem: removePwaOfflineItem,
  updateOfflineItem: updatePwaOfflineItem,
  saveReadProgress: savePwaReadProgress,
  getReadProgress: getPwaReadProgress,
  listReadProgress: listPwaReadProgress,
  markReadProgressSynced: markPwaReadProgressSynced,
  getPushMeta,
  savePushMeta,
  deletePushMeta,
  purgeAll: purgePwaIdb,
};

export type PwaIdbStore = typeof pwaIdb;
