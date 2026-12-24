// SSOT Phase 041 §6 — LIFF reader route with immersive controls (RAM < 30MB)
// Canonical: apps/frontend/app/(liff)/reader/[productId]/page.tsx
import { Suspense } from 'react';
import { ReaderPageClient } from '../../../../components/reader/ReaderPageClient';

export default async function LiffReaderPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          data-state="LIFF_INIT"
          style={{ minHeight: '100dvh', background: '#070d1a', color: '#e2e8f0' }}
        >
          กำลังเตรียม Reader...
        </main>
      }
    >
      <ReaderPageClient productId={productId} />
    </Suspense>
  );
}
