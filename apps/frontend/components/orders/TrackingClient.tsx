'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useShipmentTracking } from '../../hooks/useShipmentTracking';
import { TrackingStepper } from '../fulfillment/TrackingStepper';
import styles from './tracking.module.css';

function formatEventTime(value: string | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    LIFF_INIT: 'กำลังเริ่มต้น',
    IDLE: 'พร้อมใช้งาน',
    LOADING: 'กำลังโหลด',
    SUCCESS: 'โหลดสำเร็จ',
    ERROR: 'เกิดข้อผิดพลาด',
  };
  return map[status] ?? status;
}

export default function TrackingClient() {
  const params = useParams<{ id: string }>();
  const query = useSearchParams();
  const slug = query.get('tenant') ?? 'default';
  const orderId = params?.id ?? '';
  const { status, error, tracking, retry } = useShipmentTracking(slug, orderId);

  const loading = status === 'LIFF_INIT' || status === 'LOADING';
  const lastEvent = tracking?.history?.[0];
  const lastEventText = lastEvent
    ? formatEventTime(lastEvent.eventTimestamp)
    : 'รอข้อมูลจากระบบขนส่ง';

  return (
    <main className={styles.page} data-ui-state={status}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/">Hub</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <Link href="/orders">คำสั่งซื้อ</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span aria-current="page">ติดตามพัสดุ</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="3" width="15" height="13" rx="2" />
                  <path d="M16 8h4l3 5v3h-7V8z" />
                  <circle cx="5.5" cy="18.5" r="2.5" />
                  <circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
              </div>
              <div>
                <p className={styles.kicker}>Shipment Tracking</p>
                <h1 className={styles.title}>ติดตามการจัดส่ง</h1>
                <p className={styles.subtitle}>
                  ตรวจสอบสถานะพัสดุ เลขติดตาม และประวัติการเคลื่อนไหวล่าสุดของคำสั่งซื้อจากข้อมูลขนส่งจริง
                </p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href={orderId ? `/receipt/${orderId}` : '/orders'}>
              ดูใบเสร็จ
            </Link>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href="/orders">
              รายการคำสั่งซื้อ
            </Link>
          </div>
        </div>

        <section className={styles.statusStrip} aria-label="สรุปสถานะการติดตาม">
          <div className={styles.stripCard}>
            <div className={styles.stripLabel}>สถานะหน้า</div>
            <div className={styles.stripValue}>{statusLabel(status)}</div>
          </div>
          <div className={styles.stripCard}>
            <div className={styles.stripLabel}>สถานะพัสดุ</div>
            <div className={`${styles.stripValue} ${styles.stripValueEmerald}`}>
              {tracking?.status ?? (loading ? 'กำลังตรวจสอบ...' : 'ยังไม่มีข้อมูล')}
            </div>
          </div>
          <div className={styles.stripCard}>
            <div className={styles.stripLabel}>ผู้ให้บริการขนส่ง</div>
            <div className={`${styles.stripValue} ${styles.stripValueGold}`}>
              {tracking?.carrier ?? '—'}
            </div>
          </div>
          <div className={styles.stripCard}>
            <div className={styles.stripLabel}>อัปเดตล่าสุด</div>
            <div className={`${styles.stripValue} ${styles.stripMono}`}>{loading ? 'กำลังโหลด...' : lastEventText}</div>
          </div>
        </section>

        {loading && (
          <div className={styles.layout} aria-busy="true" aria-label="กำลังโหลดสถานะพัสดุ">
            <div className={styles.mainCol}>
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>สถานะพัสดุ</h2>
                    <p className={styles.panelSub}>กำลังดึงข้อมูลการจัดส่งจากระบบ</p>
                  </div>
                  <span className={styles.badge}>LOADING</span>
                </div>
                <div className={styles.panelPad}>
                  <div className={styles.skeletonStack}>
                    <div className={styles.skeleton} style={{ height: 14, width: 180 }} />
                    <div className={styles.skeleton} style={{ height: 44, width: '100%' }} />
                    <div className={styles.skeleton} style={{ height: 16, width: 240 }} />
                    <div className={styles.skeleton} style={{ height: 120, width: '100%' }} />
                  </div>
                </div>
              </section>
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>ประวัติการเคลื่อนไหว</h2>
                    <p className={styles.panelSub}>กำลังเตรียมไทม์ไลน์การขนส่ง</p>
                  </div>
                </div>
                <div className={styles.panelPad}>
                  <div className={styles.skeletonStack}>
                    <div className={styles.skeleton} style={{ height: 18, width: '70%' }} />
                    <div className={styles.skeleton} style={{ height: 18, width: '60%' }} />
                    <div className={styles.skeleton} style={{ height: 18, width: '75%' }} />
                  </div>
                </div>
              </section>
            </div>
            <div className={styles.sideCol}>
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2 className={styles.panelTitle}>การดำเนินการ</h2>
                </div>
                <div className={styles.panelPad}>
                  <div className={styles.skeletonStack}>
                    <div className={styles.skeleton} style={{ height: 44, width: '100%' }} />
                    <div className={styles.skeleton} style={{ height: 44, width: '100%' }} />
                    <div className={styles.skeleton} style={{ height: 44, width: '100%' }} />
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {status === 'IDLE' && (
          <section className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={`${styles.stateIcon} ${styles.stateIconIdle}`} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l2.5 2.5"/></svg>
              </div>
              <h2 className={styles.stateTitle}>พร้อมตรวจสอบสถานะพัสดุ</h2>
              <p className={styles.stateText}>
                ไม่พบรหัสคำสั่งซื้อสำหรับการติดตามในขณะนี้ กรุณากลับไปที่รายการคำสั่งซื้อแล้วเลือกคำสั่งซื้อที่ต้องการติดตาม
              </p>
              <div className={styles.stateActions}>
                <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/orders">ไปหน้าคำสั่งซื้อ</Link>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href="/support">ติดต่อ Support</Link>
              </div>
            </div>
          </section>
        )}

        {status === 'ERROR' && (
          <section className={styles.panel} role="alert">
            <div className={styles.stateBox}>
              <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">!</div>
              <h2 className={styles.stateTitle}>โหลดสถานะพัสดุไม่สำเร็จ</h2>
              <p className={styles.stateText}>{error ?? 'เกิดข้อผิดพลาดชั่วคราว กรุณาลองใหม่อีกครั้ง'}</p>
              <div className={styles.stateActions}>
                <button type="button" onClick={retry} className={`${styles.btn} ${styles.btnPrimary}`}>
                  ลองใหม่
                </button>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href="/orders">กลับหน้าคำสั่งซื้อ</Link>
              </div>
            </div>
          </section>
        )}

        {!loading && status === 'SUCCESS' && !tracking && (
          <section className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={`${styles.stateIcon} ${styles.stateIconIdle}`} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 8V21H3V8"/><path d="M23 3H1v5h22V3z"/><path d="M10 12h4"/></svg>
              </div>
              <h2 className={styles.stateTitle}>ยังไม่มีข้อมูลการจัดส่ง</h2>
              <p className={styles.stateText}>
                คำสั่งซื้อนี้อาจยังอยู่ระหว่างเตรียมสินค้า หรือเป็นสินค้าดิจิทัลที่ไม่ต้องจัดส่งทางกายภาพ
                เมื่อมีเลขพัสดุ ระบบจะแสดงสถานะและไทม์ไลน์ที่นี่
              </p>
              <div className={styles.stateActions}>
                <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/orders">กลับหน้าคำสั่งซื้อ</Link>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href="/support">ติดต่อ Support</Link>
              </div>
            </div>
          </section>
        )}

        {!loading && status === 'SUCCESS' && tracking && (
          <div className={styles.layout}>
            <div className={styles.mainCol}>
              <section className={styles.panel} aria-labelledby="tracking-status-title">
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle} id="tracking-status-title">สถานะพัสดุ</h2>
                    <p className={styles.panelSub}>ข้อมูลสถานะอ้างอิงจากระบบขนส่งที่เชื่อมต่อผ่านเซิร์ฟเวอร์</p>
                  </div>
                  <span className={`${styles.badge} ${styles.badgeEmerald}`}>{tracking.status}</span>
                </div>
                <div className={styles.panelPad}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaBlock}>
                      <div className={styles.metaLabel}>เลขคำสั่งซื้อ</div>
                      <div className={styles.metaValue}>{tracking.orderNumber}</div>
                    </div>
                    <div className={styles.metaBlock}>
                      <div className={styles.metaLabel}>เลขพัสดุ</div>
                      <div className={`${styles.metaValue} ${styles.metaMono}`}>{tracking.trackingNumber}</div>
                    </div>
                    <div className={styles.metaBlock}>
                      <div className={styles.metaLabel}>ผู้ให้บริการขนส่ง</div>
                      <div className={styles.metaValue}>{tracking.carrier}</div>
                    </div>
                    <div className={styles.metaBlock}>
                      <div className={styles.metaLabel}>อัปเดตล่าสุด</div>
                      <div className={styles.metaValue}>{lastEventText}</div>
                    </div>
                  </div>

                  <div className={styles.stepperWrap} aria-label="ขั้นตอนการจัดส่ง">
                    <TrackingStepper carrier={tracking.carrier} status={tracking.status} />
                  </div>
                </div>
              </section>

              <section className={styles.panel} aria-labelledby="tracking-history-title">
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle} id="tracking-history-title">ประวัติการเคลื่อนไหว</h2>
                    <p className={styles.panelSub}>ไทม์ไลน์เหตุการณ์จากผู้ให้บริการขนส่ง (ล่าสุดอยู่ด้านบน)</p>
                  </div>
                  <span className={styles.badge}>{tracking.history.length} รายการ</span>
                </div>
                <div className={styles.panelPad}>
                  {tracking.history.length === 0 ? (
                    <p className={styles.muted} style={{ margin: 0, fontSize: 13, lineHeight: 1.7 }}>
                      ยังไม่มีประวัติเคลื่อนไหวจากผู้ให้บริการขนส่งในขณะนี้
                    </p>
                  ) : (
                    <ol className={styles.timeline}>
                      {tracking.history.map((event, index) => (
                        <li key={`${event.statusCode}-${event.eventTimestamp}-${index}`} className={styles.timelineItem}>
                          <div className={`${styles.timelineDot} ${index === 0 ? styles.timelineDotActive : ''}`} aria-hidden="true" />
                          {index < tracking.history.length - 1 && <div className={styles.timelineLine} aria-hidden="true" />}
                          <div className={styles.timelineContent}>
                            <div className={styles.timelineTitle}>{event.statusText || event.statusCode}</div>
                            <div className={styles.timelineMeta}>
                              {event.location ? event.location : 'อัปเดตจากระบบขนส่ง'}
                              {' • '}
                              {formatEventTime(event.eventTimestamp)}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </section>
            </div>

            <aside className={styles.sideCol} aria-label="การดำเนินการเพิ่มเติม">
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2 className={styles.panelTitle}>การดำเนินการ</h2>
                </div>
                <div className={styles.panelPad}>
                  <div className={styles.actionList}>
                    <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnBlock}`} href={`/receipt/${orderId}`}>
                      ดูใบเสร็จ / Receipt
                    </Link>
                    <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnBlock}`} href={`/checkout/status?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(slug)}`}>
                      สถานะคำสั่งซื้อ (Checkout Status)
                    </Link>
                    <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnBlock}`} href={`/checkout/payment?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(slug)}`}>
                      สถานะการชำระเงิน
                    </Link>
                    <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnBlock}`} href={`/dispute?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(slug)}`}>
                      เปิดข้อพิพาท
                    </Link>
                    <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnBlock}`} href="/support">
                      ติดต่อ Support
                    </Link>
                  </div>
                </div>
              </section>

              <div className={styles.note}>
                <span className={styles.noteTitle}>หมายเหตุการติดตาม</span>
                หากสถานะพัสดุไม่อัปเดตเกินเวลาที่คาดหมาย หรือพบข้อมูลไม่ตรงกัน
                สามารถติดต่อทีมสนับสนุนพร้อมเลขคำสั่งซื้อและเลขพัสดุเพื่อให้ตรวจสอบจากระบบต้นทางได้ทันที
              </div>

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2 className={styles.panelTitle}>ข้อมูลอ้างอิง</h2>
                </div>
                <div className={styles.panelPad}>
                  <div className={styles.metaBlock} style={{ marginBottom: 12 }}>
                    <div className={styles.metaLabel}>Order ID</div>
                    <div className={`${styles.metaValue} ${styles.metaMono}`} style={{ fontSize: 12 }}>{orderId || '—'}</div>
                  </div>
                  <div className={styles.metaBlock}>
                    <div className={styles.metaLabel}>แหล่งข้อมูล</div>
                    <div className={styles.metaValue} style={{ fontSize: 13, fontWeight: 600 }}>ระบบขนส่งผ่านเซิร์ฟเวอร์ (Server/Tracking)</div>
                  </div>
                </div>
              </section>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
