// SSOT Phase 097 Task 7 — Corporate HR dashboard page
// Canonical: apps/frontend/app/(dashboard)/corporate/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CorporateDashboard } from '../../../components/b2b/CorporateDashboard';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import s from '../../../components/dashboard/dashboard.module.css';

function CorporateInner() {
  const params = useSearchParams();
  const accountId = params.get('accountId') ?? '';
  return (
    <SovereignFrame
      kicker="Corporate B2B"
      title="Corporate Dashboard"
      subtitle="ภาพรวมบัญชีองค์กร สิทธิ์พนักงาน และการใช้งานคอร์สสำหรับทีม HR"
    >
      {!accountId ? (
        <div className={s.messageError} role="alert">เลือกรหัสองค์กรก่อนดูแดชบอร์ด (พารามิเตอร์ accountId)</div>
      ) : (
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>ข้อมูลองค์กร</h2>
              <p className={s.panelSub}>Account: <span className={s.mono}>{accountId}</span></p>
            </div>
          </div>
          <div className={s.panelBody}>
            <CorporateDashboard corporateAccountId={accountId} />
          </div>
        </section>
      )}
    </SovereignFrame>
  );
}

export default function CorporateDashboardPage() {
  return (
    <Suspense fallback={null}>
      <CorporateInner />
    </Suspense>
  );
}
