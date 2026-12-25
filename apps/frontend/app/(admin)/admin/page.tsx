'use client';

// SSOT — Admin home page using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(admin)/admin/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import MainTemplate from '../../../components/main-template/MainTemplate';
import Link from 'next/link';

const HQ_LINKS = [
  { href: '/admin/users', label: 'ผู้ใช้ทั้งหมด', desc: 'RBAC, freeze, impersonation audit' },
  { href: '/admin/kyc-queue', label: 'คิว KYC', desc: 'อนุมัติ/ปฏิเสธพร้อมเหตุผล PDPA' },
  { href: '/admin/kyc', label: 'KYC Center', desc: 'ภาพรวมการยืนยันตัวตน' },
  { href: '/admin/analytics', label: 'Analytics', desc: 'Funnel, GMV, drop-off' },
  { href: '/admin/finance/clearing', label: 'Clearing', desc: 'ยอดรอเคลียร์และ payout' },
  { href: '/finance/slip-review', label: 'ตรวจสลิป', desc: 'Layer 1/2 + HR-06 ±5%' },
  { href: '/financial-clearinghouse', label: 'Clearinghouse', desc: ' reconciliation การเงิน' },
  { href: '/admin/reconciliation', label: 'กระทบยอด', desc: ' bank/order ledger match' },
  { href: '/moderation', label: 'Moderation', desc: 'คิวเนื้อหาและอุทธรณ์' },
  { href: '/notifications', label: 'Notifications', desc: 'broadcast / ops alerts' },
  { href: '/dashboard/audit-logs', label: 'Audit Logs', desc: 'immutable append-only trail' },
  { href: '/dashboard/storage-management', label: 'Storage/R2', desc: 'egress, queue, DLQ health' },
  { href: '/finance/receiving-banks', label: 'บัญชีรับเงิน', desc: 'whitelist บัญชีรับโอน' },
  { href: '/fulfillment/batch-print', label: 'Batch Print', desc: 'ใบปะหน้ารายการใหญ่' },
  { href: '/super-admin/tenants', label: 'Tenants', desc: 'multi-tenant governance' },
  { href: '/hr-dashboard', label: 'HR Dashboard', desc: 'ทีมและสิทธิ์ปฏิบัติการ' },
  { href: '/sandbox', label: 'Sandbox', desc: 'LINE review / isolated test' },
];

function AdminHomeInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const q = `?tenant=${encodeURIComponent(tenant)}`;

  return (
    <MainTemplate
      title="Admin Command Center"
      kicker="Tenant HQ"
      navItems={[
        { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
        { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
        { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดการร้านค้าและออเดอร์' },
        { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
        { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
      ]}
    >
      <>
      <div className="px-6 py-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {HQ_LINKS.map((item) => (
            <Link
              key={item.href}
              href={`${item.href}${q}`}
              className="p-4 border rounded hover:bg-gray-800/50 transition-colors"
              style={{ minHeight: 88, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 16, border: '1px solid rgba(148,163,184,0.32)', borderRadius: 14, background: 'linear-gradient(180deg, rgba(22,38,60,0.72), rgba(13,24,41,0.88))', textDecoration: 'none' }}
            >
              <div style={{ fontWeight: 700, color: 'inherit' }}>{item.label}</div>
              <div style={{ fontSize: 12, opacity: 0.78, marginTop: 6 }}>{item.desc}</div>
              <div style={{ fontSize: 12, marginTop: 10, color: 'var(--sv-emerald, #10b981)' }}>{item.href}</div>
            </Link>
          ))}
        </div>
      </div>

      <section className="mt-6">
        <div className="panelHeader">
          <div>
            <h2 className="panelTitle">Governance Journey</h2>
            <p className="panelSub">KYC/Moderation → Slip Review/Clearinghouse → Audit Logs</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/kyc-queue${q}`} className="btnSecondary">1. KYC Queue</Link>
          <Link href={`/moderation${q}`} className="btnSecondary">2. Moderation</Link>
          <Link href={`/finance/slip-review${q}`} className="btnSecondary">3. Slip Review</Link>
          <Link href={`/financial-clearinghouse${q}`} className="btnSecondary">4. Clearinghouse</Link>
          <Link href={`/dashboard/audit-logs${q}`} className="btnSecondary">5. Audit Logs</Link>
        </div>
      </section>
      </>
    </MainTemplate>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={null}>
      <AdminHomeInner />
    </Suspense>
  );
}