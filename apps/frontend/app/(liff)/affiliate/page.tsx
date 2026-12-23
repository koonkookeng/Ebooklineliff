// SSOT Phase 079 Task 4 + Phase 166 §2.3 (A9) — LIFF Affiliate Partner Hub
// Canonical: apps/frontend/app/(liff)/affiliate/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAffiliateHub } from '../../../hooks/useAffiliateHub';
import { AffiliateDashboard } from '../../../components/affiliate/AffiliateDashboard';
import { LineFlexShareButton } from '../../../components/affiliate/LineFlexShareButton';
import { EmptyState, ErrorState, Input, Skeleton } from '../../../components/ui';

function AffiliateInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [productId, setProductId] = useState(params.get('product') ?? '');
  const { status, error, dashboard, retry } = useAffiliateHub(slug);

  if (status === 'LIFF_INIT' || status === 'LOADING') {
    return (
      <main className="p-4 flex flex-col gap-4" aria-busy="true">
        <Skeleton width="40%" />
        <Skeleton variant="card" count={2} />
      </main>
    );
  }
  if (status === 'ERROR') {
    return (
      <main className="p-4">
        <ErrorState
          title="โหลด Affiliate Hub ไม่สำเร็จ"
          description={error ?? 'กรุณาลองใหม่อีกครั้ง'}
          onRetry={retry}
        />
      </main>
    );
  }
  if (!dashboard) {
    return (
      <main className="p-4">
        <EmptyState
          title="ยังไม่มีข้อมูลพาร์ทเนอร์"
          description="เริ่มแชร์ลิงก์สินค้าของคุณเพื่อสร้างรายได้ค่าคอมมิชชัน"
        />
      </main>
    );
  }

  return (
    <main className="p-4 flex flex-col gap-4">
      <h1 className="text-xl font-bold">Affiliate Partner Hub</h1>
      <AffiliateDashboard slug={slug} initial={dashboard} />
      <h2 className="text-base font-semibold">ป้ายยาสินค้า</h2>
      <Input
        aria-label="Product ID สำหรับสร้างข้อความแชร์"
        placeholder="Product ID (uuid)"
        value={productId}
        onChange={(e) => setProductId(e.target.value)}
      />
      {productId && <LineFlexShareButton slug={slug} productId={productId} productTitle="แนะนำสิ่งนี้ให้คุณ" />}
    </main>
  );
}

export default function LiffAffiliatePage() {
  return (
    <Suspense
      fallback={
        <main className="p-4" aria-busy="true">
          <Skeleton variant="card" count={2} />
        </main>
      }
    >
      <AffiliateInner />
    </Suspense>
  );
}
