'use client';

// SSOT Phase 168 — Sticky Mini Video Player (persistent across route transitions)
// Canonical: apps/frontend/presentation/client-pwa/StickyMiniVideoPlayer.tsx

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { enqueueProgress } from '../../infrastructure/client-pwa/idb-client';
import styles from './client-pwa.module.css';

export interface MiniPlayerState {
  active: boolean;
  tenantId?: string;
  lessonId: string;
  productId?: string;
  title: string;
  currentTime: number;
  duration: number;
  playing: boolean;
  returnUrl: string;
}

let recordIdFallbackCounter = 0;

function createRecordId(): string {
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
  recordIdFallbackCounter += 1;
  return `${Date.now().toString(36)}-${recordIdFallbackCounter.toString(36)}`;
}

const EMPTY_STATE: MiniPlayerState = {
  active: false,
  tenantId: undefined,
  lessonId: '',
  title: '',
  currentTime: 0,
  duration: 0,
  playing: false,
  returnUrl: '/',
};

type Listener = (state: MiniPlayerState) => void;

let playerState: MiniPlayerState = { ...EMPTY_STATE };
const listeners = new Set<Listener>();

export function broadcastMiniPlayerState(patch: Partial<MiniPlayerState>): void {
  playerState = { ...playerState, ...patch };
  listeners.forEach((fn) => fn(playerState));
}

export function closeMiniPlayerState(): void {
  playerState = { ...EMPTY_STATE };
  listeners.forEach((fn) => fn(playerState));
}

export function subscribeMiniPlayer(fn: Listener): () => void {
  listeners.add(fn);
  fn(playerState);
  return () => listeners.delete(fn);
}

export function useMiniPlayerState(): MiniPlayerState {
  const [state, setState] = useState<MiniPlayerState>(playerState);
  useEffect(() => subscribeMiniPlayer(setState), []);
  return state;
}

export function StickyMiniVideoPlayer() {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const state = useMiniPlayerState();
  const [current, setCurrent] = useState(state.currentTime);

  useEffect(() => {
    setCurrent(state.currentTime);
  }, [state.currentTime]);

  if (!state.active) return null;
  if (pathname.startsWith('/player') || pathname.includes('/lesson/')) return null;

  const progress =
    state.duration > 0 ? Math.min(100, (current / state.duration) * 100) : 0;

  async function handleClose() {
    try {
      await enqueueProgress({
        id: createRecordId(),
        tenantId: state.tenantId || 'default',
        productId: state.productId ?? state.lessonId,
        lessonId: state.lessonId,
        kind: 'VIDEO_TIMESTAMP',
        position: Math.floor(current),
        idempotencyKey: createRecordId(),
        createdAt: Date.now(),
        retryCount: 0,
      });
    } catch {
      // ignore: mini player still closes even if IDB is unavailable
    }
    closeMiniPlayerState();
  }

  function handleExpand() {
    closeMiniPlayerState();
    router.push(state.returnUrl || `/player/${state.lessonId}`);
  }

  return (
    <div className={styles.miniPlayer} data-sticky-mini-video-player="true">
      <div
        className={styles.miniProgress}
        style={{ ['--progress' as string]: `${progress}%`, width: `${progress}%` }}
      />
      <div className={styles.miniControls}>
        <button
          type="button"
          className={styles.miniBtn}
          aria-label={state.playing ? 'หยุดชั่วคราว' : 'เล่น'}
          onClick={() =>
            broadcastMiniPlayerState({ playing: !state.playing })
          }
        >
          {state.playing ? '⏸' : '▶'}
        </button>
        <span style={{ fontSize: 12, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {state.title || state.lessonId}
        </span>
        <button
          type="button"
          className={styles.miniBtn}
          aria-label="ขยายกลับไปหน้าเดิม"
          onClick={handleExpand}
        >
          ⤢
        </button>
        <button
          type="button"
          className={styles.miniBtn}
          aria-label="ปิด"
          onClick={() => void handleClose()}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export function MiniPlayerHost() {
  return <StickyMiniVideoPlayer />;
}

export default StickyMiniVideoPlayer;
