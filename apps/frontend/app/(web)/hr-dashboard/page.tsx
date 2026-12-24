// SSOT Phase 098 Task 5 — HR dashboard web entry
// Canonical: apps/frontend/app/(web)/hr-dashboard/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { HrDashboard } from '../../../components/hr/HrDashboard';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import st from '../../../components/dashboard/dashboard.module.css';

function HrDashboardInner() {
  const params = useSearchParams();
  const orgId = params.get('orgId');
  const nav = [
    { href: orgId ? `/hr-dashboard?orgId=${encodeURIComponent(orgId)}` : '/hr-dashboard', label: 'HR Dashboard' },
    { href: '/admin/users', label: 'ผู้ใช้' },
    { href: '/corporate', label: 'องค์กร' },
  ];
  if (!orgId) {
    return (
      <SovereignFrame kicker="Corporate HR" title="HR Dashboard" subtitle="ต้องระบุองค์กรก่อนใช้งาน" nav={nav}>
        <div className={st.messageError} role="alert">
          ไม่พบรหัสองค์กร (ต้องระบุพารามิเตอร์ <span className={st.mono}>orgId</span>) เพื่อแสดงแดชบอร์ด HR
        </div>
      </SovereignFrame>
    );
  }
  return (
    <SovereignFrame
      kicker="Corporate HR"
      title="HR Dashboard"
      subtitle={`ภาพรวมการเรียนและพนักงานขององค์กร ${orgId}`}
      nav={nav}
    >
      <section className={st.panel}>
        <div className={st.panelHeader}>
          <div>
            <h2 className={st.panelTitle}>แดชบอร์ด HR</h2>
            <p className={st.panelSub}>Organization: <span className={st.mono}>{orgId}</span></p>
          </div>
        </div>
        <div className={st.panelBody}><HrDashboard organizationId={orgId} /></div>
      </section>
    </SovereignFrame>
  );
}

export default function WebHrDashboardPage() {
  return (
    <Suspense fallback={null}>
      <HrDashboardInner />
    </Suspense>
  );
}
