// SSOT Phase 077 Task 7 — Buyer LIFF tracking page (Sovereign Apex)
// Thin server entry: client island owns data fetching/state.
import React, { Suspense } from 'react';
import TrackingClient from '../../../../../components/orders/TrackingClient';

export default function LiffTrackingPage() {
  return (
    <Suspense
      fallback={
        <main
          style={{ minHeight: '100dvh', background: '#070d1a' }}
          aria-busy="true"
          aria-label="กำลังโหลดหน้าติดตามพัสดุ"
        />
      }
    >
      <TrackingClient />
    </Suspense>
  );
}
