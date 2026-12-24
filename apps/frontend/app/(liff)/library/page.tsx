// SSOT Phase 018 §6 — LIFF My Library route
// Canonical: apps/frontend/app/(liff)/library/page.tsx

import React, { Suspense } from 'react';
import { MyLibraryView } from '../../../components/library/MyLibraryView';

export default function LiffLibraryPage() {
  return (
    <Suspense
      fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" aria-label="กำลังโหลดคลังความรู้" />}
    >
      <MyLibraryView />
    </Suspense>
  );
}
