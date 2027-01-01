// SSOT Phase 062 §6.1/§2.2 + Phase 167 D17/D18 — Service worker registration lifecycle
// Canonical: apps/frontend/lib/pwa/sw-register.ts
// (legacy src/frontend/lib/pwa/sw-register.ts)
// - 5 states: LIFF_INIT (probing) → IDLE (active) / LOADING (installing) →
//   SUCCESS (controlled) / ERROR (unsupported/failed + retry).
// - Phase 167 safe-update flow: a waiting worker sets `updated` and surfaces
//   the update toast; `applyServiceWorkerUpdate()` skips waiting only after
//   the user taps "อัปเดต" (never auto-reloads/corrupts forms).
// - Phase 167 messages: PWA_REPLAY_OFFLINE_QUEUE → replay queue with the 6
//   context headers; PWA_INSTALLED / PWA_ACTIVATED → telemetry events.
// - Legacy Phase 062/065 messages (ZENE_FLUSH_SYNC_QUEUE / ZENE_BULK_QUEUED)
//   remain wired. Zero new deps.
'use client';

import { flushSyncQueue } from './background-sync';
import { replayPwaOfflineQueue, type ReplayQueueResult } from './sync-queue';
import { trackPwaEvent } from './telemetry';

export type SwRegistrationState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

export interface SwStatus {
  state: SwRegistrationState;
  scope: string | null;
  updated: boolean;
}

type Listener = (s: SwStatus) => void;

const listeners = new Set<Listener>();
let current: SwStatus = { state: 'LIFF_INIT', scope: null, updated: false };
let started = false;
let registrationRef: ServiceWorkerRegistration | null = null;
let updateAccepted = false;
let updatedAtBoot = false;

function emit(): void {
  for (const fn of listeners) {
    try {
      fn(current);
    } catch {
      // listener faults never break registration
    }
  }
}

export function subscribeSwStatus(fn: Listener): () => void {
  listeners.add(fn);
  try {
    fn(current);
  } catch {
    // initial push best-effort
  }
  return () => {
    listeners.delete(fn);
  };
}

export function getSwStatus(): SwStatus {
  return current;
}

/** User-gesture update action (PwaUpdateToast). Never called automatically. */
export function applyServiceWorkerUpdate(): boolean {
  const waiting = registrationRef?.waiting;
  const target = waiting ?? registrationRef?.installing ?? null;
  if (!target) {
    if (registrationRef) {
      void registrationRef.update().catch(() => undefined);
    }
    return false;
  }
  updateAccepted = true;
  target.postMessage({ type: 'SKIP_WAITING' });
  current = { ...current, state: 'LOADING', updated: false };
  emit();
  return true;
}

function dispatchSyncState(state: 'ONLINE' | 'OFFLINE_READY' | 'SYNCING'): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('pwa-sync-state', { detail: { state } }));
  } catch {
    // CustomEvent unsupported in very old WebViews
  }
}

export async function replayPwaQueueFromSw(): Promise<ReplayQueueResult | null> {
  dispatchSyncState('SYNCING');
  try {
    const result = await replayPwaOfflineQueue();
    const online = typeof navigator === 'undefined' ? true : navigator.onLine;
    dispatchSyncState(online ? 'ONLINE' : 'OFFLINE_READY');
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('pwa-offline-queue-synced', { detail: result }));
      } catch {
        // ignore
      }
    }
    return result;
  } catch {
    const online = typeof navigator === 'undefined' ? true : navigator.onLine;
    dispatchSyncState(online ? 'ONLINE' : 'OFFLINE_READY');
    return null;
  }
}

function onServiceWorkerMessage(event: MessageEvent): void {
  const data = event.data as { type?: string; version?: string; payload?: { unreadCount?: unknown } } | null;
  if (!data || typeof data.type !== 'string') return;
  if (data.type === 'ZENE_FLUSH_SYNC_QUEUE' || data.type === 'ZENE_BULK_QUEUED') {
    void flushSyncQueue();
    return;
  }
  if (data.type === 'PWA_REPLAY_OFFLINE_QUEUE') {
    void replayPwaQueueFromSw();
    return;
  }
  if (data.type === 'PWA_INSTALLED') {
    trackPwaEvent({ event: 'sw_install_success', data: { version: data.version ?? 'unknown' } });
    return;
  }
  if (data.type === 'PWA_ACTIVATED') {
    trackPwaEvent({ event: 'sw_activate', data: { version: data.version ?? 'unknown' } });
    return;
  }
  if (data.type === 'PWA_PUSH_RECEIVED') {
    try {
      window.dispatchEvent(new CustomEvent('pwa-push-received', { detail: data.payload ?? null }));
    } catch {
      // ignore
    }
  }
}

export async function initServiceWorker(): Promise<SwStatus> {
  if (started) return current;
  started = true;
  try {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      current = { state: 'ERROR', scope: null, updated: false };
      emit();
      return current;
    }
    current = { state: 'LOADING', scope: null, updated: false };
    emit();
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    registrationRef = reg;
    const hasController = Boolean(navigator.serviceWorker.controller);
    const waiting = Boolean(reg.waiting);
    if (waiting) updatedAtBoot = true;
    current = { state: 'IDLE', scope: reg.scope, updated: waiting };
    emit();
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state !== 'installed') return;
        // First install has no controller → not an "update available" prompt.
        if (!navigator.serviceWorker.controller) return;
        updatedAtBoot = true;
        current = { ...current, updated: true };
        emit();
      });
    });
    navigator.serviceWorker.addEventListener('message', onServiceWorkerMessage);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const shouldReload = updateAccepted;
      updateAccepted = false;
      current = { state: 'SUCCESS', scope: reg.scope, updated: false };
      emit();
      if (shouldReload && typeof window !== 'undefined') {
        window.location.reload();
      }
    });
    if (navigator.serviceWorker.controller) {
      current = { state: 'SUCCESS', scope: reg.scope, updated: updatedAtBoot };
      emit();
    }
    window.addEventListener('online', () => {
      void flushSyncQueue();
      void replayPwaQueueFromSw();
    });
    return current;
  } catch {
    current = { state: 'ERROR', scope: null, updated: false };
    emit();
    return current;
  }
}
