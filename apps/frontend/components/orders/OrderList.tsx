// SSOT Phase 077 §1 + Phase 166 §2.3 (A7) — Order history (tabbed, responsive, <30MB)
// Canonical: apps/frontend/components/orders/OrderList.tsx
// - Tabs follow the WAI-ARIA tab pattern; empty state and status chips use the
//   shared design primitives; digital quick access is a real link (was a dead
//   button).
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { Order } from '../../lib/checkout';
import { OrderStatusEnumFromOrder as OrderStatusEnum } from '@repo/shared';
import { Badge, EmptyState, type BadgeTone } from '../ui';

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

export function OrderList({ orders }: { orders: Order[] }) {
  const [activeTab, setActiveTab] = useState<TabType>('ALL');

  const filtered = orders.filter((o) => {
    if (activeTab === 'ALL') return true;
    return STATUS_MAP[activeTab].includes(o.orderStatus);
  });

  return (
    <div className="w-full flex flex-col gap-4">
      <div role="tablist" aria-label="สถานะคำสั่งซื้อ" className="flex border-b border-border sticky top-0 bg-background z-10">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={`orders-tab-${t.value}`}
            aria-controls="orders-panel"
            aria-selected={activeTab === t.value}
            onClick={() => setActiveTab(t.value)}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${
              activeTab === t.value ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        id="orders-panel"
        role="tabpanel"
        aria-labelledby={`orders-tab-${activeTab}`}
        className="flex flex-col gap-3 px-4 lg:px-0"
      >
        {filtered.length === 0 ? (
          <EmptyState
            title="ไม่มีรายการคำสั่งซื้อ"
            description="เมื่อคุณสั่งซื้อสินค้า รายการจะแสดงที่นี่"
          />
        ) : (
          filtered.map((order) => (
            <article
              key={order.id}
              className="p-4 bg-card border border-border rounded-xl shadow-sm hover:border-primary/30 transition-all flex flex-col gap-3"
            >
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-xs text-muted-foreground">เลขที่คำสั่งซื้อ</div>
                  <div className="font-mono text-sm font-bold">{order.orderNumber}</div>
                </div>
                <div className="text-right">
                  <Badge tone={statusTone(order.orderStatus)}>{order.orderStatus}</Badge>
                  <div className="text-xs text-muted-foreground mt-1">
                    {new Date(order.createdAt).toLocaleDateString('th-TH')}
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-y border-border/50 py-3">
                {order.orderItems.map((item) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span className="truncate flex-1 pr-4">{item.productTitle}</span>
                    <span className="text-muted-foreground">x{item.quantity}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center pt-1">
                <div className="text-sm font-bold text-primary">฿{order.netAmount.toLocaleString()}</div>
                <div className="flex gap-2">
                  <Link
                    href={`/orders/${order.id}/tracking`}
                    className="text-xs px-3 py-2 rounded-lg border border-border hover:bg-muted"
                  >
                    ติดตามพัสดุ
                  </Link>
                  {isDigital(order) && order.orderStatus === 'COMPLETED' && (
                    <Link
                      href={digitalHref(order)}
                      className="text-xs px-3 py-2 rounded-lg bg-primary text-white font-bold"
                    >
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

function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'warning';
    case 'PAYMENT_VERIFYING':
    case 'PROCESSING':
    case 'SHIPPED':
      return 'brand';
    case 'DELIVERED':
    case 'COMPLETED':
      return 'success';
    case 'CANCELLED':
    case 'REFUNDED':
    case 'EXPIRED':
      return 'danger';
    default:
      return 'neutral';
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
