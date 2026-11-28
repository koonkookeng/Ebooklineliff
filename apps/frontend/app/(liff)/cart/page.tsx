// SSOT Phase 011 §6 — LIFF hybrid cart page (tenant-aware, dep-free drawer)
// Canonical: apps/frontend/app/(liff)/cart/page.tsx
'use client';

import React, { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { HybridCartDrawer } from '../../../components/cart/HybridCartDrawer';
import { cartStore } from '../../../stores/useCartStore';

function LiffCartInner() {
  const params = useSearchParams();
  const shippingAddressId = params.get('shippingAddressId') ?? undefined;

  useEffect(() => {
    cartStore.hydrate();
    void cartStore.refresh(shippingAddressId);
  }, [shippingAddressId]);

  return (
    <main className="px-3">
      <HybridCartDrawer />
    </main>
  );
}

export default function LiffCartPage() {
  return (
    <Suspense fallback={<HybridCartDrawer />}>
      <LiffCartInner />
    </Suspense>
  );
}
