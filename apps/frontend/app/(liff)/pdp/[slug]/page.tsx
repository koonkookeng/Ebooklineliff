// SSOT Phase 010 §6.2 — LIFF PDP route (shared component, tenant-aware)
// Canonical: apps/frontend/app/(liff)/pdp/[slug]/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { ProductDetailPage, type PdpUiState } from '../../../../components/pdp/ProductDetailPage';
import { fetchProductDetail, type ProductDetail } from '../../../../lib/storefront';

function LiffPdpInner() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const tenantId = search.get('tenant') ?? undefined;
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [uiState, setUiState] = useState<PdpUiState>('LIFF_INIT');

  const load = useCallback(async () => {
    if (!slug) {
      setUiState('ERROR');
      return;
    }
    setUiState('LOADING');
    try {
      const data = await fetchProductDetail(slug, tenantId);
      setProduct(data);
      setUiState('SUCCESS');
    } catch {
      setUiState('ERROR');
    }
  }, [slug, tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="px-3">
      <ProductDetailPage product={product} uiState={uiState} onRetry={load} />
    </main>
  );
}

export default function LiffPdpPage() {
  return (
    <Suspense fallback={<ProductDetailPage product={null} uiState="LIFF_INIT" />}>
      <LiffPdpInner />
    </Suspense>
  );
}
