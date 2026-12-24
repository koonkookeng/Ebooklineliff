// SSOT Phase 094 Task 5 — Creator Co-Pilot dashboard page
// Canonical: apps/frontend/app/(dashboard)/creator/co-pilot/page.tsx
'use client';

import React, { Suspense } from 'react';
import { OutlineStudio } from '../../../../components/co-pilot/OutlineStudio';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import s from '../../../../components/dashboard/dashboard.module.css';

function CoPilotInner() {
  return (
    <SovereignFrame
      kicker="Creator Studio"
      title="AI Creator Co-Pilot"
      subtitle="ช่วยร่างโครงสร้างคอร์สและเนื้อหาด้วย AI ในพื้นที่ทำงานที่ปลอดภัยและควบคุมได้"
    >
      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>Outline Studio</h2>
            <p className={s.panelSub}>สร้างโครงร่างบทเรียนและหัวข้ออย่างรวดเร็ว</p>
          </div>
          <span className={`${s.badge} ${s.badgeInfo}`}>AI Assisted</span>
        </div>
        <div className={s.panelBody}>
          <OutlineStudio />
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function CreatorCoPilotPage() {
  return (
    <Suspense fallback={null}>
      <CoPilotInner />
    </Suspense>
  );
}
