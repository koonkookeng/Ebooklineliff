// SSOT Phase 114 §6.1/Task 5 — admin financial clearinghouse page
// Canonical: apps/frontend/app/(admin)/financial-clearinghouse/page.tsx
// - FIN_INIT (splash+skeleton) -> IDLE (metrics+ledger) -> RECONCILING
//   (overlay) -> SETTLED (badge+cert) / DISPUTE_HOLD (red banner, payout
//   locked) / ERROR (retry). Dep-free (no shadcn/recharts — bundle guard).
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ClearingSummaryCards } from '@/components/clearing/ClearingSummaryCards';
import { LedgerTable } from '@/components/clearing/LedgerTable';
import { clearingApi, type ClearingUiState, type FinancialSummaryView, type LedgerRowView } from '@/lib/clearing/clearing-client';
import { SovereignFrame } from '@/components/dashboard/SovereignFrame';
import st from '@/components/dashboard/dashboard.module.css';

const EMPTY: FinancialSummaryView = {
  totalGrossCashflow: 0,
  totalEscrowHeld: 0,
  totalPlatformRevenue: 0,
  totalCreatorPayable: 0,
  totalTaxWithheld: 0,
};

function ClearinghouseInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const [state, setState] = useState<ClearingUiState>('FIN_INIT');
  const [summary, setSummary] = useState<FinancialSummaryView>(EMPTY);
  const [ledger, setLedger] = useState<LedgerRowView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastRun, setLastRun] = useState<{ matched: number; discrepancies: number } | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, l] = await Promise.all([clearingApi(tenant).summary(), clearingApi(tenant).ledger(20, 0)]);
      setSummary(s);
      setLedger(l);
      setState((prev) => (prev === 'FIN_INIT' ? 'IDLE' : prev));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function reconcile() {
    setBusy(true);
    setState('RECONCILING');
    try {
      // Empty probe batch validates the lane; statement batches post here.
      const out = await clearingApi(tenant).reconcile([]);
      setLastRun({ matched: out.matched, discrepancies: out.discrepancies.length });
      if (out.discrepancies.length > 0) {
        setState('DISPUTE_HOLD');
      } else {
        setState('SETTLED');
        await load();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'reconcile ล้มเหลว');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'FIN_INIT') return <SovereignFrame kicker="Admin Finance" title="Global Financial Clearinghouse" subtitle="กำลังโหลดศูนย์เคลียริ่ง…"><div className={st.panel}><div className={st.panelBody}><p className={st.hint}>กำลังโหลดศูนย์เคลียริ่ง…</p></div></div></SovereignFrame>;

  return (
    <SovereignFrame
      kicker="Admin Finance"
      title="Global Financial Clearinghouse"
      subtitle="ตรวจสอบกระแสเงินสดแบบเรียลไทม์ บัญชีคู่ และการปิดรอบรายได้อย่างโปร่งใส"
      nav={[
        { href: `/financial-clearinghouse?tenant=${encodeURIComponent(tenant)}`, label: 'Clearinghouse' },
        { href: `/admin/finance/clearing?tenant=${encodeURIComponent(tenant)}`, label: 'คิวเคลียร์' },
        { href: `/finance/slip-review?tenant=${encodeURIComponent(tenant)}`, label: 'ตรวจสลิป' },
        { href: `/finance/receiving-banks?tenant=${encodeURIComponent(tenant)}`, label: 'บัญชีรับเงิน' },
        { href: `/admin/reconciliation?tenant=${encodeURIComponent(tenant)}`, label: 'กระทบยอดธนาคาร' },
      ]}
      actions={<button type="button" className={st.btnPrimary} onClick={() => void reconcile()} disabled={busy || state === 'DISPUTE_HOLD'}>{state === 'RECONCILING' ? 'กำลังกระทบยอด…' : 'รันกระทบยอด'}</button>}
    >
      {state === 'DISPUTE_HOLD' && <div className={st.messageError} role="alert" data-testid="dispute-hold-banner">พบยอดไม่ตรง — ล็อกปุ่มอนุมัติโอนเงิน เปิด Dispute Ticket แล้ว</div>}
      {state === 'SETTLED' && <div className={st.messageOk} role="status" data-testid="settled-badge">SETTLED · เคลียริ่งสำเร็จ</div>}
      {state === 'ERROR' && <div className={st.messageError} role="alert">{error ?? 'เกิดข้อผิดพลาด'} <button type="button" className={st.bannerRetry} onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button></div>}
      {lastRun && <div className={st.messageInfo} role="status">จับคู่แล้ว {lastRun.matched} · รายการไม่ตรง {lastRun.discrepancies}</div>}

      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>สรุปภาพรวมการเงิน</h2><p className={st.panelSub}>Gross cashflow, escrow, รายได้แพลตฟอร์ม และยอดค้างจ่าย</p></div></div>
        <div className={st.panelBody}><ClearingSummaryCards summary={summary} ledger={ledger} onTrace={(account) => ledger.filter((r) => r.accountType === account)} /></div>
      </section>

      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>Audit Double-Entry Ledger Stream</h2><p className={st.panelSub}>รายการบัญชีคู่ล่าสุด</p></div></div>
        <div className={st.panelBody}><LedgerTable rows={ledger} /></div>
      </section>
    </SovereignFrame>
  );
}

export default function FinancialClearinghousePage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#060b16', color: '#93a7bf', display: 'grid', placeItems: 'center' }}>กำลังโหลดศูนย์เคลียริ่ง…</div>}>
      <ClearinghouseInner />
    </Suspense>
  );
}
