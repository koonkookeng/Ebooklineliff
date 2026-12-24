// SSOT Phase 123 Task 7 §6.1 — storage management console page (5-state)
// Canonical: apps/frontend/app/(admin)/dashboard/storage-management/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { StorageDashboard } from '@/components/storage/StorageDashboard';
import { SovereignFrame } from '@/components/dashboard/SovereignFrame';
import st from '@/components/dashboard/dashboard.module.css';

function StorageManagementInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const bucket = params.get('bucket') ?? 'omni-commerce-vault';
  return (
    <SovereignFrame
      kicker="Admin Ops"
      title="Storage Management"
      subtitle={`จัดการพื้นที่จัดเก็บไฟล์และอ็อบเจ็กต์สำหรับ tenant ${tenant}`}
    >
      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>Storage Dashboard</h2><p className={st.panelSub}>Bucket: <span className={st.mono}>{bucket}</span></p></div></div>
        <div className={st.panelBody}><StorageDashboard tenant={tenant} bucket={bucket} /></div>
      </section>
    </SovereignFrame>
  );
}

export default function StorageManagementPage() {
  return (
    <Suspense fallback={null}>
      <StorageManagementInner />
    </Suspense>
  );
}
