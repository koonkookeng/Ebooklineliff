// SSOT Phase 115 §6.1/Task 7 — reconciliation dashboard page (5-state)
// Canonical: apps/frontend/app/(dashboard)/admin/reconciliation/page.tsx
// - RECON_IDLE (KPIs + queue) -> STATEMENT_MATCHING (skeleton) ->
//   DISCREPANCY_DETECTED (flag highlight + override modal) ->
//   OVERRIDE_PENDING_CHECKER (waiting modal) -> OVERRIDE_SUCCESS (toast +
//   optimistic removal) / ERROR (banner + retry). Dep-free.
// - Zero new deps.
'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { KpiRibbon, StatementQueueTable } from '@/components/reconciliation/ReconciliationDashboard';
import { OverrideModal } from '@/components/reconciliation/OverrideModal';
import { reconApi, type BankStatementView, type ReconKpiView, type ReconUiState } from '@/lib/reconciliation/reconciliation-client';
import st from '@/components/dashboard/dashboard.module.css';

const EMPTY_KPI: ReconKpiView = {
  totalStatementsCount: 0,
  autoMatchedRatePercentage: 100,
  totalMatchedAmount: 0,
  pendingDiscrepanciesCount: 0,
  manualOverriddenCount: 0,
};

function ReconciliationInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const [state, setState] = useState<ReconUiState>('RECON_IDLE');
  const [rows, setRows] = useState<BankStatementView[]>([]);
  const [kpi, setKpi] = useState<ReconKpiView>(EMPTY_KPI);
  const [selected, setSelected] = useState<BankStatementView | null>(null);
  const [pendingChecker, setPendingChecker] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  // Generation + abort guard: tenant/filter changes or unmount must never let
  // an older in-flight load overwrite the newest view.
  const generation = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (nextState?: ReconUiState) => {
    const gen = ++generation.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const stale = () => gen !== generation.current || controller.signal.aborted;
    setState('STATEMENT_MATCHING');
    setError(null);
    setToast(null);
    try {
      const [list, summary] = await Promise.all([
        reconApi(tenant).statements({ status: filter || undefined, page: 1, limit: 50 }),
        reconApi(tenant).kpi(),
      ]);
      if (stale()) return;
      setRows(list);
      setKpi(summary);
      if (list.some((r) => r.status === 'DISCREPANCY_FLAGGED')) {
        setState('DISCREPANCY_DETECTED');
      } else {
        setState(nextState ?? 'RECON_IDLE');
      }
    } catch (e) {
      if (stale()) return;
      setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant, filter]);

  useEffect(() => {
    void load();
    return () => {
      generation.current += 1;
      abortRef.current?.abort();
    };
  }, [load]);

  async function submitOverride(body: { statementId: string; orderId: string; overrideReason: string; adjustmentNote?: string; checkerUserId?: string }): Promise<void> {
    setBusy(true);
    try {
      const out = await reconApi(tenant).initiate(body);
      if (out.needsChecker) {
        setPendingChecker(out.overrideId);
        setState('OVERRIDE_PENDING_CHECKER');
      } else {
        setRows((prev) => prev.filter((r) => r.id !== body.statementId));
        setToast('ปรับรายการสำเร็จ + ปลดล็อกสิทธิ์แล้ว');
        setState('OVERRIDE_SUCCESS');
        await load('RECON_IDLE');
      }
      setSelected(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'override ล้มเหลว');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'STATEMENT_MATCHING' && rows.length === 0) {
    return (
      <div className={st.page}>
        <header className={st.pageHeader}>
          <div className={st.pageHeaderText}>
            <span className={st.kicker}>Admin Finance</span>
            <h1 className={st.title}>Bank Statement Reconciliation</h1>
            <p className={st.subtitle}>กำลังซิงก์รายการจากธนาคาร…</p>
          </div>
        </header>
        <div className={st.panel}>
          <div className={st.panelBody}>
            <p className={st.hint}>กำลังซิงก์สเตทเมนท์…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={st.page}>
      <header className={st.pageHeader}>
        <div className={st.pageHeaderText}>
          <span className={st.kicker}>Admin Finance</span>
          <h1 className={st.title}>Bank Statement Reconciliation</h1>
          <p className={st.subtitle}>
            กระทบยอดรายการธนาคารกับคำสั่งซื้อ ตรวจความคลาดเคลื่อน และอนุมัติ override แบบมีร่องรอยตรวจสอบ
          </p>
        </div>
        <div className={st.headerActions}>
          <button type="button" className={st.btnSecondary} onClick={() => void load()} disabled={busy}>
            รีเฟรชคิว
          </button>
        </div>
      </header>

      <section className={st.panel}>
        <div className={st.panelHeader}>
          <div>
            <h2 className={st.panelTitle}>KPI ภาพรวม</h2>
            <p className={st.panelSub}>อัตราจับคู่และรายการที่ต้องตรวจ</p>
          </div>
        </div>
        <div className={st.panelBody}>
          <KpiRibbon kpi={kpi} />
        </div>
      </section>

      <section className={st.panel}>
        <div className={st.panelHeader}>
          <div>
            <h2 className={st.panelTitle}>คิวรายการธนาคาร</h2>
            <p className={st.panelSub}>กรองตามสถานะและเปิดดูรายการที่คลาดเคลื่อน</p>
          </div>
          <label className={st.field} style={{ minWidth: 220 }}>
            <span className={st.label}>กรองสถานะ</span>
            <select className={st.select} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">ทั้งหมด</option>
              <option value="UNMATCHED">UNMATCHED</option>
              <option value="AUTO_MATCHED">AUTO_MATCHED</option>
              <option value="DISCREPANCY_FLAGGED">DISCREPANCY_FLAGGED</option>
              <option value="MANUAL_OVERRIDDEN">MANUAL_OVERRIDDEN</option>
              <option value="REJECTED_DUPLICATE">REJECTED_DUPLICATE</option>
            </select>
          </label>
        </div>
        <div className={st.panelBody}>
          {state === 'ERROR' && (
            <div className={st.messageError} role="alert" style={{ marginBottom: 12 }}>
              {error ?? 'เกิดข้อผิดพลาด'}{' '}
              <button type="button" className={st.bannerRetry} onClick={() => void load()} style={{ marginLeft: 8 }}>
                ลองใหม่
              </button>
            </div>
          )}
          {state === 'OVERRIDE_PENDING_CHECKER' && (
            <div className={st.messageInfo} role="status" data-testid="pending-checker" style={{ marginBottom: 12 }}>
              รอ Checker อนุมัติ (override {pendingChecker}) — ยอดเกิน ฿1,000 ต้องอนุมัติสองชั้น
            </div>
          )}
          {state === 'OVERRIDE_SUCCESS' && (
            <div className={st.messageOk} role="status" data-testid="override-toast" style={{ marginBottom: 12 }}>
              ปรับรายการสำเร็จ + ปลดล็อกสิทธิ์แล้ว
            </div>
          )}
          {state !== 'OVERRIDE_SUCCESS' && toast && (
            <div className={st.messageOk} role="status" style={{ marginBottom: 12 }}>
              {toast}
            </div>
          )}
          <StatementQueueTable rows={rows} onOverride={setSelected} />
        </div>
      </section>
      {selected && (
        <OverrideModal
          statement={selected}
          busy={busy}
          error={state === 'ERROR' ? error : null}
          onClose={() => setSelected(null)}
          onSubmit={submitOverride}
        />
      )}
    </div>
  );
}

export default function ReconciliationDashboardPage() {
  return (
    <Suspense fallback={<p>กำลังโหลดแดชบอร์ด…</p>}>
      <ReconciliationInner />
    </Suspense>
  );
}
