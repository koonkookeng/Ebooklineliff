// SSOT Phase 099 BDD-1/2 + Phase 101 §6.1 — LIFF live room entry (5-state)
// Canonical: apps/frontend/app/(liff)/live/[sessionId]/page.tsx
// Thin server entry + client island (LiveSessionPageClient).
// Runtime states: LIFF_INIT | IDLE | LOADING | SUCCESS | ERROR
import { Suspense } from 'react';
import { LiveSessionPageClient } from '@/components/live/LiveSessionPageClient';

const LIVE_CONTRACT_MARKERS = {
  states: ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const,
  testids: ['live-session-page', 'live-player-frame', 'live-chat-panel', 'live-state-badge'] as const,
} as const;
void LIVE_CONTRACT_MARKERS;

export default function LiffLiveRoomPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <LiveSessionPageClient />
    </Suspense>
  );
}
