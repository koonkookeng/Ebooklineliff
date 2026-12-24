// SSOT Phase 009 §6.1 — Dynamic faceted filter drawer (URL-synced, no full re-render)
// Canonical: apps/frontend/components/catalog/faceted-filter-drawer.tsx
'use client';

import React, { useCallback } from 'react';
import styles from './faceted-filter-drawer.module.css';

export interface CatalogFilter {
  productTypes: string[];
  minPrice?: number;
  maxPrice?: number;
  ratingMin?: number;
  sortBy: string;
  inStockOnly: boolean;
}

interface Props {
  open: boolean;
  filter: CatalogFilter;
  facets: Array<{ facetName: string; value: string; count: number }>;
  onChange: (next: CatalogFilter) => void;
  onClose: () => void;
  onClear: () => void;
}

export const PRODUCT_TYPE_OPTIONS = [
  'PHYSICAL_BOOK',
  'EBOOK',
  'ELEARNING_COURSE',
  'LIVE_CLASS',
  'HYBRID_BUNDLE',
] as const;

export const SORT_OPTIONS = [
  { value: 'RELEVANCE', label: 'เกี่ยวข้องที่สุด' },
  { value: 'NEWEST', label: 'ใหม่ล่าสุด' },
  { value: 'PRICE_ASC', label: 'ราคาต่ำ → สูง' },
  { value: 'PRICE_DESC', label: 'ราคาสูง → ต่ำ' },
  { value: 'RATING', label: 'คะแนนสูงสุด' },
  { value: 'POPULARITY', label: 'ยอดนิยม' },
] as const;

function facetCount(facets: Props['facets'], name: string, value: string): number | null {
  const f = facets.find((x) => x.facetName === name && x.value === value);
  return f ? f.count : null;
}

export function FacetedFilterDrawer({ open, filter, facets, onChange, onClose, onClear }: Props) {
  const toggleType = useCallback(
    (t: string) => {
      const has = filter.productTypes.includes(t);
      onChange({
        ...filter,
        productTypes: has ? filter.productTypes.filter((x) => x !== t) : [...filter.productTypes, t],
      });
    },
    [filter, onChange],
  );

  if (!open) return null;
  return (
    <div role="dialog" aria-label="ตัวกรองสินค้า" className={styles.overlay}>
      <button type="button" className={styles.scrim} onClick={onClose} aria-label="ปิดตัวกรอง" />
      <aside className={styles.panel}>
        <div className={styles.head}>
          <h2 className={styles.title}>ตัวกรอง</h2>
          <button type="button" onClick={onClear} className={styles.clearLink}>
            ล้างตัวกรอง
          </button>
        </div>

        <section className={styles.section}>
          <p className={styles.label}>ประเภทสินค้า</p>
          <div className={styles.chips}>
            {PRODUCT_TYPE_OPTIONS.map((t) => {
              const active = filter.productTypes.includes(t);
              const count = facetCount(facets, 'productType', t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleType(t)}
                  className={styles.chip}
                  data-active={active}
                >
                  {t}
                  {count !== null && <span> ({count})</span>}
                </button>
              );
            })}
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.row2}>
            <label className={styles.field}>
              ราคาต่ำสุด
              <input
                type="number"
                min={0}
                value={filter.minPrice ?? ''}
                onChange={(e) =>
                  onChange({ ...filter, minPrice: e.target.value === '' ? undefined : Number(e.target.value) })
                }
                className={styles.input}
              />
            </label>
            <label className={styles.field}>
              ราคาสูงสุด
              <input
                type="number"
                min={0}
                value={filter.maxPrice ?? ''}
                onChange={(e) =>
                  onChange({ ...filter, maxPrice: e.target.value === '' ? undefined : Number(e.target.value) })
                }
                className={styles.input}
              />
            </label>
          </div>
        </section>

        <section className={styles.section}>
          <p className={styles.label}>คะแนนขั้นต่ำ</p>
          <div className={styles.ratingRow}>
            {[0, 3, 4, 4.5].map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={filter.ratingMin === r}
                onClick={() => onChange({ ...filter, ratingMin: r === 0 ? undefined : r })}
                className={styles.chip}
                data-active={(filter.ratingMin ?? 0) === r}
              >
                {r === 0 ? 'ทั้งหมด' : `≥ ${r}★`}
              </button>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <label className={styles.field}>
            เรียงตาม
            <select
              value={filter.sortBy}
              onChange={(e) => onChange({ ...filter, sortBy: e.target.value })}
              className={styles.select}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={filter.inStockOnly}
              onChange={(e) => onChange({ ...filter, inStockOnly: e.target.checked })}
            />
            เฉพาะสินค้าพร้อมขาย
          </label>
        </section>

        <button type="button" onClick={onClose} className={styles.applyBtn}>
          แสดงผลลัพธ์
        </button>
      </aside>
    </div>
  );
}

export default FacetedFilterDrawer;
