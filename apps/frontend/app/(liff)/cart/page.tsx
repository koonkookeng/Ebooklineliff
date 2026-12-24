// SSOT Phase 166 — /cart (Sovereign Apex Cart & Checkout Handoff)
// Thin server entry: metadata + client island. Real cart wiring lives in CartPageClient.
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CartPageClient } from '../../../components/cart/CartPageClient';

export const metadata: Metadata = {
  title: 'ตะกร้าสินค้า | Sovereign Apex',
  description: 'ตรวจสอบรายการสินค้า สรุปยอดจากระบบ และดำเนินการชำระเงินบน Sovereign Apex',
};

export default function LiffCartPage() {
  return (
    <Suspense fallback={null}>
      <CartPageClient />
    </Suspense>
  );
}
