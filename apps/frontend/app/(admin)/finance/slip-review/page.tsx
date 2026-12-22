// SSOT Phase 153 §6 Task 153.10 — Admin slip review console page.
// Canonical: apps/frontend/app/(admin)/finance/slip-review/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlipAuditWorkbench } from '@/components/finance/SlipAuditWorkbench';

function SlipReviewInner() {
  const params = useSearchParams();
  return <SlipAuditWorkbench tenant={params.get('tenant') ?? 'default'} />;
}

export default function SlipReviewPage() {
  return (
    <Suspense fallback={<p>กำลังโหลดคอนโซลตรวจสลิป…</p>}>
      <SlipReviewInner />
    </Suspense>
  );
}
