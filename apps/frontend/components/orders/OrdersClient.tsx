'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fetchUserOrders, type Order } from '../../lib/checkout';
import { OrderList } from './OrderList';
import styles from './orders.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const FILTER_VALUES = ['ALL', 'PENDING', 'SHIPPING', 'COMPLETED', 'CANCELLED'] as const;

function countByFilter(orders: Order[], filter: (typeof FILTER_VALUES)[number]): number {
  if (filter === 'ALL') return orders.length;
  const map: Record<string, string[]> = {
    PENDING: ['PENDING_PAYMENT', 'PAYMENT_VERIFYING'],
    SHIPPING: ['PROCESSING', 'SHIPPED'],
    COMPLETED: ['DELIVERED', 'COMPLETED'],
    CANCELLED: ['CANCELLED', 'REFUNDED', 'EXPIRED'],
  };
  const allowed = map[filter] ?? [];
  return orders.filter((o) => allowed.includes(o.orderStatus)).length;
}

export default function OrdersClient() {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? undefined;
  const [orders, setOrders] = useState<Order[]>([]);
  const [uiState, setUiState] = useState<UiState>('LIFF_INIT');
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setUiState('LOADING');
    setError(null);

    fetchUserOrders(tenantId)
      .then((data) => {
        if (!active) return;
        setOrders(data);
        setUiState(data.length === 0 ? 'IDLE' : 'SUCCESS');
      })
      .catch((e: unknown) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'โหลดรายการคำสั่งซื้อไม่สำเร็จ');
        setUiState('ERROR');
      });

    return () => {
      active = false;
    };
  }, [tenantId, reloadKey]);

  const pendingCount = countByFilter(orders, 'PENDING');
  const shippingCount = countByFilter(orders, 'SHIPPING');
  const completedCount = countByFilter(orders, 'COMPLETED');

  return (
    <main className={styles.page} data-ui-state={uiState}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/">Hub</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span aria-current="page">คำสั่งซื้อ</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 11, color: '#93a7bf', letterSpacing: '0.5px', textTransform: 'uppercase' }}>Order History</p>
                <h1 className={styles.title}>คำสั่งซื้อของฉัน</h1>
                <p className={styles.subtitle}>ติดตามสถานะการชำระเงิน การจัดส่ง และเข้าถึงสินค้าดิจิทัลที่ปลดล็อกแล้วจากคำสั่งซื้อของคุณ</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href="/cart">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              ตะกร้า
            </Link>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href="/support">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
              ช่วยเหลือ
            </Link>
          </div>
        </div>

        <div className={styles.stats} aria-label="สรุปคำสั่งซื้อ">
          <div className={styles.stat}>
            <div className={styles.statLabel}>คำสั่งซื้อทั้งหมด</div>
            <div className={styles.statValue}>{uiState === 'LOADING' || uiState === 'LIFF_INIT' ? '—' : orders.length}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>รอชำระ / ตรวจสอบ</div>
            <div className={`${styles.statValue} ${styles.statValueWarn}`}>{uiState === 'LOADING' || uiState === 'LIFF_INIT' ? '—' : pendingCount}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>กำลังจัดส่ง</div>
            <div className={`${styles.statValue} ${styles.statValueEmerald}`}>{uiState === 'LOADING' || uiState === 'LIFF_INIT' ? '—' : shippingCount}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>สำเร็จแล้ว</div>
            <div className={`${styles.statValue} ${styles.statValueGold}`}>{uiState === 'LOADING' || uiState === 'LIFF_INIT' ? '—' : completedCount}</div>
          </div>
        </div>

        <div className={styles.layout}>
          <div className={styles.mainCol}>
            <section className={styles.panel} aria-labelledby="orders-panel-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle} id="orders-panel-title">รายการคำสั่งซื้อ</h2>
                  <p className={styles.panelSub}>ดูรายละเอียดสถานะ แยกตามขั้นตอน และเข้าถึงใบเสร็จหรือสินค้าดิจิทัลได้จากที่นี่</p>
                </div>
                <span className={styles.badge} aria-live="polite">
                  {uiState === 'LOADING' || uiState === 'LIFF_INIT' ? 'กำลังโหลด...' : `${orders.length} รายการ`}
                </span>
              </div>

              {(uiState === 'LIFF_INIT' || uiState === 'LOADING') && (
                <div className={styles.listWrap} aria-busy="true" aria-label="กำลังโหลดคำสั่งซื้อ">
                  <div className={styles.stack}>
                    {[0, 1, 2].map((i) => (
                      <div key={i} className={styles.skeletonCard}>
                        <div className={styles.skeleton} style={{ height: 12, width: 120, marginBottom: 10 }} />
                        <div className={styles.skeleton} style={{ height: 16, width: 220, marginBottom: 10 }} />
                        <div className={styles.skeleton} style={{ height: 10, width: '55%', marginBottom: 18 }} />
                        <div className={styles.skeleton} style={{ height: 48, width: '100%', marginBottom: 14 }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <div className={styles.skeleton} style={{ height: 20, width: 100 }} />
                          <div className={styles.skeleton} style={{ height: 44, width: 160 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {uiState === 'ERROR' && (
                <div className={styles.stateBox} role="alert">
                  <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
                  </div>
                  <h2 className={styles.stateTitle}>โหลดคำสั่งซื้อไม่สำเร็จ</h2>
                  <p className={styles.stateText}>{error ?? 'เกิดข้อผิดพลาดชั่วคราว กรุณาลองใหม่อีกครั้ง'}</p>
                  <div className={styles.stateActions}>
                    <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setReloadKey((k) => k + 1)}>
                      ลองใหม่
                    </button>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href="/support">ติดต่อ Support</Link>
                  </div>
                </div>
              )}

              {uiState === 'IDLE' && (
                <div className={styles.listWrap}>
                  <div className={styles.stateBox}>
                    <div className={`${styles.stateIcon} ${styles.stateIconSuccess}`} aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                    </div>
                    <h2 className={styles.stateTitle}>ยังไม่มีคำสั่งซื้อ</h2>
                    <p className={styles.stateText}>เมื่อคุณสั่งซื้อสินค้า รายการจะแสดงที่นี่ พร้อมสถานะการชำระ การจัดส่ง และทางลัดไปยังสินค้าในคลังของคุณ</p>
                    <div className={styles.stateActions}>
                      <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/storefront">ไปหน้าร้าน</Link>
                      <Link className={`${styles.btn} ${styles.btnGhost}`} href="/cart">ดูตะกร้า</Link>
                    </div>
                  </div>
                </div>
              )}

              {uiState === 'SUCCESS' && <OrderList orders={orders} />}
            </section>
          </div>

          <aside className={styles.sideCol} aria-label="ข้อมูลเพิ่มเติม">
            <div className={`${styles.panel} ${styles.sideCard}`}>
              <h2 className={styles.sideTitle}>ภาพรวมสถานะ</h2>
              <p className={styles.sideText}>สรุปจำนวนคำสั่งซื้อจากข้อมูลที่โหลดได้ในขณะนี้</p>
              <div style={{ marginTop: 14 }}>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>ทั้งหมด</span>
                  <span className={styles.summaryValue}>{orders.length}</span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>รอชำระ / ตรวจสอบ</span>
                  <span className={styles.summaryValue}>{pendingCount}</span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>กำลังจัดส่ง</span>
                  <span className={styles.summaryValue}>{shippingCount}</span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>สำเร็จแล้ว</span>
                  <span className={styles.summaryValue}>{completedCount}</span>
                </div>
              </div>
            </div>

            <div className={`${styles.panel} ${styles.sideCard}`}>
              <h2 className={styles.sideTitle}>ต้องการความช่วยเหลือ?</h2>
              <p className={styles.sideText}>ตรวจสอบการชำระเงิน เปิดข้อพิพาท หรือพูดคุยกับทีมสนับสนุนได้จากลิงก์ด้านล่าง</p>
              <div className={styles.linkList}>
                <Link className={styles.navLink} href="/checkout/payment">
                  <span>สถานะการชำระเงิน</span>
                  <svg className={styles.navLinkArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </Link>
                <Link className={styles.navLink} href="/dispute">
                  <span>เปิดข้อพิพาท</span>
                  <svg className={styles.navLinkArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </Link>
                <Link className={styles.navLink} href="/support">
                  <span>ติดต่อ Support</span>
                  <svg className={styles.navLinkArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </Link>
                <Link className={styles.navLink} href="/library">
                  <span>กลับไปคลังของฉัน</span>
                  <svg className={styles.navLinkArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </Link>
              </div>
            </div>

            <div className={styles.note}>
              <span className={styles.noteTitle}>หมายเหตุ</span>
              สถานะคำสั่งซื้อและการปลดล็อกสินค้าอ้างอิงจากข้อมูลบนเซิร์ฟเวอร์ หากยอดหรือสถานะไม่ตรงกับที่คาดไว้ กรุณาตรวจสอบหน้าชำระเงินหรือติดต่อทีมสนับสนุน
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
