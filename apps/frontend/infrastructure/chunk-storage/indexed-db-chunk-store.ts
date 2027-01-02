// SSOT Phase 169 §2.1 — Tenant-isolated IndexedDB chunk manifest store
// Canonical: apps/frontend/infrastructure/chunk-storage/indexed-db-chunk-store.ts
// - Database `omni-apex-chunk-v1`, object store `chunk_manifests` keyed by
//   `${tenantId}:${uploadId}` so switching tenants can never resume another
//   company's upload manifest.
// - Zero-dep hand-rolled IndexedDB (no `idb` dependency).
import {
  CREATOR_CHUNK_STORE,
  CREATOR_PWA_DB_NAME,
  CREATOR_PWA_DB_VERSION,
  assertTenantIsolation,
  type ChunkUploadManifest,
} from '../../domain/creator/creator.types';
import type { ChunkStorePort } from '../../application/studio-upload/chunk-upload-orchestrator';

export function chunkManifestKey(tenantId: string, uploadId: string): string {
  return `${tenantId}:${uploadId}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const request = indexedDB.open(CREATOR_PWA_DB_NAME, CREATOR_PWA_DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(CREATOR_CHUNK_STORE)) {
        db.createObjectStore(CREATOR_CHUNK_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('upload_drafts')) {
        db.createObjectStore('upload_drafts', { keyPath: 'key' });
      }
    };
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
  });
}

export interface IndexedDbChunkStore extends ChunkStorePort {
  listManifests(tenantId: string): Promise<ChunkUploadManifest[]>;
  clearTenant(tenantId: string): Promise<void>;
  clearAll(): Promise<void>;
}

export function createIndexedDbChunkStore(): IndexedDbChunkStore {
  return {
    async saveManifest(manifest) {
      const db = await openDb();
      try {
        const tx = db.transaction(CREATOR_CHUNK_STORE, 'readwrite');
        tx.objectStore(CREATOR_CHUNK_STORE).put({
          ...manifest,
          key: chunkManifestKey(manifest.tenantId, manifest.uploadId),
        });
        await txDone(tx);
      } finally {
        db.close();
      }
    },

    async loadManifest(tenantId, uploadId) {
      const db = await openDb();
      try {
        const tx = db.transaction(CREATOR_CHUNK_STORE, 'readonly');
        const req = tx.objectStore(CREATOR_CHUNK_STORE).get(chunkManifestKey(tenantId, uploadId));
        const record = await new Promise<ChunkUploadManifest | undefined>((resolve, reject) => {
          req.onsuccess = () => resolve(req.result as ChunkUploadManifest | undefined);
          req.onerror = () => reject(req.error);
        });
        if (!record) return null;
        assertTenantIsolation(record.tenantId, tenantId);
        return record;
      } finally {
        db.close();
      }
    },

    async deleteManifest(tenantId, uploadId) {
      const db = await openDb();
      try {
        const tx = db.transaction(CREATOR_CHUNK_STORE, 'readwrite');
        tx.objectStore(CREATOR_CHUNK_STORE).delete(chunkManifestKey(tenantId, uploadId));
        await txDone(tx);
      } finally {
        db.close();
      }
    },

    async listManifests(tenantId) {
      const db = await openDb();
      try {
        const tx = db.transaction(CREATOR_CHUNK_STORE, 'readonly');
        const req = tx.objectStore(CREATOR_CHUNK_STORE).getAll();
        const rows = await new Promise<ChunkUploadManifest[]>((resolve, reject) => {
          req.onsuccess = () => resolve((req.result ?? []) as ChunkUploadManifest[]);
          req.onerror = () => reject(req.error);
        });
        return rows.filter((row) => row.tenantId === tenantId);
      } finally {
        db.close();
      }
    },

    async clearTenant(tenantId) {
      const db = await openDb();
      try {
        const tx = db.transaction(CREATOR_CHUNK_STORE, 'readwrite');
        const store = tx.objectStore(CREATOR_CHUNK_STORE);
        const req = store.getAll();
        const rows = await new Promise<ChunkUploadManifest[]>((resolve, reject) => {
          req.onsuccess = () => resolve((req.result ?? []) as ChunkUploadManifest[]);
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

    async clearAll() {
      const db = await openDb();
      try {
        const tx = db.transaction([CREATOR_CHUNK_STORE, 'upload_drafts'], 'readwrite');
        tx.objectStore(CREATOR_CHUNK_STORE).clear();
        tx.objectStore('upload_drafts').clear();
        await txDone(tx);
      } finally {
        db.close();
      }
    },
  };
}

/** Register Background Sync for resumable uploads (best-effort). */
export async function registerChunkUploadBackgroundSync(tag = 'sync-chunk-upload'): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sync = (reg as ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } }).sync;
    if (!sync) return false;
    await sync.register(tag);
    return true;
  } catch {
    return false;
  }
}
