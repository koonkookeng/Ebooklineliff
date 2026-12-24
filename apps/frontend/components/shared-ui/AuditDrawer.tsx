'use client';

import React from 'react';

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail?: string;
}

interface AuditDrawerProps {
  open: boolean;
  title?: string;
  events: AuditEvent[];
  onClose: () => void;
}

/** Append-only audit timeline drawer (PDPA-aware display). */
export function AuditDrawer({ open, title = 'Audit Trail', events, onClose }: AuditDrawerProps) {
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={title} style={{ position: 'fixed', inset: 0, zIndex: 80 }}>
      <button type="button" aria-label="ปิด" onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(2,6,23,0.55)', border: 0 }} />
      <aside style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 'min(520px, 100vw)', background: '#0f172a', color: '#e2e8f0', padding: 20, overflowY: 'auto', borderLeft: '1px solid rgba(148,163,184,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
          <button type="button" onClick={onClose} style={{ minHeight: 44, minWidth: 44 }}>ปิด</button>
        </div>
        <p style={{ fontSize: 12, opacity: 0.75 }}>เหตุการณ์แบบ append-only สำหรับการตรวจสอบย้อนหลัง</p>
        <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 12 }}>
          {events.length === 0 ? <li style={{ opacity: 0.75 }}>ยังไม่มีเหตุการณ์</li> : null}
          {events.map((event) => (
            <li key={event.id} style={{ border: '1px solid rgba(148,163,184,0.18)', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, opacity: 0.75 }}>{new Date(event.at).toLocaleString('th-TH')}</div>
              <div style={{ fontWeight: 700 }}>{event.action}</div>
              <div style={{ fontSize: 13 }}>actor: {event.actor}</div>
              {event.detail ? <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>{event.detail}</div> : null}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
