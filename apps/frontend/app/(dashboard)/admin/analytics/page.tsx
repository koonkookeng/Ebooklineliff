// SSOT Phase 116 §6.1/Tasks 3-5 — executive BI dashboard page (5-state)
// Canonical: apps/frontend/app/(dashboard)/admin/analytics/page.tsx
// - DASHBOARD_INIT (branding skeleton + auth) -> IDLE (KPIs + cohort +
//   breakdown) -> LOADING (range skeleton) -> SUCCESS (YoY/MoM deltas) /
//   ERROR (toast + fallback + retry). Range switch refetches all three lanes.
// - Zero new deps.
'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import s from '../../../../components/dashboard/dashboard.module.css';
import { CohortMatrix, KpiCards, RevenueBreakdown } from '@/components/analytics/ExecutiveBiDashboard';
import { executiveBiApi, type BiRange, type BiUiState, type CohortRowView, type ExecutiveKpiView, type RevenueBreakdownView } from '@/lib/analytics/executive-bi-client';

const EMPTY_KPI: ExecutiveKpiView = {
  gmv: 0,
  netRevenue: 0,
  totalOrders: 0,
  averageOrderValue: 0,
  customerAcquisitionCost: 0,
  customerLifetimeValue: 0,
  churnRatePercentage: 0,
  activeUsersCount: 0,
  gmvGrowthPercentage: 0,
  ltvToCacRatio: 0,
  calculatedAt: '',
};

const EMPTY_BREAKDOWN: RevenueBreakdownView = { physicalBook: 0, ebook: 0, course: 0, bundle: 0 };

const RANGES: BiRange[] = ['TODAY', 'YESTERDAY', 'LAST_7_DAYS', 'LAST_30_DAYS', 'THIS_MONTH', 'LAST_MONTH'];

function AnalyticsInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const [state, setState] = useState<BiUiState>('DASHBOARD_INIT');
  const [range, setRange] = useState<BiRange>('LAST_30_DAYS');
  const [kpi, setKpi] = useState<ExecutiveKpiView>(EMPTY_KPI);
  const [cohort, setCohort] = useState<CohortRowView[]>([]);
  const [breakdown, setBreakdown] = useState<RevenueBreakdownView>(EMPTY_BREAKDOWN);
  const [error, setError] = useState<string | null>(null);
  // Stale-response guard: only the newest in-flight request may commit state.
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (nextRange?: BiRange) => {
    const r = nextRange ?? range;
    const requestId = ++requestIdRef.current;
    setState((s) => (s === 'DASHBOARD_INIT' ? s : 'LOADING'));
    setError(null);
    try {
      const api = executiveBiApi(tenant);
      const [summary, matrix, split] = await Promise.all([api.summary(r), api.cohort(6), api.breakdown(r)]);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setKpi(summary);
      setCohort(matrix);
      setBreakdown(split);
      setState('SUCCESS');
    } catch (e) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setError(e instanceof Error ? e.message : 'โหลด BI ไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant, range]);

  useEffect(() => {
    void load();
  }, [load]);

  function switchRange(next: BiRange) {
    setRange(next); // the [load] effect owns the refetch for the new range
  }

  if (state === 'DASHBOARD_INIT') return <SovereignFrame kicker="Admin Intelligence" title="Executive Business Intelligence" subtitle="กำลังโหลดข้อมูล…"><div className={s.panel}><div className={s.panelBody}><p className={s.hint}>กำลังโหลด Executive BI…</p></div></div></SovereignFrame>;

  return (
    <SovereignFrame
      kicker="Admin Intelligence"
      title="Executive Business Intelligence"
      subtitle="ภาพรวม GMV, LTV:CAC, cohort retention และรายได้แยกหมวด เพื่อการตัดสินใจระดับผู้บริหาร"
      actions={<div className={s.actions}>{RANGES.map((r) => (<button key={r} type="button" className={r===range ? s.btnPrimary : s.btnSecondary} aria-pressed={r === range} onClick={() => switchRange(r)} disabled={state === 'LOADING'}>{r}</button>))}</div>}
    >
      {state === 'LOADING' && <div className={s.messageInfo}>กำลังคำนวณใหม่…</div>}
      {state === 'ERROR' && (
        <div className={s.messageError} role="alert">
          {error ?? 'เกิดข้อผิดพลาด'}{' '}
          <button type="button" className={s.bannerRetry} onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button>
        </div>
      )}
      {state === 'SUCCESS' && (
        <div className={s.messageOk} role="status" data-testid="bi-growth">
          GMV {kpi.gmvGrowthPercentage >= 0 ? '+' : ''}{Number(kpi.gmvGrowthPercentage).toFixed(2)}% · LTV:CAC {Number(kpi.ltvToCacRatio).toFixed(2)}x
        </div>
      )}
      <section className={s.panel}><div className={s.panelHeader}><div><h2 className={s.panelTitle}>KPI Overview</h2><p className={s.panelSub}>ตัวชี้วัดหลักตามช่วงเวลาที่เลือก</p></div></div><div className={s.panelBody}><KpiCards kpi={kpi} /></div></section>
      <section className={s.panel}><div className={s.panelHeader}><div><h2 className={s.panelTitle}>Cohort Retention</h2><p className={s.panelSub}>การกลับมาใช้งานตาม cohort</p></div></div><div className={s.panelBody}><CohortMatrix rows={cohort} /></div></section>
      <section className={s.panel}><div className={s.panelHeader}><div><h2 className={s.panelTitle}>Revenue Breakdown</h2><p className={s.panelSub}>สัดส่วนรายได้</p></div></div><div className={s.panelBody}><RevenueBreakdown data={breakdown} /></div></section>
    </SovereignFrame>
  );
}

export default function AdminAnalyticsDashboardPage() {
  return (
    <Suspense fallback={<p>กำลังโหลด Executive BI…</p>}>
      <AnalyticsInner />
    </Suspense>
  );
}
