// SSOT Phase 153 §2.1 Task 153.04 — Admin receiving bank console page.
// Canonical: apps/frontend/app/(admin)/finance/receiving-banks/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ReceivingBankManager } from '@/components/finance/ReceivingBankManager';

function ReceivingBanksInner() {
  const params = useSearchParams();
  return <ReceivingBankManager tenant={params.get('tenant') ?? 'default'} />;
}

export default function ReceivingBanksPage() {
  return (
    <Suspense fallback={<p>กำลังโหลดหน้าจัดการบัญชีรับเงิน…</p>}>
      <ReceivingBanksInner />
    </Suspense>
  );
}
