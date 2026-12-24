'use client';

import React from 'react';

export interface DataGridColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  width?: string;
}

interface DataGridProProps<T> {
  rows: T[];
  columns: DataGridColumn<T>[];
  rowKey: (row: T, index: number) => string;
  emptyLabel?: string;
  ariaLabel?: string;
}

/** Lightweight virtualized-friendly table shell for admin/creator workspaces. */
export function DataGridPro<T>({ rows, columns, rowKey, emptyLabel = 'ยังไม่มีข้อมูล', ariaLabel = 'ตารางข้อมูล' }: DataGridProProps<T>) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table aria-label={ariaLabel} style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} style={{ textAlign: 'left', padding: '10px 12px', borderBottom: '1px solid rgba(148,163,184,0.28)', width: col.width }}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ padding: 20, textAlign: 'center', opacity: 0.75 }}>
                {emptyLabel}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={rowKey(row, index)}>
                {columns.map((col) => (
                  <td key={col.key} style={{ padding: '10px 12px', borderBottom: '1px solid rgba(148,163,184,0.14)', verticalAlign: 'top' }}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
