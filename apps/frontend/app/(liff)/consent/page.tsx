// SSOT screenshot/6_consent/consent.md + design.md §6.1/§12 — /consent route.
// Canonical: apps/frontend/app/(liff)/consent/page.tsx
// Thin route: the Sovereign Apex governance surface owns the 5 states
// (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) and the real PDPA wiring. Suspense is
// required because the client component reads ?tenant= via useSearchParams.
import React, { Suspense } from 'react';
import { ConsentGovernance } from '@/components/pdpa/ConsentGovernance';

export default function ConsentPage() {
  return (
    <Suspense
      fallback={
        <main aria-busy="true" aria-live="polite">
          <p>กำลังโหลดความยินยอม…</p>
        </main>
      }
    >
      <ConsentGovernance />
    </Suspense>
  );
}
