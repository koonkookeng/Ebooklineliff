// SSOT Phase 040 Task 40.6 / Phase 158 §6.2 — Offline chunk cache
// Canonical: apps/frontend/lib/reader/offline-chunk-cache.ts
// - Zero-dep raw IndexedDB (no idb wrapper in LIFF bundle): stores entitled
//   vector-SVG chunks per book + queues progress syncs for replay on reconnect.
// - Phase 158: every entry carries TTL (cachedAt/expiresAt) and byte size;
//   reads drop expired pages, writes evict by quota + LRU (`lastAccessAt`).
// - Fail-open everywhere (private mode / no IDB → null, reader falls back to
//   network). Never throws to callers.
// - Follows the Phase 031 keep-alive-client vault pattern (versioned DB,
//   single shared connection).
import type { EbookChunkPayload } from '@repo/shared';

const DB_NAME = 'ebook-reader-offline';
const DB_VERSION = 1;
const CHUNK_STORE = 'chunks';
const PROGRESS_QUEUE = 'progress-queue';

/** Offline chunk lifetime: stale pages are dropped on read (Phase 158 TTL). */
export const OFFLINE_CHUNK_TTL_SEC = 7 * 86400;
/** Per-device entry cap; least-recently-used entries go first. */
export const OFFLINE_CHUNK_MAX_ENTRIES = 300;
/** Per-device byte quota; LRU eviction keeps IndexedDB under this ceiling. */
export const OFFLINE_CHUNK_QUOTA_BYTES = 50 * 1024 * 1024;

export interface QueuedProgress {
  productId: string;
  lastPage: number;
  readDurationSec: number;
  queuedAt: string;
}

