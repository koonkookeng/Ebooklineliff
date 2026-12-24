'use client';

// SSOT Phase 073 §6 — Role-based merchant sidebar (Zero Redundant shared nav)
// Canonical: apps/frontend/components/dashboard/MerchantSidebar.tsx
// - MERCHANT_VIEW (stock/parcels/labels), INSTRUCTOR_VIEW (courses/HLS/quiz
//   stats), HYBRID_VIEW (union). Role persists in localStorage.
// - Sovereign Apex visual (Deep Navy Slate / Emerald / Gold).
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import s from './dashboard.module.css';

export type MerchantView = 'MERCHANT_VIEW' | 'INSTRUCTOR_VIEW' | 'HYBRID_VIEW';

const VIEW_KEY = 'merchant-view';

const MENUS: Record<MerchantView, Array<{ href: string; label: string; hint: string }>> = {
  MERCHANT_VIEW: [
    { href: '/merchant', label: 'ภาพรวมร้าน', hint: 'GMV และสถานะวันนี้' },
    { href: '/merchant/products', label: 'สินค้าและสต็อก', hint: 'จัดการแคตตาล็อก' },
    { href: '/merchant/orders', label: 'พัสดุและใบปะหน้า', hint: 'สถานะจัดส่ง' },
    { href: '/inventory', label: 'คลังสินค้า', hint: 'สต็อกและการเคลื่อนไหว' },
    { href: '/inventory/batch', label: 'สต็อกหลายรายการ', hint: 'นำเข้า/ปรับปรุงแบบกลุ่ม' },
    { href: '/inventory/labels', label: 'ป้ายสินค้า', hint: 'พิมพ์ป้าย/บาร์โค้ด' },
    { href: '/fulfillment', label: 'จัดส่ง', hint: 'คิวแพ็กและจัดส่ง' },
    { href: '/fulfillment/print', label: 'พิมพ์ใบปะหน้า', hint: 'ป้ายขนส่ง' },
    { href: '/seller/finance', label: 'การเงินผู้ขาย', hint: 'รายรับ/ค่าธรรมเนียม/WHT' },
    { href: '/seller/payout', label: 'จ่ายเงินผู้ขาย', hint: 'สถานะการจ่าย' },
    { href: '/merchant/payouts', label: 'เบิกถอนเงิน', hint: 'ยอดรับสุทธิ' },
    { href: '/payout-center', label: 'ศูนย์จ่ายเงิน', hint: 'บัญชีรับเงิน' },
    { href: '/corporate', label: 'องค์กร B2B', hint: 'ที่นั่งและใบเสนอราคา' },
    { href: '/merchant/analytics', label: 'วิเคราะห์ยอดขาย', hint: 'แนวโน้มรายวัน' },
  ],
  INSTRUCTOR_VIEW: [
    { href: '/merchant', label: 'ภาพรวม', hint: 'สรุปผลการสอน' },
    { href: '/merchant/products', label: 'คอร์สเรียน', hint: 'จัดการสินค้าเรียนรู้' },
    { href: '/merchant/studio', label: 'สตูดิโอ HLS', hint: 'อัปโหลดวิดีโอ' },
    { href: '/builder', label: 'Course Builder', hint: 'สร้างบทเรียน/ควิซ' },
    { href: '/courses/default/builder', label: 'Curriculum Tree', hint: 'โครงสร้างคอร์ส' },
    { href: '/creator/co-pilot', label: 'AI Co-Pilot', hint: 'ช่วยร่างบทเรียน/แคปชัน' },
    { href: '/creator/kyc', label: 'KYC ผู้สร้าง', hint: 'ยืนยันตัวตน' },
    { href: '/creator/appeals', label: 'อุทธรณ์', hint: 'ติดตามการโมเดอเรชัน' },
    { href: '/seller/finance', label: 'รายได้ผู้สอน', hint: 'WHT 3%/5% และ 50 ทวิ' },
    { href: '/merchant/payouts', label: 'เบิกถอนเงิน', hint: 'รายได้ผู้สอน' },
    { href: '/merchant/analytics', label: 'สถิติวิดีโอ', hint: 'ประสิทธิภาพคอนเทนต์' },
  ],
  HYBRID_VIEW: [
    { href: '/merchant', label: 'ภาพรวม', hint: 'ศูนย์กลางร้าน' },
    { href: '/merchant/products', label: 'สินค้าและคอร์ส', hint: 'Product Builder' },
    { href: '/merchant/studio', label: 'สตูดิโอ HLS', hint: 'อัปโหลดและทรานscode' },
    { href: '/builder', label: 'Course Builder', hint: 'จัดโครงสร้างบทเรียน' },
    { href: '/creator/co-pilot', label: 'AI Co-Pilot', hint: 'ผู้ช่วยผู้สร้าง' },
    { href: '/inventory', label: 'คลังสินค้า', hint: 'สต็อก real-time' },
    { href: '/fulfillment', label: 'จัดส่ง', hint: 'Fulfillment' },
    { href: '/merchant/orders', label: 'คำสั่งซื้อ', hint: 'ออเดอร์และใบปะหน้า' },
    { href: '/seller/finance', label: 'การเงิน/WHT', hint: 'Ledger และ 50 ทวิ' },
    { href: '/merchant/payouts', label: 'เบิกถอนเงิน', hint: 'Payout' },
    { href: '/payout-center', label: 'ศูนย์จ่ายเงิน', hint: 'บัญชีรับเงิน' },
    { href: '/corporate', label: 'องค์กร B2B', hint: 'Multi-seat allocation' },
    { href: '/merchant/analytics', label: 'วิเคราะห์', hint: 'BI รายวัน' },
  ],
};

