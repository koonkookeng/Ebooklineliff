// SSOT Phase 018 §6 — LIFF My Library route (2-col RAM-guard grid)
// Canonical: apps/frontend/app/(liff)/library/page.tsx
'use client';

import React, { Suspense } from 'react';
import { MyLibraryView } from '../../../components/library/MyLibraryView';

export default function LiffLibraryPage() {
  return (
    <Suspense fallback={<main className="px-3 py-6" aria-busy="true"><div className="h-32 rounded-2xl bg-gray-100 animate-pulse" /></main>}>
      <main className="px-3">
        <MyLibraryView gridClass="grid grid-cols-2 gap-3 mt-4" />
      </main>
    </Suspense>
  );
}
