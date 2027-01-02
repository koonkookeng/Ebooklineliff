// SSOT Phase 168 — IndexedDB Client for omni-apex-client-v1
// Canonical: apps/frontend/infrastructure/client-pwa/idb-client.ts

import { CLIENT_PWA_DB_NAME, CLIENT_PWA_DB_VERSION } from '../../domain/client-pwa/constants/client-pwa.constants';
import type { ProgressSyncEvent } from '../../domain/client-pwa/schemas/client-pwa.schema';

export async function openClientDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const request = indexedDB.open(CLIENT_PWA_DB_NAME, CLIENT_PWA_DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains('progress_queue')) {
        db.createObjectStore('progress_queue', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('preview_pages')) {
        db.createObjectStore('preview_pages', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('ui_prefs')) {
        db.createObjectStore('ui_prefs', { keyPath: 'key' });
      }
    };
  });
}

export async function enqueueProgress(event: ProgressSyncEvent): Promise<void> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('progress_queue', 'readwrite');
    const store = tx.objectStore('progress_queue');
    const req = store.put(event);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve();
  });
}

export async function getProgressQueue(): Promise<ProgressSyncEvent[]> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('progress_queue', 'readonly');
    const store = tx.objectStore('progress_queue');
    const req = store.getAll();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result ?? []);
  });
}

export async function removeProgressRecord(id: string): Promise<void> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('progress_queue', 'readwrite');
    const store = tx.objectStore('progress_queue');
    const req = store.delete(id);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve();
  });
}

export async function savePreviewPage(key: string, blob: Blob, ttlMs = 86400000): Promise<void> {
  const db = await openClientDb();
  const expiresAt = Date.now() + ttlMs;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('preview_pages', 'readwrite');
    const store = tx.objectStore('preview_pages');
    const req = store.put({ key, blob, expiresAt });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve();
  });
}

export async function getPreviewPage(key: string): Promise<Blob | null> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('preview_pages', 'readonly');
    const store = tx.objectStore('preview_pages');
    const req = store.get(key);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const record = req.result;
      if (!record) {
        resolve(null);
        return;
      }
      if (record.expiresAt && Date.now() > record.expiresAt) {
        // Expired; trigger delete and return null
        void removePreviewPage(key);
        resolve(null);
        return;
      }
      resolve(record.blob ?? null);
    };
  });
}

export async function removePreviewPage(key: string): Promise<void> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('preview_pages', 'readwrite');
    const store = tx.objectStore('preview_pages');
    const req = store.delete(key);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve();
  });
}

export async function setUiPref(key: string, value: unknown): Promise<void> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('ui_prefs', 'readwrite');
    const store = tx.objectStore('ui_prefs');
    const req = store.put({ key, value, updatedAt: Date.now() });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve();
  });
}

export async function getUiPref<T = unknown>(key: string): Promise<T | null> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('ui_prefs', 'readonly');
    const store = tx.objectStore('ui_prefs');
    const req = store.get(key);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result?.value ?? null);
  });
}

export async function clearClientDb(): Promise<void> {
  const db = await openClientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['progress_queue', 'preview_pages', 'ui_prefs'], 'readwrite');
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve();
    tx.objectStore('progress_queue').clear();
    tx.objectStore('preview_pages').clear();
    tx.objectStore('ui_prefs').clear();
  });
}

/** Spec alias: idb.clear() wipes progress_queue, preview_pages, and ui_prefs. */
export async function clear(): Promise<void> {
  await clearClientDb();
}