const VIEW_LABELS: Record<MerchantView, string> = {
  MERCHANT_VIEW: 'ร้านค้า',
  INSTRUCTOR_VIEW: 'ผู้สอน',
  HYBRID_VIEW: 'ไฮบริด',
};

function isActive(pathname: string, href: string): boolean {
  if (href === '/merchant') return pathname === '/merchant';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MerchantSidebar({ storeName, logoUrl }: { storeName: string; logoUrl?: string }) {
  const pathname = usePathname();
  const [view, setView] = useState<MerchantView>('HYBRID_VIEW');
  const [open, setOpen] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY) as MerchantView | null;
      if (saved && MENUS[saved]) setView(saved);
    } catch {
      // Private mode: stay hybrid.
    }
  }, []);

  function switchView(next: MerchantView) {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Best-effort persistence.
    }
  }

  return (
    <aside className={s.sidebar}>
      <div className={s.brand}>
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={storeName} width={38} height={38} style={{ borderRadius: 12, objectFit: 'cover' }} />
        ) : (
          <div className={s.brandMark} aria-hidden="true">
            {storeName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className={s.brandText}>
          <strong>{storeName}</strong>
          <small>Sovereign Merchant Workspace</small>
        </div>
        <button
          type="button"
          className={s.menuToggle}
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'ซ่อนเมนู' : 'แสดงเมนู'}
          aria-expanded={open}
        >
          {open ? '×' : '☰'}
        </button>
      </div>

      <nav className={s.nav} data-open={open} aria-label="เมนูผู้ขาย">
        <p className={s.navTitle}>พื้นที่ทำงาน</p>
        {MENUS[view].map((m) => {
          const active = isActive(pathname, m.href);
          return (
            <a
              key={m.href}
              href={m.href}
              className={`${s.navLink} ${active ? s.navLinkActive : ''}`}
              aria-current={active ? 'page' : undefined}
              title={m.hint}
            >
              <span className={s.navDot} aria-hidden="true" />
              <span>{m.label}</span>
            </a>
          );
        })}
      </nav>

      <div className={s.viewSwitch} data-open={open} aria-label="โหมดมุมมอง">
        {(Object.keys(MENUS) as MerchantView[]).map((v) => (
          <button
            key={v}
            type="button"
            className={`${s.viewBtn} ${v === view ? s.viewBtnActive : ''}`}
            disabled={v === view}
            onClick={() => switchView(v)}
          >
            {VIEW_LABELS[v]}
          </button>
        ))}
      </div>
    </aside>
  );
}
