'use client';

// SSOT Phase 073 §6 — Merchant overview using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(dashboard)/merchant/page.tsx
import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMerchantDashboard } from '../../../hooks/useMerchantDashboard';
import MainTemplate from '../../../../components/main-template/MainTemplate';
import s from '../../../components/dashboard/dashboard.module.css';

function OverviewInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const { totals, rows } = useMerchantDashboard(slug);
  const max = Math.max(1, ...rows.map((r) => Number(r.totalGmv || 0)));
  const recent = rows.slice(-7).reverse();

  return (
    <div className={s.page}>
      <div className={s.pageHeader}>
        <div className={s.pageHeaderText}>
          <span className={s.kicker}>Merchant Overview</span>
          <h1 className={s.title}>ภาพรวมร้าน {slug}</h1>
          <p className={s.subtitle}>ติดตาม GMV ออเดอร์ และนักเรียนใหม่แบบเรียลไทม์ พร้อมสัญญาณยอดขายรายวันเพื่อช่วยตัดสินใจได้เร็วขึ้น</p>
        </div>
        <div className={s.headerActions}>
          <a className={s.btnSecondary} href={`/merchant/products?tenant=${encodeURIComponent(slug)}`}>จัดการสินค้า</a>
          <a className={s.btnPrimary} href={`/merchant/orders?tenant=${encodeURIComponent(slug)}`}>ดูคำสั่งซื้อ</a>
        </div>
      </div>

      <div className={s.kpiGrid}>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>GMV 30 วัน</span>
          <div className={`${s.kpiValue} ${s.kpiValueEmerald}`}>฿{totals.gmv.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div className={s.kpiMeta}>ยอดขายรวมก่อนหักค่าธรรมเนียม</div>
        </div>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>ออเดอร์</span>
          <div className={s.kpiValue}>{totals.orders.toLocaleString('th-TH')}</div>
          <div className={s.kpiMeta}>คำสั่งซื้อในช่วง 30 วัน</div>
        </div>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>นักเรียนใหม่</span>
          <div className={`${s.kpiValue} ${s.kpiValueGold}`}>{totals.students.toLocaleString('th-TH')}</div>
          <div className={s.kpiMeta}>ผู้เรียนที่เริ่มต้นใหม่</div>
        </div>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>สถานะระบบ</span>
          <div className={s.kpiValue} style={{ fontSize: 18 }}>พร้อมทำงาน</div>
          <div className={s.kpiMeta}><span className={`${s.badge} ${s.badgeOk}`}>LIVE SYNC</span></div>
        </div>
      </div>

      <div className={s.split}>
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>ยอดขายรายวัน</h2>
              <p className={s.panelSub}>ภาพรวม GMV รายวัน (แท่งสูงขึ้นหมายถึงยอดขายสูงขึ้น)</p>
            </div>
            <span className={`${s.badge} ${s.badgeMuted}`}>{rows.length} วัน</span>
          </div>
          <div className={s.panelBody}>
            {rows.length === 0 ? (
              <p className={s.hint}>ยังไม่มีข้อมูลยอดขายในช่วงนี้ เมื่อมีออเดอร์เข้าระบบ กราฟจะแสดงที่นี่</p>
            ) : (
              <div className={s.bars} aria-label="กราฟ GMV รายวัน">
                {rows.map((r) => {
                  const v = Number(r.totalGmv || 0);
                  const pct = Math.max(2, Math.round((v / max) * 100));
                  return (
                    <div key={r.recordDate} className={s.barCol} title={`${r.recordDate}: ฿${v.toLocaleString('th-TH')}`}>
                      <div className={s.barFill} style={{ height: `${pct}%` }} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>กิจกรรมล่าสุด</h2>
              <p className={s.panelSub}>สรุปรายวันที่มีการเคลื่อนไหว</p>
            </div>
          </div>
          <div className={s.panelBody}>
            {recent.length === 0 ? (
              <p className={s.hint}>ยังไม่มีกิจกรรมล่าสุด</p>
            ) : (
              <ul className={s.noteList}>
                {recent.map((r) => (
                  <li key={r.recordDate} className={s.noteItem}>
                    <span className={`${s.noteDot} ${Number(r.totalGmv || 0) > 0 ? s.noteDotGreen : s.noteDotGold}`} aria-hidden="true" />
                    <div>
                      <div style={{ color: '#e8eef7', fontWeight: 600 }}>{r.recordDate.slice(0, 10)}</div>
                      <div>GMV ฿{Number(r.totalGmv || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 })} · {r.totalOrders} ออเดอร์ · {r.newStudentsCount} นักเรียนใหม่</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function MerchantOverviewPage() {
  return (
    <Suspense fallback={null}>
      <MainTemplate
        title="ภาพรวมร้านค้า"
        pageTitle="ภาพรวมร้าน {slug}"
        kicker="ร้านค้า"
        pageSubtitle="ติดตาม GMV ออเดอร์ และนักเรียนใหม่แบบเรียลไทม์ พร้อมสัญญาณยอดขายรายวันเพื่อช่วยตัดสินใจได้เร็วขึ้น"
        navItems={[
          { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
          { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
          { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดการร้านค้าและออเดอร์' },
          { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
          { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
        ]}
      >
        <OverviewInner />
      </MainTemplate>
    </Suspense>
  );
}