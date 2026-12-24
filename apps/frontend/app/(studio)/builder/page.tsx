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
            <p className={s.panelSub}>Tenant: <span className={s.mono}>{slug}</span></p>
          </div>
        </div>
        <div className={s.panelBody}>
          <UniversalProductBuilderWizard slug={slug} />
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
