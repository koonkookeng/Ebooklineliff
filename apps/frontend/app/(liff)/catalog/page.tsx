// SSOT Phase 009 §6.1 — LIFF catalog discovery (5-state, RAM-guard 2-col grid)
// Canonical: apps/frontend/app/(liff)/catalog/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PredictiveSearchBar } from '../../../components/search/predictive-search-bar';
import { FacetedFilterDrawer, type CatalogFilter } from '../../../components/catalog/faceted-filter-drawer';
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui === 'IDLE', query, filter.productTypes.join(','), filter.sortBy, filter.minPrice, filter.maxPrice, filter.ratingMin, filter.inStockOnly]);

  if (ui === 'LIFF_INIT') {
    return <main className="px-4 py-6" aria-busy="true">กำลังเตรียมแค็ตตาล็อก…</main>;
  }

  return (
    <main className="px-4 py-4" style={{ '--primary-color': 'var(--primary-color, #16a34a)' } as React.CSSProperties}>
      <PredictiveSearchBar liffReady initialQuery="" />
      <label className="mt-3 block">
        <span className="sr-only">ค้นหาในแค็ตตาล็อก</span>
        <input
          aria-label="ค้นหาในแค็ตตาล็อก"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาหนังสือ คอร์ส และสินค้า..."
          className="w-full rounded-full border px-4 py-2 text-sm"
        />
      </label>
      <button
        type="button"
        onClick={() => setDrawer(true)}
        className="mt-3 rounded-full border px-4 py-1.5 text-sm"
      >
        ตัวกรอง{filter.productTypes.length > 0 && ` (${filter.productTypes.length})`}
      </button>

      {ui === 'LOADING' && (
        <div className="mt-4 grid grid-cols-2 gap-3" aria-busy="true">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-lg bg-gray-200" />
          ))}
        </div>
      )}
      {ui === 'ERROR' && (
        <div className="mt-6 text-center" role="alert">
          <p className="text-sm text-gray-700">ไม่สามารถโหลดแค็ตตาล็อกได้</p>
          <button
            type="button"
            onClick={() => { setFilter(DEFAULT_FILTER); setQuery(''); void run('', DEFAULT_FILTER); }}
            className="mt-2 rounded-full border px-4 py-1.5 text-sm"
          >
            ลองใหม่
          </button>
        </div>
      )}
      {ui === 'SUCCESS' && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {items.map((it) => (
            <a key={it.id} href={`/catalog/${it.slug}`} className="overflow-hidden rounded-lg border">
              {/* eslint-disable-next-line @next/next/no-img-element — R2 zero-egress + LIFF RAM budget */}
              <img src={it.coverImageUrl} alt="" loading="lazy" className="h-32 w-full object-cover" />
              <div className="p-2">
                <p className="truncate text-xs font-medium">{it.title}</p>
                <p className="text-sm font-bold text-emerald-600">฿{it.price}</p>
              </div>
            </a>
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
