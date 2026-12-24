// SSOT Phase 077 §6.2 — Merchant batch fulfillment studio
// Canonical: apps/frontend/app/(admin)/fulfillment/batch-print/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { BatchBookingPanel } from '../../../../components/fulfillment/BatchBookingPanel';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import st from '../../../../components/dashboard/dashboard.module.css';

function BatchPrintInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  return (
    <SovereignFrame
      kicker="Admin Fulfillment"
      title="Batch Print & Booking"
      subtitle={`ออกเลขพัสดุและพิมพ์ใบปะหน้าอัตโนมัติสำหรับ ${slug}`}
      nav={[{href:`/fulfillment/batch-print?tenant=${encodeURIComponent(slug)}`,label:'Batch Print'},{href:`/fulfillment?tenant=${encodeURIComponent(slug)}`,label:'คิวจัดส่ง'}]}
    >
      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>จองขนส่งและสร้างลาเบล</h2><p className={st.panelSub}>เลือกคำสั่งซื้อเพื่อออกสติ๊กเกอร์ 100x150mm</p></div></div>
        <div className={st.panelBody}><BatchBookingPanel slug={slug} /></div>
      </section>
    </SovereignFrame>
  );
}

export default function BatchPrintPage() {
  return (
    <Suspense fallback={null}>
      <BatchPrintInner />
    </Suspense>
  );
}
