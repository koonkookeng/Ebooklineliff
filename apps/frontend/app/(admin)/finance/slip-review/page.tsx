// SSOT Phase 153 §6 Task 153.10 — Admin slip review console page.
// Canonical: apps/frontend/app/(admin)/finance/slip-review/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlipAuditWorkbench } from '@/components/finance/SlipAuditWorkbench';
import { QuickTriagePanel } from '@/presentation/admin-hq/QuickTriagePanel';
import { SovereignFrame } from '@/components/dashboard/SovereignFrame';
import st from '@/components/dashboard/dashboard.module.css';

function SlipReviewInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  return (
    <SovereignFrame
      kicker="Admin Finance"
      title="ตรวจสอบสลิปโอนเงิน"
      subtitle="คอนโซลตรวจสลิปเพื่อลดความผิดพลาดก่อนเคลียร์ยอด พร้อมหลักฐานและสถานะที่ตรวจสอบได้"
      nav={[
        { href: `/finance/slip-review?tenant=${encodeURIComponent(tenant)}`, label: 'ตรวจสลิป' },
        { href: `/finance/receiving-banks?tenant=${encodeURIComponent(tenant)}`, label: 'บัญชีรับเงิน' },
        { href: `/admin/finance/clearing?tenant=${encodeURIComponent(tenant)}`, label: 'คิวเคลียร์' },
        { href: `/financial-clearinghouse?tenant=${encodeURIComponent(tenant)}`, label: 'Clearinghouse' },
        { href: `/admin/reconciliation?tenant=${encodeURIComponent(tenant)}`, label: 'กระทบยอดธนาคาร' },
      ]}
    >
      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>Slip Audit Workbench</h2><p className={st.panelSub}>Tenant: <span className={st.mono}>{tenant}</span></p></div></div>
        <div className={st.panelBody}><SlipAuditWorkbench tenant={tenant} /></div>
      </section>
      <section className={st.panel}>
        <div className={st.panelHeader}>
          <div>
            <h2 className={st.panelTitle}>Quick Triage (Mobile-First)</h2>
            <p className={st.panelSub}>เคสด่วนทีละรายการ · ปุ่มตัดสินใจ ≥48px · Step-Up ทุกครั้ง</p>
          </div>
        </div>
        <div className={st.panelBody}>
          <QuickTriagePanel tenant={tenant} />
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function SlipReviewPage() {
  return (
    <Suspense fallback={null}>
      <SlipReviewInner />
    </Suspense>
  );
}
