// SSOT Phase 010 §6.1 — LIFF storefront home (shared component, RAM-guard feed)
// Canonical: apps/frontend/app/(liff)/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { StorefrontHome, type StorefrontUiState } from '../../../components/storefront/StorefrontHome';
import { BottomTabNav } from '../../../components/navigation/BottomTabNav';
import { fetchStorefrontFeed, type StorefrontFeed } from '../../../lib/storefront';

const EMPTY_FEED: StorefrontFeed = {
  banners: [],
  categories: [],
  featuredProducts: [],
  bestsellerProducts: [],
  newReleases: [],
};

function LiffHomeInner() {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? 'default';
  const [feed, setFeed] = useState<StorefrontFeed>(EMPTY_FEED);
  const [uiState, setUiState] = useState<StorefrontUiState>('LIFF_INIT');

  const load = useCallback(async () => {
    setUiState('LOADING');
    try {
      const data = await fetchStorefrontFeed(tenantId);
      setFeed(data);
      setUiState('SUCCESS');
    } catch {
      setUiState('ERROR');
    }
  }, [tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="px-3">
      <StorefrontHome
        banners={feed.banners}
        products={feed.newReleases.length > 0 ? feed.newReleases : feed.featuredProducts}
        uiState={uiState}
        onRetry={load}
      />
      <div style={{ height: 'calc(72px + env(safe-area-inset-bottom, 0px))' }} aria-hidden="true" />
      <BottomTabNav />
    </main>
  );
}

export default function LiffStorefrontPage() {
  return (
    <Suspense fallback={<StorefrontHome banners={[]} products={[]} uiState="LIFF_INIT" />}>
      <LiffHomeInner />
    </Suspense>
  );
}
