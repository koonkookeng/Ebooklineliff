// SSOT Phase 118 §6/Tasks 3-6 — admin audit console page (5-state)
// Canonical: apps/frontend/app/(admin)/dashboard/audit-logs/page.tsx
// - INIT (permission + chain status) -> IDLE (table + badge) -> LOADING
//   (fetch/re-verify) -> SUCCESS (delta diff + verified stamp) / ERROR
//   (red tamper banner + broken highlight). Dep-free.
// - Zero new deps.
'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminAuditConsoleViewer } from '@/components/admin/audit-log-viewer';
import { auditApi, type AuditLogView, type AuditUiState } from '@/lib/audit/audit-client';
import { SovereignFrame } from '@/components/dashboard/SovereignFrame';
import { AuditDrawer } from '@/presentation/admin-hq/AuditDrawer';
import type { AdminAuditTimelineEntry } from '@/domain/admin-hq/admin-hq.types';
import st from '@/components/dashboard/dashboard.module.css';

function AuditConsoleInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const viewerRole = params.get('role') ?? undefined;
  const [state, setState] = useState<AuditUiState>('INIT');
  const [logs, setLogs] = useState<AuditLogView[]>([]);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [tampered, setTampered] = useState<number[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const generationRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  // Each request owns a generation + controller; responses from superseded
  // or unmounted requests are ignored (no setState after await).
  const beginRequest = useCallback((): (() => boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++generationRef.current;
    return () => generationRef.current === id && !controller.signal.aborted;
  }, []);

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setState((s) => (s === 'INIT' ? s : 'LOADING'));
    setError(null);
    try {
      const [list, verdict] = await Promise.all([
        auditApi(tenant).logs({ actionCategory: category || undefined, page: 1, limit: 50 }),
        auditApi(tenant).verify(1000),
      ]);
      if (!isCurrent()) return;
      setLogs(list);
      setChainValid(verdict.valid);
      setTampered(verdict.tamperedBlockSequences);
      setState('SUCCESS');
    } catch (e) {
      if (!isCurrent()) return;
      setError(e instanceof Error ? e.message : 'โหลด audit ไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant, category, beginRequest]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(
    () => () => {
      generationRef.current += 1;
      abortRef.current?.abort();
    },
    [],
  );

  async function reverify() {
    const isCurrent = beginRequest();
    setBusy(true);
    setState('LOADING');
    try {
      const verdict = await auditApi(tenant).verify(1000);
      if (!isCurrent()) return;
      setChainValid(verdict.valid);
      setTampered(verdict.tamperedBlockSequences);
      setState('SUCCESS');
    } catch (e) {
      if (!isCurrent()) return;
      setError(e instanceof Error ? e.message : 'ตรวจสอบไม่สำเร็จ');
      setState('ERROR');
    } finally {
      if (isCurrent()) setBusy(false);
    }
  }

  if (state === 'INIT') return <SovereignFrame kicker="Admin Security" title="Audit Log Explorer" subtitle="กำลังตรวจสอบสิทธิ์และสถานะ hash chain…"><div className={st.panel}><div className={st.panelBody}><p className={st.hint}>กำลังตรวจสอบสิทธิ์ + สถานะ hash chain…</p></div></div></SovereignFrame>;

  return (
    <SovereignFrame
      kicker="Admin Security"
      title="Audit Log Explorer"
      subtitle="ตรวจสอบบันทึกเหตุการณ์แบบ tamper-evident พร้อมยืนยันความถูกต้องของ hash chain"
      actions={<button type="button" className={st.btnSecondary} onClick={() => void reverify()} disabled={busy || state === 'LOADING'}>Re-verify Chain</button>}
    >
      <section className={st.panel}>
        <div className={st.panelHeader}>
          <div><h2 className={st.panelTitle}>ตัวกรองเหตุการณ์</h2><p className={st.panelSub}>เลือกหมวดเพื่อจำกัดผลลัพธ์</p></div>
          <label className={st.field} style={{ minWidth: 260 }}>
            <span className={st.label}>หมวด</span>
            <select className={st.select} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">ทั้งหมด</option>
              <option value="AUTHENTICATION">AUTHENTICATION</option>
              <option value="USER_MANAGEMENT">USER_MANAGEMENT</option>
              <option value="FINANCIAL_TRANSACTION">FINANCIAL_TRANSACTION</option>
              <option value="CONTENT_MUTATION">CONTENT_MUTATION</option>
              <option value="SYSTEM_CONFIGURATION">SYSTEM_CONFIGURATION</option>
              <option value="ENTITLEMENT_GRANT">ENTITLEMENT_GRANT</option>
            </select>
            <button
              type="button"
              className={st.btnSecondary}
              onClick={() => setDrawerOpen(true)}
              data-open-audit-drawer="true"
            >
              เปิด Audit Drawer
            </button>
          </label>
        </div>
        <div className={st.panelBody}>
          {state === 'LOADING' && <div className={st.messageInfo} style={{ marginBottom: 12 }}>กำลังตรวจสอบ…</div>}
          {state === 'ERROR' && <div className={st.messageError} role="alert" style={{ marginBottom: 12 }}>{error ?? 'เกิดข้อผิดพลาด'} <button type="button" className={st.bannerRetry} onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button></div>}
          {state === 'SUCCESS' && chainValid && <div className={st.messageOk} role="status" data-testid="verified-stamp" style={{ marginBottom: 12 }}>Hash Verified Stamp · ตรวจสอบผ่าน 100%</div>}
          <AdminAuditConsoleViewer
            logs={logs}
            chainValid={chainValid}
            tamperedSequences={tampered}
            viewerRole={viewerRole}
            onSelect={(l) => setSelectedId(l.id)}
            selectedId={selectedId}
          />
        </div>
      </section>
      <AuditDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        entries={logs.map<AdminAuditTimelineEntry>((log) => ({
          id: log.id,
          actorId: log.actorId,
          role: log.actorRole,
          action: `${log.actionCategory}:${log.actionName}`,
          targetId: log.targetEntityId ?? log.targetEntity,
          traceId: `audit-${log.sequenceNumber}`,
          sha256Digest: log.currentHash,
          beforeDiffHash: log.previousHash,
          afterDiffHash: log.currentHash,
          createdAt: log.createdAt,
        }))}
      />
    </SovereignFrame>
  );
}

export default function AdminAuditLogsPage() {
  return (
    <Suspense fallback={<p>กำลังโหลด audit console…</p>}>
      <AuditConsoleInner />
    </Suspense>
  );
}
