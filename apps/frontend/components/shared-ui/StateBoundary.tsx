'use client';

import React from 'react';

export type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR' | string;

interface StateBoundaryProps {
  state: UiState;
  loading?: React.ReactNode;
  error?: React.ReactNode;
  empty?: React.ReactNode;
  isEmpty?: boolean;
  traceId?: string;
  onRetry?: () => void;
  children: React.ReactNode;
}

/** SSOT 5-state boundary with traceId retry fallback. */
export function StateBoundary({ state, loading, error, empty, isEmpty, traceId, onRetry, children }: StateBoundaryProps) {
  if (state === 'LIFF_INIT' || state === 'LOADING') {
    return (
      <div role="status" aria-busy="true" aria-live="polite">
        {loading ?? <p>กำลังโหลดข้อมูล…</p>}
      </div>
    );
  }
  if (state === 'ERROR') {
    return (
      <div role="alert" aria-live="assertive">
        {error ?? <p>เกิดข้อผิดพลาดในการโหลดข้อมูล</p>}
        {traceId ? <p style={{ fontSize: 12, opacity: 0.75 }}>traceId: {traceId}</p> : null}
        {onRetry ? (
          <button type="button" onClick={onRetry} style={{ minHeight: 44, padding: '10px 16px' }}>
            ลองอีกครั้ง
          </button>
        ) : null}
      </div>
    );
  }
  if ((state === 'SUCCESS' || state === 'IDLE') && isEmpty) {
    return <div role="status">{empty ?? <p>ยังไม่มีข้อมูล</p>}</div>;
  }
  return <>{children}</>;
}
