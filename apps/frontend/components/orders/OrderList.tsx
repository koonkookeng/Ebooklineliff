// SSOT Phase 077 §1 + Phase 166 — Order history (tabbed, responsive, Sovereign Apex)
// Canonical: apps/frontend/components/orders/OrderList.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { Order } from '../../lib/checkout';
import { OrderStatusEnumFromOrder as OrderStatusEnum } from '@repo/shared';
import styles from './orders.module.css';

type TabType = 'ALL' | 'PENDING' | 'SHIPPING' | 'COMPLETED' | 'CANCELLED';

const TABS: { label: string; value: TabType }[] = [
  { label: 'ทั้งหมด', value: 'ALL' },
  { label: 'รอชำระ', value: 'PENDING' },
  { label: 'กำลังจัดส่ง', value: 'SHIPPING' },
  { label: 'สำเร็จแล้ว', value: 'COMPLETED' },
  { label: 'ยกเลิก', value: 'CANCELLED' },
];

const STATUS_MAP: Record<TabType, string[]> = {
  ALL: [],
  PENDING: [OrderStatusEnum.enum.PENDING_PAYMENT, OrderStatusEnum.enum.PAYMENT_VERIFYING],
  SHIPPING: [OrderStatusEnum.enum.PROCESSING, OrderStatusEnum.enum.SHIPPED],
  COMPLETED: [OrderStatusEnum.enum.DELIVERED, OrderStatusEnum.enum.COMPLETED],
  CANCELLED: [OrderStatusEnum.enum.CANCELLED, OrderStatusEnum.enum.REFUNDED, OrderStatusEnum.enum.EXPIRED],
};

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'รอชำระเงิน',
  PAYMENT_VERIFYING: 'กำลังตรวจสอบ',
  PROCESSING: 'กำลังเตรียม',
  SHIPPED: 'จัดส่งแล้ว',
  DELIVERED: 'ส่งถึงแล้ว',
  COMPLETED: 'สำเร็จ',
  CANCELLED: 'ยกเลิก',
  REFUNDED: 'คืนเงิน',
  EXPIRED: 'หมดอายุ',
};

export function OrderList({ orders }: { orders: Order[] }) {
  const [activeTab, setActiveTab] = useState<TabType>('ALL');

  const filtered = orders.filter((o) => {
    if (activeTab === 'ALL') return true;
    return STATUS_MAP[activeTab].includes(o.orderStatus);
  });

  return (
    <div data-order-list="true">
      <div role="tablist" aria-label="สถานะคำสั่งซื้อ" className={styles.tabs}>
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={`orders-tab-${t.value}`}
            aria-controls="orders-panel"
            aria-selected={activeTab === t.value}
            onClick={() => setActiveTab(t.value)}
            className={`${styles.tab} ${activeTab === t.value ? styles.tabActive : ''}`}
            data-filter={t.value}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="orders-panel" role="tabpanel" aria-labelledby={`orders-tab-${activeTab}`} className={styles.listWrap}>
        {filtered.length === 0 ? (
          <div className={styles.stateBox}>
            <div className={styles.stateIcon} aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="M16 13H8" />
                <path d="M16 17H8" />
              </svg>
            </div>
            <h3 className={styles.stateTitle}>ไม่พบรายการในสถานะนี้</h3>
            <p className={styles.stateText}>ลองเลือกสถานะอื่น หรือกลับไปดูรายการคำสั่งซื้อทั้งหมด</p>
          </div>
        ) : (
          <div className={styles.stack}>
            {filtered.map((order) => (
              <article key={order.id} className={styles.orderCard} data-order-status={order.orderStatus}>
                <div className={styles.orderTop}>
                  <div>
                    <div className={styles.orderLabel}>เลขที่คำสั่งซื้อ</div>
                    <div className={styles.orderNo}>{order.orderNumber}</div>
                    <div className={styles.orderMeta}>{new Date(order.createdAt).toLocaleString('th-TH')}</div>
                  </div>
                  <div className={styles.orderStatusWrap}>
                    <span className={`${styles.badge} ${toneClass(order.orderStatus)}`}>
                      {STATUS_LABEL[order.orderStatus] ?? order.orderStatus}
                    </span>
                  </div>
                </div>

                <div className={styles.orderItems}>
                  {order.orderItems.map((item) => (
                    <div key={item.id} className={styles.orderItem}>
                      <span className={styles.orderItemName}>{item.productTitle}</span>
                      <span className={styles.orderQty}>x{item.quantity}</span>
                    </div>
                  ))}
                </div>

                <div className={styles.orderBottom}>
                  <div>
                    <div className={styles.orderTotalLabel}>ยอดสุทธิ</div>
                    <div className={styles.orderTotal}>฿{order.netAmount.toLocaleString('th-TH')}</div>
                  </div>
                  <div className={styles.orderActions}>
                    <Link href={`/orders/${order.id}/tracking`} className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 5v3h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                      ติดตามพัสดุ
                    </Link>
                    <Link href={`/receipt/${order.id}`} className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>
                      ใบเสร็จ
                    </Link>
                    {isDigital(order) && order.orderStatus === 'COMPLETED' && (
                      <Link href={digitalHref(order)} className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 3l14 9-14 9V3z"/></svg>
                        เข้าชม/อ่านเลย
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function toneClass(status: string): string {
  switch (status) {
    case 'PENDING_PAYMENT':
      return styles.badgeWarn;
    case 'PAYMENT_VERIFYING':
    case 'PROCESSING':
    case 'SHIPPED':
      return styles.badgeEmerald;
    case 'DELIVERED':
    case 'COMPLETED':
      return styles.badgeGold;
    case 'CANCELLED':
    case 'REFUNDED':
    case 'EXPIRED':
      return styles.badgeDanger;
    default:
      return '';
  }
}

function isDigital(order: Order) {
  return order.orderItems.some((i) => i.productType !== 'PHYSICAL_BOOK');
}

/** Digital quick access: reader for E-Books, library for courses/bundles. */
function digitalHref(order: Order): string {
  const ebook = order.orderItems.find((i) => i.productType === 'EBOOK');
  return ebook ? `/reader/${ebook.productId}` : '/library';
}
