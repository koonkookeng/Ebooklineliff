// SSOT Phase 062 §6.1 + Phase 167 D18 — PwaOfflineHost (single SW + banner mount point)
// Canonical: apps/frontend/components/pwa/PwaOfflineHost.tsx
// - Null-render host: registers the SW once, flushes legacy Phase 062 queue
//   and Phase 167 offline_queue on mount when online, and renders the
//   OfflineIndicator (which self-nulls when online/idle).
// - Mounted once in the root layout → covers LIFF + Web segments.
// - Phase 167: observes Core Web Vitals via the telemetry beacon. Zero new deps.
'use client';

import { useEffect } from 'react';
import { initServiceWorker } from '../../lib/pwa/sw-register';
import { flushSyncQueue } from '../../lib/pwa/background-sync';
import { replayPwaOfflineQueue } from '../../lib/pwa/sync-queue';
import { initPwaWebVitalsTelemetry } from '../../lib/pwa/telemetry';
import { OfflineIndicator } from './offline-indicator';

export function PwaOfflineHost() {
  useEffect(() => {
    const stopVitals = initPwaWebVitalsTelemetry();
    void initServiceWorker().then(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        void flushSyncQueue();
        void replayPwaOfflineQueue();
      }
    });
    return () => stopVitals();
  }, []);
  return <OfflineIndicator />;
}

export default PwaOfflineHost;
