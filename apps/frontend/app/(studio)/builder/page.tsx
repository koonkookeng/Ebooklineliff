'use client';

// SSOT Phase 074 §6 — Studio builder page (wizard host)
// Canonical: apps/frontend/app/(studio)/builder/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { UniversalProductBuilderWizard } from '../../../components/builder/UniversalProductBuilderWizard';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import s from '../../../components/dashboard/dashboard.module.css';

function BuilderInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  return (
    <SovereignFrame
      kicker="Creator Studio"
      title="Universal Product Builder"
      subtitle="สร้างผลิตภัณฑ์ได้ทุกประเภทใน wizard เดียว พร้อมธีม tenant และขั้นตอนที่ชัดเจน"
    >
      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>Builder Wizard</h2>
            <p className={s.panelSub}>Tenant: <span className={s.mono}>{slug}</span> · เลือกประเภทสินค้า กำหนดราคา และเผยแพร่เมื่อพร้อม</p>
          </div>
        </div>
        <div className={s.panelBody}>
          <UniversalProductBuilderWizard slug={slug} />
        </div>
      </section>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>เครื่องมือที่เกี่ยวข้อง</h2>
            <p className={s.panelSub}>ทางลัดไปยังพื้นที่จัดการสินค้าและคอร์ส</p>
          </div>
        </div>
        <div className={s.panelBody}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a className={s.bannerRetry} href="/merchant/products">จัดการสินค้า</a>
            <a className={s.bannerRetry} href="/merchant">Merchant Dashboard</a>
            <a className={s.bannerRetry} href="/merchant/studio">Merchant Studio</a>
          </div>
          <p className={s.hint} style={{ marginTop: 12 }}>สำหรับคอร์ส ใช้ Course Builder ที่เส้นทาง <span className={s.mono}>/courses/[id]/builder</span> เพื่อจัดการบทเรียน วิดีโอ และแบบทดสอบ</p>
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function StudioBuilderPage() {
  return (
    <Suspense fallback={null}>
      <BuilderInner />
    </Suspense>
  );
}
