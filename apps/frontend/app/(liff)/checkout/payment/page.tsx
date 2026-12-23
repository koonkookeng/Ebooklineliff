// SSOT Phase 015 §6 — LIFF payment page (dynamic QR + slip dropzone, 5 states)
// Canonical: apps/frontend/app/(liff)/checkout/payment/page.tsx
// Takes ?orderId=&tenant=&amount= ; QR via PromptPayQRWidget (fractional +
// TTL + regenerate), slip via SlipUploadZone (compressed atomic verify).
'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PromptPayQRWidget } from '../../../../components/checkout/PromptPayQRWidget';
import { SlipUploadZone } from '../../../../components/checkout/slip-upload-zone';
import { ErrorState, Skeleton } from '../../../../components/ui';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function LiffPaymentInner() {
  const params = useSearchParams();
  const orderId = params.get('orderId') ?? '';
  const tenantId = params.get('tenant') ?? 'default';
  const amount = Number(params.get('amount') ?? '0');
  const [uiState] = useState<UiState>(orderId ? 'IDLE' : 'ERROR');

  if (!orderId) {
    return (
      <main className="mx-auto max-w-md px-4 py-6">
        <ErrorState
          title="ไม่พบคำสั่งซื้อ"
          description="กรุณากลับไปหน้า checkout เพื่อสร้างคำสั่งซื้อใหม่"
          supportHref="/checkout"
          supportLabel="กลับไปหน้า checkout"
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-6 space-y-4" data-ui-state={uiState}>
      <PromptPayQRWidget orderId={orderId} />
      <SlipUploadZone
        orderId={orderId}
        tenantId={tenantId}
        expectedAmount={Number.isFinite(amount) ? amount : 0}
        onSuccessNavigateUrl="/library"
      />
    </main>
  );
}

export default function LiffPaymentPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-4 py-6" aria-busy="true"><Skeleton variant="card" count={2} /></main>}>
      <LiffPaymentInner />
    </Suspense>
  );
}
