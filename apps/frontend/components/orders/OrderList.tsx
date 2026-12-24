// SSOT Phase 077 §1 + Phase 166 §2.3 (A7) — Order history (tabbed, responsive)
// Canonical: apps/frontend/components/orders/OrderList.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { Order } from '../../lib/checkout';
import { OrderStatusEnumFromOrder as OrderStatusEnum } from '@repo/shared';
import styles from '../learning/learning.module.css';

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
    <div>
      <div role="tablist" aria-label="สถานะคำสั่งซื้อ" className={styles.pills} style={{ marginBottom: 16 }}>
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={`orders-tab-${t.value}`}
            aria-controls="orders-panel"
            aria-selected={activeTab === t.value}
            onClick={() => setActiveTab(t.value)}
            className={`${styles.pill} ${activeTab === t.value ? styles.pillActive : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="orders-panel" role="tabpanel" aria-labelledby={`orders-tab-${activeTab}`} className={styles.stack}>
        {filtered.length === 0 ? (
          <div className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={styles.stateIcon}>🧾</div>
              <h2 className={styles.stateTitle}>ไม่มีรายการคำสั่งซื้อ</h2>
              <p className={styles.stateText}>เมื่อคุณสั่งซื้อสินค้า รายการจะแสดงที่นี่ พร้อมสถานะการชำระและการจัดส่ง</p>
              <div className={styles.linkRow} style={{ justifyContent: 'center' }}>
                <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/storefront">ไปหน้าร้าน</Link>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href="/cart">ดูตะกร้า</Link>
              </div>
            </div>
          </div>
        ) : (
          filtered.map((order) => (
            <article key={order.id} className={`${styles.panel} ${styles.orderCard}`}>
              <div className={styles.orderTop}>
                <div>
                  <div className={styles.dim} style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.5px' }}>เลขที่คำสั่งซื้อ</div>
                  <div className={styles.orderNo}>{order.orderNumber}</div>
                  <div className={styles.orderMeta}>{new Date(order.createdAt).toLocaleString('th-TH')}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className={`${styles.badge} ${toneClass(order.orderStatus)}`}>{STATUS_LABEL[order.orderStatus] ?? order.orderStatus}</span>
                </div>
              </div>

              <div className={styles.orderItems}>
                {order.orderItems.map((item) => (
                  <div key={item.id} className={styles.orderItem}>
                    <span className={styles.orderItemName}>{item.productTitle}</span>
                    <span className={styles.muted}>x{item.quantity}</span>
                  </div>
                ))}
              </div>

              <div className={styles.orderBottom}>
                <div>
                  <div className={styles.dim} style={{ fontSize: 11 }}>ยอดสุทธิ</div>
                  <div className={styles.orderTotal}>฿{order.netAmount.toLocaleString()}</div>
                </div>
                <div className={styles.row}>
                  <Link href={`/orders/${order.id}/tracking`} className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}>
                    ติดตามพัสดุ
                  </Link>
                  <Link href={`/receipt/${order.id}`} className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}>
                    ใบเสร็จ
                  </Link>
                  {isDigital(order) && order.orderStatus === 'COMPLETED' && (
                    <Link href={digitalHref(order)} className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`}>
                      เข้าชม/อ่านเลย
                    </Link>
                  )}
                </div>
              </div>
            </article>
          ))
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