interface StoredChunk {
  payload: EbookChunkPayload;
  cachedAt: number;
  expiresAt: number;
  lastAccessAt: number;
  byteSize: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CHUNK_STORE)) db.createObjectStore(CHUNK_STORE);
        if (!db.objectStoreNames.contains(PROGRESS_QUEUE)) db.createObjectStore(PROGRESS_QUEUE, { autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function chunkKey(productId: string, page: number): string {
  return `${productId}::${page}`;
}

function tx<T>(store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return openDb().then((db) => {
    if (!db) return null;
    return new Promise<T | null>((resolve) => {
      try {
        const request = run(db.transaction(store, mode).objectStore(store));
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  });
}

function byteSizeOf(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).byteLength;
  } catch {
    return 0;
  }
}

function isStoredChunk(value: unknown): value is StoredChunk {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.payload === 'object' &&
    v.payload !== null &&
    typeof v.cachedAt === 'number' &&
    typeof v.expiresAt === 'number' &&
    typeof v.lastAccessAt === 'number' &&
    typeof v.byteSize === 'number'
  );
}

/** Legacy raw payloads (pre-158) are adopted into the TTL/LRU envelope. */
function toStoredChunk(value: unknown, now: number): StoredChunk {
  if (isStoredChunk(value)) return value;
  const payload = value as EbookChunkPayload;
  return {
    payload,
    cachedAt: now,
    expiresAt: now + OFFLINE_CHUNK_TTL_SEC * 1000,
    lastAccessAt: now,
    byteSize: byteSizeOf(payload),
  };
}

function isExpired(entry: StoredChunk, now: number): boolean {
  return entry.expiresAt <= now;
}

async function readAllEntries(): Promise<Array<{ key: string; value: unknown }>> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const store = db.transaction(CHUNK_STORE, 'readonly').objectStore(CHUNK_STORE);
      const keysReq = store.getAllKeys();
      const valuesReq = store.getAll();
      let keys: IDBValidKey[] | null = null;
      let values: unknown[] | null = null;
      const settle = () => {
        if (keys === null || values === null) return;
        const out: Array<{ key: string; value: unknown }> = [];
        for (let i = 0; i < keys.length; i++) out.push({ key: String(keys[i]), value: values[i] });
        resolve(out);
      };
      keysReq.onsuccess = () => {
        keys = keysReq.result;
        settle();
      };
      valuesReq.onsuccess = () => {
        values = valuesReq.result;
        settle();
      };
      keysReq.onerror = () => resolve([]);
      valuesReq.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function deleteKeys(keys: string[]): Promise<number> {
  if (keys.length === 0) return 0;
  const db = await openDb();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const t = db.transaction(CHUNK_STORE, 'readwrite');
      const store = t.objectStore(CHUNK_STORE);
      for (const key of keys) store.delete(key);
      t.oncomplete = () => resolve(keys.length);
      t.onerror = () => resolve(0);
      t.onabort = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

async function touchChunk(key: string, now: number): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const t = db.transaction(CHUNK_STORE, 'readwrite');
      const store = t.objectStore(CHUNK_STORE);
      const get = store.get(key);
      get.onsuccess = () => {
        const record = get.result as unknown;
        if (isStoredChunk(record)) store.put({ ...record, lastAccessAt: now }, key);
      };
      t.oncomplete = () => resolve();
      t.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Persist one entitled chunk for offline reads (BDD-3 warm path). */
export async function saveChunkForOffline(chunk: EbookChunkPayload): Promise<void> {
  const now = Date.now();
  const record: StoredChunk = {
    payload: chunk,
    cachedAt: now,
    expiresAt: now + OFFLINE_CHUNK_TTL_SEC * 1000,
    lastAccessAt: now,
    byteSize: byteSizeOf(chunk),
  };
  await tx(CHUNK_STORE, 'readwrite', (s) => s.put(record, chunkKey(chunk.productId, chunk.pageNumber)));
  await evictOfflineChunks(now);
}

/** Offline read: chunk previously saved via saveChunkForOffline (TTL-checked). */
export async function loadChunkOffline(productId: string, page: number): Promise<EbookChunkPayload | null> {
  const key = chunkKey(productId, page);
  const raw = await tx<unknown>(CHUNK_STORE, 'readonly', (s) => s.get(key));
  if (raw === null || raw === undefined) return null;
  const now = Date.now();
  const record = toStoredChunk(raw, now);
  if (isExpired(record, now)) {
    await tx(CHUNK_STORE, 'readwrite', (s) => s.delete(key));
    return null;
  }
  await touchChunk(key, now);
  return record.payload;
}

/**
 * Enforce TTL + entry/byte quotas. Expired entries are dropped, then the
 * least-recently-used entries are evicted until both caps hold.
 * Returns the number of entries removed.
 */
export async function evictOfflineChunks(now: number = Date.now()): Promise<number> {
  const entries = await readAllEntries();
  if (entries.length === 0) return 0;
  const scored = entries.map((entry) => {
    const record = toStoredChunk(entry.value, now);
    return {
      key: entry.key,
      lastAccessAt: record.lastAccessAt,
      byteSize: record.byteSize,
      expired: isExpired(record, now),
    };
  });
  const doomed = new Set<string>(scored.filter((e) => e.expired).map((e) => e.key));
  const live = scored.filter((e) => !e.expired);
  let totalBytes = live.reduce((sum, e) => sum + e.byteSize, 0);
  if (live.length > OFFLINE_CHUNK_MAX_ENTRIES || totalBytes > OFFLINE_CHUNK_QUOTA_BYTES) {
    live.sort((a, b) => a.lastAccessAt - b.lastAccessAt); // LRU first
    let remaining = live.length;
    for (const entry of live) {
      if (remaining <= OFFLINE_CHUNK_MAX_ENTRIES && totalBytes <= OFFLINE_CHUNK_QUOTA_BYTES) break;
      doomed.add(entry.key);
      remaining -= 1;
      totalBytes -= entry.byteSize;
    }
  }
  return deleteKeys([...doomed]);
}

/** Drop every cached page except the live window (mirrors RAM GC on disk). */
export function pruneOfflineOutside(productId: string, keepPages: number[]): Promise<void> {
  return openDb().then((db) => {
    if (!db) return;
    const keep = new Set(keepPages.map((p) => chunkKey(productId, p)));
    try {
      const store = db.transaction(CHUNK_STORE, 'readwrite').objectStore(CHUNK_STORE);
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        if (typeof c.key === 'string' && c.key.startsWith(`${productId}::`) && !keep.has(c.key)) c.delete();
        c.continue();
      };
    } catch {
      // Prune is hygiene — never fail the reader.
    }
  });
}

/** Queue a progress sync while offline; replayed on reconnect (BDD-3). */
export function queueProgressOffline(entry: QueuedProgress): Promise<void> {
  return tx(PROGRESS_QUEUE, 'readwrite', (s) => s.add(entry)).then(() => undefined);
}

/** Drain the queued progress entries (caller POSTs each, then clears). */
export function peekQueuedProgress(): Promise<QueuedProgress[]> {
  return tx<QueuedProgress[]>(PROGRESS_QUEUE, 'readonly', (s) => s.getAll()).then((rows) => rows ?? []);
}

export function clearQueuedProgress(): Promise<void> {
  return tx(PROGRESS_QUEUE, 'readwrite', (s) => s.clear()).then(() => undefined);
}
