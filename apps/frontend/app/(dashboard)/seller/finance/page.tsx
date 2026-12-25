'use client';

// SSOT Phase 081 Task 7 — Seller finance workspace using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(dashboard)/seller/finance/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFinanceWallet } from '../../../../hooks/useFinanceWallet';
import { RealTimeWalletCard } from '../../../../components/finance/RealTimeWalletCard';
import { LedgerHistory } from '../../../../components/finance/LedgerHistory';
import MainTemplate from '../../../../components/main-template/MainTemplate';
import s from '../../../../components/dashboard/dashboard.module.css';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';

function SellerFinanceInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const { status, error, overview, retry } = useFinanceWallet(slug);

  return (
    <MainTemplate
      title="การเงินผู้ขาย"
      pageTitle="การเงินผู้ขาย"
      kicker="ผู้ขาย"
      pageSubtitle="ภาพรวมกระเป๋าเงิน รายการเดินบัญชี และสถานะยอดที่ถอนได้แบบเรียลไทม์"
      navItems={[
        { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
        { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
        { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดการร้านค้าและออเดอร์' },
        { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
        { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
      ]}
    >
      {(status === 'LIFF_INIT' || status === 'LOADING') && (
        <div className={s.panel}><div className={s.panelBody}><p className={s.hint}>กำลังโหลดบัญชีการเงิน…</p></div></div>
      )}
      {(status === 'ERROR' || (!overview && status !== 'LIFF_INIT' && status !== 'LOADING')) && (
        <div className={s.messageError} role="alert">
          โหลดไม่สำเร็จ{error ? `: ${error}` : ''}{' '}
          <button type="button" className={s.bannerRetry} onClick={retry} style={{ marginLeft: 8 }}>ลองใหม่</button>
        </div>
      )}
      {overview && status !== 'ERROR' && (
        <>
          <section className={s.panel}>
            <div className={s.panelHeader}>
              <div>
                <h2 className={s.panelTitle}>กระเป๋าเงินแบบเรียลไทม์</h2>
                <p className={s.panelSub}>ยอดคงเหลือและยอดพร้อมถอน</p>
              </div>
              <span className={`${s.badge} ${s.badgeOk}`}>LIVE</span>
            </div>
            <div className={s.panelBody}>
              <RealTimeWalletCard slug={slug} overview={overview} />
            </div>
          </section>
          <section className={s.panel}>
            <div className={s.panelHeader}>
              <div>
                <h2 className={s.panelTitle}>ประวัติรายการเดินบัญชี</h2>
                <p className={s.panelSub}>ตรวจสอบธุรกรรมย้อนหลังได้</p>
              </div>
            </div>
            <div className={s.panelBody}>
              <LedgerHistory slug={slug} />
            </div>
          </section>
        </>
      )}
    </MainTemplate>
  );
}

export default function SellerFinancePage() {
  return (
    <Suspense fallback={null}>
      <SellerFinanceInner />
    </Suspense>
  );
}