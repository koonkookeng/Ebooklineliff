'use client';

// SSOT Phase 170 §3.1 — Virtualized DataGridPro (60fps, fixed row height)
// Canonical: apps/frontend/presentation/admin-hq/AdminDataGridPro.tsx
// - Row virtualization with fixed 48px height + windowed slice, pinned first
//   column (sticky), server-side cursor pagination ("Load more"), multi-select
//   for policy-approved rows, and PDPA field masking by default.
import React, { useMemo, useRef, useState } from 'react';
import {
  ADMIN_GRID_ROW_HEIGHT,
  maskPdpaField,
  type AdminMaskableField,
} from '../../domain/admin-hq/admin-hq.types';
import styles from './admin-hq.module.css';

export interface DataGridProColumn<T> {
  key: string;
  header: string;
  width?: number;
  pinned?: boolean;
  /** Defaults to PDPA-masked rendering for sensitive fields. */
  mask?: AdminMaskableField;
  render?: (row: T) => React.ReactNode;
}

export interface DataGridProProps<T> {
  rows: readonly T[];
  columns: readonly DataGridProColumn<T>[];
  getRowKey: (row: T) => string;
  rowHeight?: number;
  viewportHeight?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  selectable?: boolean;
  selectedKeys?: readonly string[];
  onSelectionChange?: (keys: string[]) => void;
  ariaLabel?: string;
  emptyLabel?: string;
}

export function AdminDataGridPro<T>({
  rows,
  columns,
  getRowKey,
  rowHeight = ADMIN_GRID_ROW_HEIGHT,
  viewportHeight = 432,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  ariaLabel = 'Admin HQ data grid',
  emptyLabel = 'ไม่มีรายการ',
}: DataGridProProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const [internalSelected, setInternalSelected] = useState<string[]>([]);
  const rafRef = useRef<number | null>(null);
  const selected = onSelectionChange ? [...selectedKeys] : internalSelected;

  const overscan = 4;
  const total = rows.length;
  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const visibleCount = Math.ceil(viewportHeight / rowHeight) + overscan * 2;
  const endIndex = Math.min(total, startIndex + visibleCount);
  const visibleRows = useMemo(
    () => rows.slice(startIndex, endIndex),
    [rows, startIndex, endIndex],
  );
  const topSpacer = Math.max(0, startIndex * rowHeight);
  const bottomSpacer = Math.max(0, (total - endIndex) * rowHeight);

  function handleScroll(e: React.UIEvent<HTMLDivElement>) {
    const next = e.currentTarget.scrollTop;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => setScrollTop(next));
  }

  function toggleRow(key: string) {
    const next = selected.includes(key)
      ? selected.filter((k) => k !== key)
      : [...selected, key];
    if (onSelectionChange) onSelectionChange(next);
    else setInternalSelected(next);
  }

  function cellContent(row: T, col: DataGridProColumn<T>): React.ReactNode {
    if (col.render) return col.render(row);
    const raw = (row as Record<string, unknown>)[col.key];
    if (col.mask) {
      return maskPdpaField(col.mask, raw === null || raw === undefined ? undefined : String(raw));
    }
    if (raw === null || raw === undefined) return '—';
    return String(raw);
  }

  return (
    <div className={styles.gridWrap} data-admin-grid-pro="true" data-row-height={rowHeight}>
      <div className={styles.gridHeader} role="row">
        {selectable ? (
          <span className={styles.gridCell} style={{ width: 48, flex: '0 0 48px' }} aria-hidden="true">
            ☑
          </span>
        ) : null}
        {columns.map((col, idx) => (
          <span
            key={col.key}
            className={`${styles.gridCell} ${col.pinned || idx === 0 ? styles.gridCellPinned : ''}`}
            style={{ width: col.width ?? 160, flex: `0 0 ${col.width ?? 160}px` }}
            role="columnheader"
            title={col.header}
          >
            {col.header}
          </span>
        ))}
      </div>

      {total === 0 ? (
        <div style={{ padding: 16, color: '#93a7bf', fontSize: 13 }} role="status">
          {emptyLabel}
        </div>
      ) : (
        <div
          className={styles.gridViewport}
          style={{ height: viewportHeight }}
          onScroll={handleScroll}
          tabIndex={0}
          role="grid"
          aria-label={ariaLabel}
          aria-rowcount={total}
        >
          <div style={{ height: topSpacer }} aria-hidden="true" />
          <table className={styles.gridTable} role="presentation">
            <tbody>
              {visibleRows.map((row) => {
                const key = getRowKey(row);
                return (
                  <tr
                    key={key}
                    className={styles.gridRow}
                    data-row-key={key}
                    style={{ height: rowHeight }}
                  >
                    {selectable ? (
                      <td className={styles.gridCell} style={{ width: 48 }}>
                        <input
                          type="checkbox"
                          checked={selected.includes(key)}
                          onChange={() => toggleRow(key)}
                          aria-label={`เลือกแถว ${key}`}
                          style={{ width: 20, height: 20 }}
                        />
                      </td>
                    ) : null}
                    {columns.map((col, idx) => (
                      <td
                        key={col.key}
                        className={`${styles.gridCell} ${col.pinned || idx === 0 ? styles.gridCellPinned : ''}`}
                        style={{ width: col.width ?? 160 }}
                        title={typeof cellContent(row, col) === 'string' ? String(cellContent(row, col)) : undefined}
                      >
                        {cellContent(row, col)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ height: bottomSpacer }} aria-hidden="true" />
        </div>
      )}

      {hasMore ? (
        <button
          type="button"
          className={styles.gridLoadMore}
          onClick={() => onLoadMore?.()}
          disabled={loadingMore}
        >
          {loadingMore ? 'กำลังโหลดหน้าถัดไป…' : 'โหลดเพิ่มเติม (Server Cursor)'}
        </button>
      ) : null}
    </div>
  );
}

export default AdminDataGridPro;
