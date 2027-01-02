// SSOT Phase 076 BDD-2 — Batch thermal label print workspace
// Canonical: apps/frontend/app/(dashboard)/fulfillment/print/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { BatchThermalLabelPrinter } from '../../../../components/thermal-print/BatchThermalLabelPrinter';
import { ThermalLabelSheet } from '../../../../presentation/creator-shell/ThermalLabelSheet';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import s from '../../../../components/dashboard/dashboard.module.css';

function PrintInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  return (
    <SovereignFrame
      kicker="Fulfillment"
      title="พิมพ์ใบปะหน้าความร้อน"
      subtitle={`เตรียมพิมพ์ลาเบลขนาด 100x150mm สำหรับ ${slug} พร้อมขั้นตอนที่ชัดเจนและลดการพิมพ์ซ้ำ`}
      nav={[
        { href: `/fulfillment?tenant=${encodeURIComponent(slug)}`, label: 'คิวจัดส่ง' },
        { href: `/fulfillment/print?tenant=${encodeURIComponent(slug)}`, label: 'พิมพ์ลาเบล 100x150' },
      ]}
    >
      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>Batch Thermal Label Printer</h2>
            <p className={s.panelSub}>รองรับเวิร์กโฟลว์พิมพ์แบบชุด</p>
          </div>
          <span className={`${s.badge} ${s.badgeInfo}`}>100x150mm</span>
        </div>
        <div className={s.panelBody}>
          <BatchThermalLabelPrinter slug={slug} />
        </div>
      </section>
      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>PDPA Masked Thermal Label</h2>
            <p className={s.panelSub}>ซ่อนชื่อ/เบอร์/ที่อยู่ผู้รับจนกว่าจะเข้าสู่โหมดพิมพ์ที่ได้รับอนุญาต</p>
          </div>
        </div>
        <div className={s.panelBody}>
          <ThermalLabelSheet tenant={slug} />
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function FulfillmentPrintPage() {
  return (
    <Suspense fallback={null}>
      <PrintInner />
    </Suspense>
  );
}
