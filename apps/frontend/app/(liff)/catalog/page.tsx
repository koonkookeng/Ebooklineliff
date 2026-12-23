// SSOT Phase 009 §6.1 — LIFF catalog discovery (5-state, RAM-guard 2-col grid)
// Canonical: apps/frontend/app/(liff)/catalog/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PredictiveSearchBar } from '../../../components/search/predictive-search-bar';
import { FacetedFilterDrawer, type CatalogFilter } from '../../../components/catalog/faceted-filter-drawer';
import { EmptyState, ErrorState, Input, Skeleton } from '../../../components/ui';
import { fetchCatalogSearch, type FacetCount, type SearchCard } from '../../../lib/product-search';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const DEFAULT_FILTER: CatalogFilter = { productTypes: [], sortBy: 'RELEVANCE', inStockOnly: false };

export default function LiffCatalogPage() {
  const [ui, setUi] = useState<UiState>('LIFF_INIT');
  const [filter, setFilter] = useState<CatalogFilter>(DEFAULT_FILTER);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<SearchCard[]>([]);
  const [facets, setFacets] = useState<FacetCount[]>([]);
  const [drawer, setDrawer] = useState(false);

  // LIFF_INIT is a real mount state, not a dead enum member.
  useEffect(() => {
    setUi('IDLE');
  }, []);

  const run = useCallback(async (q: string, f: CatalogFilter) => {
    setUi('LOADING');
    try {
      const res = await fetchCatalogSearch({
        query: q || undefined,
        productTypes: f.productTypes,
        minPrice: f.minPrice,
        maxPrice: f.maxPrice,
        ratingMin: f.ratingMin,
        sortBy: f.sortBy,
        inStockOnly: f.inStockOnly,
        page: 1,
        limit: 12,
      });
      setItems(res.items);
      setFacets(res.facets);
      setUi('SUCCESS');
    } catch {
      setItems([]);
      setUi('ERROR');
    }
  }, []);

  useEffect(() => {
    if (ui === 'LIFF_INIT') return;
    void run(query, filter);
  }, [ui === 'IDLE', query, filter.productTypes.join(','), filter.sortBy, filter.minPrice, filter.maxPrice, filter.ratingMin, filter.inStockOnly]);

  if (ui === 'LIFF_INIT') {
    return (
      <main className="px-4 py-6" aria-busy="true">
        <h1 className="text-xl font-bold">แค็ตตาล็อกสินค้า</h1>
        <p className="mt-2 text-sm text-muted-foreground">กำลังเตรียมแค็ตตาล็อก…</p>
      </main>
    );
  }

  return (
    <main className="px-4 py-4" style={{ '--primary-color': 'var(--primary-color, #16a34a)' } as React.CSSProperties}>
      <h1 className="text-xl font-bold">แค็ตตาล็อกสินค้า</h1>
      <PredictiveSearchBar liffReady initialQuery="" />
      <Input
        className="mt-3"
        aria-label="ค้นหาในแค็ตตาล็อก"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="ค้นหาหนังสือ คอร์ส และสินค้า..."
      />
      <button
        type="button"
        onClick={() => setDrawer(true)}
        className="mt-3 rounded-full border px-4 py-1.5 text-sm"
      >
        ตัวกรอง{filter.productTypes.length > 0 && ` (${filter.productTypes.length})`}
      </button>

      {ui === 'LOADING' && (
        <div className="mt-4 grid grid-cols-2 gap-3" aria-busy="true">
          <Skeleton variant="card" count={4} />
        </div>
      )}
      {ui === 'ERROR' && (
        <ErrorState
          title="ไม่สามารถโหลดแค็ตตาล็อกได้"
          description="กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่"
          onRetry={() => {
            setFilter(DEFAULT_FILTER);
            setQuery('');
            void run('', DEFAULT_FILTER);
          }}
        />
      )}
      {ui === 'SUCCESS' && items.length === 0 && (
        <EmptyState
          title="ไม่พบสินค้าที่ตรงกับเงื่อนไข"
          description="ลองล้างตัวกรองหรือค้นหาด้วยคำอื่น"
          actionLabel="ล้างตัวกรอง"
          onAction={() => setFilter(DEFAULT_FILTER)}
        />
      )}
      {ui === 'SUCCESS' && items.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {items.map((it) => (
            <Link key={it.id} href={`/catalog/${it.slug}`} className="overflow-hidden rounded-lg border">
              <img src={it.coverImageUrl} alt={it.title} loading="lazy" className="h-32 w-full object-cover" />
              <div className="p-2">
                <p className="truncate text-xs font-medium">{it.title}</p>
                <p className="text-sm font-bold text-primary">฿{it.price}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <FacetedFilterDrawer
        open={drawer}
        filter={filter}
        facets={facets}
        onChange={setFilter}
        onClose={() => setDrawer(false)}
        onClear={() => setFilter(DEFAULT_FILTER)}
      />
    </main>
  );
}
