// SSOT Phase 086 Task 7 — Admin finance clearing dashboard
// Canonical: apps/frontend/app/(dashboard)/admin/finance/clearing/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ClearingBoard } from '../../../../../components/payout/ClearingBoard';
import { payoutApi, type ClearingQueueItem } from '../../../../../lib/payout/payout-client';
import { SovereignFrame } from '../../../../../components/dashboard/SovereignFrame';
import st from '../../../../../components/dashboard/dashboard.module.css';

function ClearingInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [rows, setRows] = useState<ClearingQueueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await payoutApi(slug).queue());
    } catch (e) {
      setError((e as Error).message);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <SovereignFrame kicker="Admin Finance" title="เคลียร์ยอดโอนธนาคาร" subtitle="จัดการคิวตรวจสอบการโอนเงิน"><div className={st.messageError} role="alert">{error}</div></SovereignFrame>;
  if (!rows) return <SovereignFrame kicker="Admin Finance" title="เคลียร์ยอดโอนธนาคาร" subtitle="กำลังโหลดคิว…"><div className={st.panel}><div className={st.panelBody}><p className={st.hint}>กำลังโหลดคิวเคลียร์…</p></div></div></SovereignFrame>;

  return (
    <SovereignFrame kicker="Admin Finance" title="เคลียร์ยอดโอนธนาคาร" subtitle="ตรวจสอบและอนุมัติรายการโอนเงินที่รอเคลียร์ พร้อมหลักฐานอ้างอิงครบถ้วน" nav={[{href:`/admin/finance/clearing?tenant=${encodeURIComponent(slug)}`,label:'คิวเคลียร์'},{href:`/admin/reconciliation?tenant=${encodeURIComponent(slug)}`,label:'กระทบยอดธนาคาร'},{href:`/finance/slip-review?tenant=${encodeURIComponent(slug)}`,label:'ตรวจสลิป'}]}>
      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>คิวรายการรอเคลียร์</h2><p className={st.panelSub}>Tenant: <span className={st.mono}>{slug}</span> · {rows.length} รายการ</p></div></div>
        <div className={st.panelBody}><ClearingBoard slug={slug} initial={rows} /></div>
      </section>
    </SovereignFrame>
  );
}

export default function AdminClearingPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#060b16', color: '#93a7bf', display: 'grid', placeItems: 'center' }}>กำลังโหลดคิวเคลียร์…</div>}>
      <ClearingInner />
    </Suspense>
  );
}
