'use client';

// SSOT — Creator Co-Pilot page using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(dashboard)/creator/co-pilot/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import MainTemplate from '../../../../components/main-template/MainTemplate';

function CreatorCoPilotInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';

  return (
    <MainTemplate
      title="AI Co-Pilot"
      pageTitle="AI Co-Pilot"
      kicker="ผู้สร้าง"
      navItems={[
        { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
        { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
        { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดการร้านค้าและออเดอร์' },
        { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
        { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
      ]}
    >
      <div className="p-4">
        <h2 className="text-xl font-bold text-gray-800 mb-4">AI Co-Pilot</h2>
        <p className="text-gray-600">
          ช่วยร่างบทเรียน แคปชัน และเนื้อหาคอร์สเรียน
        </p>
      </div>
    </MainTemplate>
  );
}

export default function CreatorCoPilotPage() {
  return (
    <Suspense fallback={null}>
      <CreatorCoPilotInner />
    </Suspense>
  );
}