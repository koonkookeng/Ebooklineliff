'use client';

// SSOT — Seller payout page using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(dashboard)/seller/payout/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import MainTemplate from '../../../../components/main-template/MainTemplate';

function SellerPayoutInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';

  return (
    <MainTemplate
      title="จ่ายเงินผู้ขาย"
      pageTitle="จ่ายเงินผู้ขาย"
      kicker="ผู้ขาย"
      navItems={[
        { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
        { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
        { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดารร้านค้าและออเดอร์' },
        { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
        { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
      ]}
    >
      <div className="p-4">
        <h2 className="text-xl font-bold text-gray-800 mb-4">จ่ายเงินผู้ขาย</h2>
        <p className="text-gray-600">
          สถานะการจ่ายเงินและรายการถอนเงิน
        </p>
      </div>
    </MainTemplate>
  );
}

export default function SellerPayoutPage() {
  return (
    <Suspense fallback={null}>
      <SellerPayoutInner />
    </Suspense>
  );
}