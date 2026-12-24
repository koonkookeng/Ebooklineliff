// SSOT Phase 166 — /pdp/[slug] (Sovereign Apex Product Detail Page)
// Thin server entry: metadata + client island + LIFF bottom nav.
// The Suspense fallback renders the island's 'LIFF_INIT' state while loading.
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProductDetailPage } from '../../../../components/pdp/ProductDetailPage';
import { BottomTabNav } from '../../../../components/navigation/BottomTabNav';

export const metadata: Metadata = {
  title: 'Sovereign Apex — รายละเอียดสินค้า',
  description: 'หน้ารายละเอียดสินค้า ราคา ตัวเลือก และปุ่มซื้อ บน Sovereign Apex',
};

export default function LiffPdpPage() {
  return (
    <>
      <Suspense fallback={<ProductDetailPage uiState="LIFF_INIT" />}>
        <ProductDetailPage />
      </Suspense>
      <BottomTabNav />
    </>
  );
}
