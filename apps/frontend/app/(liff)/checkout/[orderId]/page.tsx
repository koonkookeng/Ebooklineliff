// SSOT screenshot/allpage.md (group 3) — /checkout/[orderId]
// Thin server entry: sovereign checkout client island owns 5-state flow.
import React, { Suspense } from 'react';
import { OrderCheckout } from '@/components/checkout/OrderCheckout';

export default function OrderCheckoutPage() {
  return (
    <Suspense
      fallback={
        <main aria-busy="true" aria-live="polite">
          <p>กำลังโหลดหน้าชำระเงิน…</p>
        </main>
      }
    >
      <OrderCheckout />
    </Suspense>
  );
}
