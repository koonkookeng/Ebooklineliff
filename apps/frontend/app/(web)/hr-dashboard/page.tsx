'use client';

// SSOT Phase 098 Task 5 — HR dashboard web using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(web)/hr-dashboard/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import MainTemplate from '../../../components/main-template/MainTemplate';
import { HrDashboard } from '../../../components/hr/HrDashboard';

function HrDashboardInner() {
  const params = useSearchParams();
  const orgId = params.get('orgId');

  return (
    <MainTemplate
      title="HR Dashboard"
      kicker="Corporate HR"
      navItems={[
        { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
        { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
        { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดารร้านค้าและออเดอร์' },
        { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
        { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
      ]}
    >
      <div className="p-4">
        <h2 className="text-xl font-bold text-gray-800 mb-4">HR Dashboard</h2>
        {orgId ? (
          <p className="text-gray-600">Organization: <span className="mono">{orgId}</span></p>
        ) : (
          <p className="text-gray-600 text-sm">กรุณาระบุพารามิเตอร์ orgId เพื่อแสดงแดชบอร์ด HR</p>
        )}

        <div className="space-y-4">
          <HrDashboard organizationId={orgId ?? ''} />
        </div>
      </div>
    </MainTemplate>
  );
}

export default function WebHrDashboardPage() {
  return (
    <Suspense fallback={null}>
      <HrDashboardInner />
    </Suspense>
  );
}