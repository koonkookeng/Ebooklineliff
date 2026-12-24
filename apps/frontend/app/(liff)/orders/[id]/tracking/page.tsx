// SSOT Phase 077 Task 7 — Buyer LIFF tracking page (stepper)
// Canonical: apps/frontend/app/(liff)/orders/[id]/tracking/page.tsx
'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useShipmentTracking } from '../../../../../hooks/useShipmentTracking';
import { TrackingStepper } from '../../../../../components/fulfillment/TrackingStepper';
import styles from '../../../../../components/learning/learning.module.css';

function TrackingInner() {
  const params = useParams<{ id: string }>();
  const query = useSearchParams();
  const slug = query.get('tenant') ?? 'default';
  const { status, error, tracking, retry } = useShipmentTracking(slug, params.id);

  const loading = status === 'LIFF_INIT' || status === 'LOADING';

  return (
    <main className={styles.page} data-ui-state={status}>
      <div className={styles.shellNarrow}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/orders">คำสั่งซื้อ</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>ติดตามพัสดุ</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 5v3h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
              </div>
              <div>
                <h1 className={styles.title}>ติดตามการจัดส่ง</h1>
                <p className={styles.subtitle}>ตรวจสอบสถานะพัสดุและประวัติการขนส่งล่าสุดของคำสั่งซื้อ</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/receipt/${params.id}`}>ดูใบเสร็จ</Link>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/orders">รายการทั้งหมด</Link>
          </div>
        </div>

        {loading && (
          <div className={styles.panel}>
            <div className={styles.panelPad}>
              <div className={styles.skeleton} style={{ height: 18, width: 220, marginBottom: 12 }} />
              <div className={styles.skeleton} style={{ height: 42, width: '100%', marginBottom: 16 }} />
              <div className={styles.skeleton} style={{ height: 120, width: '100%' }} />
            </div>
          </div>
        )}

        {status === 'ERROR' && (
          <div className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={styles.stateIcon} style={{ color: '#fca5a5', borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)' }}>!</div>
              <h2 className={styles.stateTitle}>โหลดสถานะพัสดุไม่สำเร็จ</h2>
              <p className={styles.stateText}>{error ?? 'เกิดข้อผิดพลาดชั่วคราว'}</p>
              <button type="button" onClick={retry} className={`${styles.btn} ${styles.btnPrimary}`} style={{ marginTop: 16 }}>ลองใหม่</button>
            </div>
          </div>
        )}

        {!loading && status !== 'ERROR' && !tracking && (
          <div className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={styles.stateIcon}>📦</div>
              <h2 className={styles.stateTitle}>ยังไม่มีข้อมูลการจัดส่ง</h2>
              <p className={styles.stateText}>คำสั่งซื้อนี้อาจยังอยู่ระหว่างเตรียมสินค้า หรือเป็นสินค้าดิจิทัลที่ไม่ต้องจัดส่งทางกายภาพ</p>
              <div className={styles.linkRow} style={{ justifyContent: 'center' }}>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href="/orders">กลับคำสั่งซื้อ</Link>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href="/support">ติดต่อ Support</Link>
              </div>
            </div>
          </div>
        )}

        {!loading && status !== 'ERROR' && tracking && (
          <div className={styles.grid2}>
            <div className={styles.stack}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>สถานะพัสดุ</h2>
                    <p className={styles.panelSub}>อัปเดตจากผู้ให้บริการขนส่ง (ข้อมูลอ้างอิงจากเซิร์ฟเวอร์)</p>
                  </div>
                  <span className={`${styles.badge} ${styles.badgeEmerald}`}>{tracking.status}</span>
                </div>
                <div className={styles.panelPad}>
                  <div style={{ marginBottom: 14 }}>
                    <div className={styles.dim} style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.5px' }}>เลขคำสั่งซื้อ</div>
                    <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>{tracking.orderNumber}</div>
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <div className={styles.dim} style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.5px' }}>เลขพัสดุ</div>
                    <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#6ee7b7' }}>{tracking.trackingNumber}</div>
                  </div>
                  <div style={{ background: 'rgba(248,250,252,.96)', color: '#0f172a', borderRadius: 12, padding: 14 }}>
                    <TrackingStepper carrier={tracking.carrier} status={tracking.status} />
                  </div>
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>ประวัติการเคลื่อนไหว</h2>
                    <p className={styles.panelSub}>ไทม์ไลน์จากเหตุการณ์ขนส่งล่าสุด</p>
                  </div>
                </div>
                <div className={styles.panelPad}>
                  {tracking.history.length === 0 ? (
                    <p className={styles.muted} style={{ fontSize: 13, margin: 0 }}>ยังไม่มีประวัติเคลื่อนไหว</p>
                  ) : (
                    <div className={styles.timeline}>
                      {tracking.history.map((h, ix) => (
                        <div key={ix} className={styles.timelineItem}>
                          <div className={`${styles.timelineDot} ${ix === 0 ? styles.timelineDotActive : ''}`} />
                          {ix < tracking.history.length - 1 && <div className={styles.timelineLine} />}
                          <div className={styles.timelineContent}>
                            <div className={styles.timelineTitle}>{h.statusText}</div>
                            <div className={styles.timelineMeta}>{h.location ? h.location : 'อัปเดตจากระบบขนส่ง'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.stack}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2 className={styles.panelTitle}>การดำเนินการ</h2>
                </div>
                <div className={styles.panelPad}>
                  <div className={styles.stack} style={{ gap: 10 }}>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href={`/receipt/${params.id}`}>ดูใบเสร็จ / Receipt</Link>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href="/checkout/payment">สถานะการชำระเงิน</Link>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href="/support">ติดต่อ Support</Link>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href="/dispute">เปิดข้อพิพาท</Link>
                  </div>
                </div>
              </div>
              <div className={`${styles.note} ${styles.noteGold}`}>
                หากสถานะพัสดุไม่อัปเดตเกินเวลาที่คาดหมาย สามารถติดต่อทีมสนับสนุนพร้อมเลขคำสั่งซื้อและเลขพัสดุได้ทันที
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function LiffTrackingPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <TrackingInner />
    </Suspense>
  );
}
