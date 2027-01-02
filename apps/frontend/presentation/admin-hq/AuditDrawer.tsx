'use client';

// SSOT Phase 170 §3.1 — Append-Only Audit Drawer
// Canonical: apps/frontend/presentation/admin-hq/AuditDrawer.tsx
// - Timeline of actorId, role, action, targetId, traceId, sha256Digest and
//   before/afterDiffHash. Copy traceId for incident/ticket correlation.
import React, { useState } from 'react';
import type { AdminAuditTimelineEntry } from '../../domain/admin-hq/admin-hq.types';
import styles from './admin-hq.module.css';

export interface AuditDrawerProps {
  open: boolean;
  entries: readonly AdminAuditTimelineEntry[];
  onClose: () => void;
  title?: string;
}

export function AuditDrawer({ open, entries, onClose, title = 'Append-Only Audit Trail' }: AuditDrawerProps) {
  const [copied, setCopied] = useState<string | null>(null);
  if (!open) return null;

  async function copyTrace(traceId: string) {
    try {
      await navigator.clipboard.writeText(traceId);
      setCopied(traceId);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      // clipboard unavailable: traceId stays visible
    }
  }

  return (
    <div className={styles.drawerBackdrop} role="presentation" onClick={onClose}>
      <aside
        className={styles.auditDrawer}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-audit-drawer="true"
        onClick={(e) => e.stopPropagation()}
      >
        <header className={styles.drawerHeader}>
          <div>
            <h2 className={styles.drawerTitle}>{title}</h2>
            <span className={styles.drawerBadge}>APPEND-ONLY · {entries.length} รายการ</span>
          </div>
          <button type="button" className={styles.drawerClose} onClick={onClose} aria-label="ปิด Audit Drawer">
            ✕
          </button>
        </header>

        {entries.length === 0 ? (
          <p style={{ color: '#93a7bf', fontSize: 13 }}>ยังไม่มีรายการ audit</p>
        ) : (
          <ol className={styles.auditList}>
            {entries.map((entry) => (
              <li key={entry.id} className={styles.auditEntry} data-audit-entry="true">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <strong>{entry.action}</strong>
                  <span style={{ color: '#93a7bf' }}>{new Date(entry.createdAt).toLocaleString('th-TH')}</span>
                </div>
                <div className={styles.auditMeta}>
                  <span>actor: {entry.actorId}</span>
                  <span>role: {entry.role}</span>
                  <span>target: {entry.targetId}</span>
                  {entry.reasonCode ? <span>reason: {entry.reasonCode}</span> : null}
                </div>
                <div className={styles.auditMeta}>
                  <span>traceId: {entry.traceId}</span>
                  <button
                    type="button"
                    className={styles.copyTrace}
                    onClick={() => void copyTrace(entry.traceId)}
                  >
                    {copied === entry.traceId ? 'คัดลอกแล้ว' : 'คัดลอก traceId'}
                  </button>
                </div>
                <p className={styles.auditHash}>sha256: {entry.sha256Digest}</p>
                <p className={styles.auditHash}>
                  before: {entry.beforeDiffHash || '—'} · after: {entry.afterDiffHash || '—'}
                </p>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  );
}

export default AuditDrawer;
