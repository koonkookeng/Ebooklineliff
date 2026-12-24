// SSOT Phase 077 §2.2 — LIFF Order History (Mobile-First)
// Canonical: apps/frontend/app/(liff)/orders/page.tsx
'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fetchUserOrders, type Order } from '../../../lib/checkout';
import { OrderList } from '../../../components/orders/OrderList';
import styles from '../../../components/learning/learning.module.css';

function LiffOrdersInner() {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? undefined;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchUserOrders(tenantId)
      .then(setOrders)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [tenantId]);

  return (
    <main className={styles.page} data-ui-state={loading ? 'LOADING' : error ? 'ERROR' : 'SUCCESS'}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/">Hub</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>คำสั่งซื้อ</span>
            </div>
            <div className={styles.titleRow}>
              <div className={`${styles.crest} ${styles.crestGold}`} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
              </div>
              <div>
                <h1 className={styles.title}>คำสั่งซื้อของฉัน</h1>
                <p className={styles.subtitle}>ติดตามสถานะการชำระ การจัดส่ง และเข้าถึงสินค้าดิจิทัลที่ปลดล็อกแล้ว</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/cart">ตะกร้า</Link>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/support">ช่วยเหลือ</Link>
          </div>
        </div>

        {loading && (
          <div className={styles.stack}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={styles.panel} style={{ padding: 18 }}>
                <div className={styles.skeleton} style={{ height: 14, width: 180, marginBottom: 10 }} />
                <div className={styles.skeleton} style={{ height: 10, width: '60%', marginBottom: 16 }} />
                <div className={styles.skeleton} style={{ height: 44, width: '100%' }} />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={styles.stateIcon} style={{ color: '#fca5a5', borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)' }}>!</div>
              <h2 className={styles.stateTitle}>โหลดคำสั่งซื้อไม่สำเร็จ</h2>
              <p className={styles.stateText}>{error}</p>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} style={{ marginTop: 16 }} onClick={() => window.location.reload()}>
                ลองใหม่
              </button>
            </div>
          </div>
        )}

        {!loading && !error && <OrderList orders={orders} />}

        <div className={styles.panel} style={{ marginTop: 20 }}>
          <div className={styles.panelPad}>
            <div className={styles.row} style={{ justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>ต้องการความช่วยเหลือเกี่ยวกับคำสั่งซื้อ?</div>
                <div className={styles.muted} style={{ fontSize: 12, marginTop: 4 }}>ตรวจสอบสถานะชำระเงิน เปิดข้อพิพาท หรือพูดคุยกับทีมสนับสนุน</div>
              </div>
              <div className={styles.linkRow} style={{ marginTop: 0 }}>
                <Link className={styles.navLink} href="/checkout/payment">สถานะชำระเงิน</Link>
                <Link className={styles.navLink} href="/dispute">ข้อพิพาท</Link>
                <Link className={styles.navLink} href="/support">ติดต่อ Support</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffOrdersPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <LiffOrdersInner />
    </Suspense>
  );
}
