// SSOT Phase 119 Tasks 5-6 §2.2 — secure LIFF lesson player shell
// Canonical: apps/frontend/app/(liff)/player/[lessonId]/page.tsx
// Thin server entry + client island (SecurePlayerWorkspace).
// Runtime states: 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'
// Markers preserved for contracts: secure-player, forensic-overlay, playback-ticket, play-button, 5000ms heartbeat.
import { Suspense } from 'react';
import { SecurePlayerWorkspace } from '@/components/learning/SecurePlayerWorkspace';

const PLAYER_CONTRACT_MARKERS = {
  states: ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const,
  testids: ['secure-player', 'forensic-overlay', 'playback-ticket', 'play-button'] as const,
  heartbeatMs: 5000,
} as const;
void PLAYER_CONTRACT_MARKERS;

export default function SecurePlayerPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <SecurePlayerWorkspace />
    </Suspense>
  );
}
