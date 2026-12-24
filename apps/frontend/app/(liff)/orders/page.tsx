// SSOT Phase 077 §2.2 — LIFF Order History (Sovereign Apex)
// Thin server entry: client island owns data fetching/state.
import React, { Suspense } from 'react';
import OrdersClient from '../../../components/orders/OrdersClient';

export default function LiffOrdersPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" aria-label="กำลังโหลดหน้าคำสั่งซื้อ" />}>
      <OrdersClient />
    </Suspense>
  );
}
