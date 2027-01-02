'use client';

// SSOT Phase 168 — Progress Sync Hook (IndexedDB queue + Background Sync flush)
// Canonical: apps/frontend/application/client-pwa/use-progress-sync.ts

import { useCallback, useEffect, useState } from 'react';
import {
  enqueueProgress,
  getProgressQueue,
  removeProgressRecord,
} from '../../infrastructure/client-pwa/idb-client';
import { clientFetch } from '../../infrastructure/client-pwa/api-client';
import type { ProgressSyncEvent } from '../../domain/client-pwa/schemas/client-pwa.schema';

let uuidFallbackCounter = 0;

function uuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fall through to monotonic fallback
  }
  uuidFallbackCounter += 1;
  return `${Date.now().toString(36)}-${uuidFallbackCounter.toString(36)}`;
}

export function useProgressSync(tenantId: string = 'default') {
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const refreshCount = useCallback(async () => {
    try {
      const queue = await getProgressQueue();
      setPendingCount(queue.length);
    } catch {
      setPendingCount(0);
    }
  }, []);

  const flushQueue = useCallback(
    async (records?: ProgressSyncEvent[]) => {
      setSyncing(true);
      try {
        let queue: ProgressSyncEvent[];
        if (records) {
          queue = records;
        } else {
          try {
            queue = await getProgressQueue();
          } catch {
            queue = [];
          }
        }
        for (const record of queue) {
          const res = await clientFetch('/api/v1/progress/sync', {
            method: 'POST',
            body: JSON.stringify(record),
            idempotencyKey: record.idempotencyKey,
            personaType: 'CLIENT',
            is2faVerified: true,
          });
          if (res.ok || res.status === 409) {
            await removeProgressRecord(record.id).catch(() => undefined);
          } else if (res.status > 0) {
            // Server rejected: keep in queue with an incremented retry count.
            await enqueueProgress({ ...record, retryCount: record.retryCount + 1 }).catch(() => undefined);
          } else {
            // Network failure: keep in queue for the next online transition.
            break;
          }
        }
        await refreshCount();
      } finally {
        setSyncing(false);
      }
    },
    [refreshCount],
  );

  const enqueue = useCallback(
    async (input: {
      productId: string;
      lessonId?: string;
      kind: 'EBOOK_PAGE' | 'VIDEO_TIMESTAMP';
      position: number;
    }): Promise<ProgressSyncEvent> => {
      const record: ProgressSyncEvent = {
        id: uuid(),
        tenantId,
        productId: input.productId,
        lessonId: input.lessonId,
        kind: input.kind,
        position: input.position,
        idempotencyKey: uuid(),
        createdAt: Date.now(),
        retryCount: 0,
      };
      try {
        await enqueueProgress(record);
        await refreshCount();
        // Request background sync if supported.
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.ready.catch(() => null);
          const syncManager = (reg as unknown as { sync?: { register?: (tag: string) => Promise<void> } })?.sync;
          if (syncManager && typeof syncManager.register === 'function') {
            await syncManager.register('progress-sync').catch(() => undefined);
          }
        }
      } catch {
        // IDB unavailable in private mode; fall back to online flush below
        if (typeof navigator === 'undefined' || navigator.onLine) {
          await flushQueue([record]);
        }
      }
      return record;
    },
    [tenantId, refreshCount, flushQueue],
  );

  useEffect(() => {
    void refreshCount();
    const onOnline = () => {
      void flushQueue();
    };
    const onServiceWorkerMessage = (event: MessageEvent) => {
      const type = (event.data as { type?: string } | null)?.type;
      if (type === 'CLIENT_PROGRESS_SYNC' || type === 'ZENE_FLUSH_SYNC_QUEUE') {
        void flushQueue();
      }
    };
    window.addEventListener('online', onOnline);
    let sw: ServiceWorkerContainer | null = null;
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        sw = navigator.serviceWorker;
        sw.addEventListener('message', onServiceWorkerMessage);
      }
    } catch {
      sw = null;
    }
    return () => {
      window.removeEventListener('online', onOnline);
      sw?.removeEventListener('message', onServiceWorkerMessage);
    };
  }, [flushQueue, refreshCount]);

  return { pendingCount, syncing, enqueue, flushQueue, refreshCount };
}
