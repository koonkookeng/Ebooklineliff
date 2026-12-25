'use client';

// SSOT — Inventory page using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(dashboard)/inventory/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import MainTemplate from '../../../../components/main-template/MainTemplate';

function InventoryInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';

  return (
    <MainTemplate
      title="คลังสินค้า"
      pageTitle="คลังสินค้า"
      kicker="คลังสินค้า"
      navItems={[
        { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
        { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
        { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดการร้านค้าและออเดอร์' },
        { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
        { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
      ]}
    >
      <div className="p-4">
        <h2 className="text-xl font-bold text-gray-800 mb-4">คลังสินค้า</h2>
        <p className="text-gray-600">
          จัดการสต็อกและการเคลื่อนไหวของสินค้าในระบบ
        </p>
      </div>
    </MainTemplate>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={null}>
      <InventoryInner />
    </Suspense>
  );
}