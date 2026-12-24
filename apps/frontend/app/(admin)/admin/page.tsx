// Admin / Tenant HQ dashboard landing.
// Canonical: apps/frontend/app/(admin)/admin/page.tsx
'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import s from '../../../components/dashboard/dashboard.module.css';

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
    <SovereignFrame
      kicker="Tenant HQ"
      title="Admin Command Center"
      subtitle="ควบคุม GMV, clearing, slip review, KYC, moderation และ audit trail ข้าม tenant"
      nav={[
        { href: `/admin${q}`, label: 'HQ Dashboard' },
        { href: `/admin/users${q}`, label: 'ผู้ใช้' },
        { href: `/admin/kyc-queue${q}`, label: 'คิว KYC' },
        { href: `/finance/slip-review${q}`, label: 'ตรวจสลิป' },
        { href: `/dashboard/audit-logs${q}`, label: 'Audit' },
      ]}
      actions={
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
          <span>Tenant</span>
          <select
            aria-label="เลือก tenant"
            defaultValue={tenant}
            onChange={(e) => {
              const url = new URL(window.location.href);
              url.searchParams.set('tenant', e.target.value);
              window.location.assign(url.toString());
            }}
            style={{ minHeight: 36, borderRadius: 8, padding: '0 10px' }}
          >
            {[tenant, 'default'].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </label>
      }
    >
      <div className={s.kpiGrid} style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
        <Link href={`/admin/finance/clearing${q}`} className={s.kpiCard} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className={s.kpiLabel}>ยอดรอเคลียร์</span>
          <div className={`${s.kpiValue} ${s.kpiValueGold}`}>ดูคิว</div>
          <span className={s.kpiLabel}>Clearing queue</span>
        </Link>
        <Link href={`/finance/slip-review${q}`} className={s.kpiCard} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className={s.kpiLabel}>สลิปรอตรวจ</span>
          <div className={s.kpiValue}>Layer 1/2</div>
          <span className={s.kpiLabel}>HR-06 ±5%</span>
        </Link>
        <Link href={`/dispute${q}`} className={s.kpiCard} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className={s.kpiLabel}>ข้อพิพาท</span>
          <div className={s.kpiValue}>ตรวจเคส</div>
          <span className={s.kpiLabel}>Dispute / chargeback risk</span>
        </Link>
        <Link href={`/admin/kyc-queue${q}`} className={s.kpiCard} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className={s.kpiLabel}>KYC ค้างอนุมัติ</span>
          <div className={s.kpiValue}>คิวตรวจ</div>
          <span className={s.kpiLabel}>PDPA-aware review</span>
        </Link>
      </div>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>โมดูลควบคุมหลัก</h2>
            <p className={s.panelSub}>ทุกลิงก์เชื่อมไปยังหน้าปฏิบัติการจริงของ Tenant HQ</p>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {HQ_LINKS.map((item) => (
            <Link key={item.href} href={`${item.href}${q}`} className={s.kpiCard} style={{ textDecoration: 'none', color: 'inherit', minHeight: 88 }}>
              <div style={{ fontWeight: 700 }}>{item.label}</div>
              <div style={{ fontSize: 12, opacity: 0.78, marginTop: 6 }}>{item.desc}</div>
              <div style={{ fontSize: 12, marginTop: 10, color: 'var(--sv-emerald, #10b981)' }}>{item.href}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>Governance Journey</h2>
            <p className={s.panelSub}>KYC/Moderation → Slip Review/Clearinghouse → Audit Logs</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link href={`/admin/kyc-queue${q}`} className={s.btnSecondary}>1. KYC Queue</Link>
          <Link href={`/moderation${q}`} className={s.btnSecondary}>2. Moderation</Link>
          <Link href={`/finance/slip-review${q}`} className={s.btnSecondary}>3. Slip Review</Link>
          <Link href={`/financial-clearinghouse${q}`} className={s.btnSecondary}>4. Clearinghouse</Link>
          <Link href={`/dashboard/audit-logs${q}`} className={s.btnSecondary}>5. Audit Logs</Link>
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={null}>
      <AdminHomeInner />
    </Suspense>
  );
}
