'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchReceiptDetail, requestReceipt, type ReceiptDetail } from '../../../../lib/receipt';
import styles from './receipt.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

export interface ReceiptClientProps {
  orderId: string;
  accent?: string;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'กำลังจัดเตรียมใบเสร็จ...',
  COMPOSING: 'กำลังประกอบใบเสร็จ...',
  SENT: 'ส่งใบเสร็จแล้ว',
  DELIVERED: 'ส่งใบเสร็จทาง LINE แล้ว',
  FAILED_RETRYING: 'ส่งไม่สำเร็จ กำลังลองใหม่...',
  FAILED_PERMANENT: 'ส่งทาง LINE ไม่สำเร็จ (ดาวน์โหลด PDF ด้านล่างได้)',
};

function formatThb(amount: number): string {
  return `฿${amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function shortRef(value: string): string {
  if (!value) return '—';
  if (value.length <= 14) return value;
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function ReceiptGlyph() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M14 3v4a1 1 0 0 0 1 1h4" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8.5 12h7M8.5 15.5h4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CheckGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="m8.5 12 2.5 2.5 4.5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AlertGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3 20.5 19H3.5L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 9v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="15.5" r="0.8" fill="currentColor" />
    </svg>
  );
}

function DownloadGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v11m0 0 4-4m-4 4-4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17v1a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function RefreshGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 7v5h-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 12a8 8 0 1 1-2.34-5.66L20 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LibraryGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5v-14Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M5 18.5A1.5 1.5 0 0 1 6.5 17H19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function OrdersGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 7h13M7 12h13M7 17h13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="4" cy="7" r="1" fill="currentColor" />
      <circle cx="4" cy="12" r="1" fill="currentColor" />
      <circle cx="4" cy="17" r="1" fill="currentColor" />
    </svg>
  );
}

export function ReceiptClient({ orderId, accent }: ReceiptClientProps) {
  const [detail, setDetail] = useState<ReceiptDetail | null>(null);
  const [uiState, setUiState] = useState<UiState>('LIFF_INIT');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orderId) {
      setError('ไม่พบรหัสคำสั่งซื้อ');
      setUiState('ERROR');
      return;
    }
    setError(null);
    setUiState('LOADING');
    try {
      const data = await fetchReceiptDetail(orderId);
      setDetail(data);
      setUiState(data.status === 'DELIVERED' ? 'SUCCESS' : 'IDLE');
    } catch (e) {
      setError((e as Error).message);
      setUiState('ERROR');
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  const resend = useCallback(async () => {
    if (!orderId) return;
    setUiState('LOADING');
    setError(null);
    try {
      await requestReceipt(orderId, true);
      const data = await fetchReceiptDetail(orderId);
      setDetail(data);
      setUiState(data.status === 'DELIVERED' ? 'SUCCESS' : 'IDLE');
    } catch (e) {
      setError((e as Error).message);
      setUiState('ERROR');
    }
  }, [orderId]);

  const accentStyle = accent
    ? ({ ['--primary-color' as string]: accent } as React.CSSProperties)
    : undefined;

  const statusText = detail ? (STATUS_LABEL[detail.status] ?? detail.status) : '';
  const isDelivered = detail?.status === 'DELIVERED';

  return (
    <div className={styles.page} style={accentStyle} data-state={uiState.toLowerCase()}>
      <a className={styles.skipLink} href="#receipt-main">
        ข้ามไปยังเนื้อหา
      </a>

      <div className={styles.shell}>
        <header className={styles.masthead}>
          <div className={styles.brandMark} aria-hidden="true">
            <ReceiptGlyph />
          </div>
          <div className={styles.mastheadCopy}>
            <p className={styles.eyebrow}>SOVEREIGN APEX · E-RECEIPT</p>
            <h1 className={styles.title} id="receipt-title">
              ใบเสร็จรับเงินอิเล็กทรอนิกส์
            </h1>
            <p className={styles.subtitle}>
              หลักฐานการชำระเงินและการเข้าถึงคอนเทนต์ของคำสั่งซื้อในระบบ
            </p>
          </div>
        </header>

        <main id="receipt-main" className={styles.main} aria-labelledby="receipt-title">
          {(uiState === 'LIFF_INIT' || (uiState === 'LOADING' && !detail)) && (
            <section className={styles.card} aria-busy="true" aria-label="กำลังโหลดใบเสร็จ">
              <div className={styles.skeletonHero} />
              <div className={styles.skeletonLine} />
              <div className={styles.skeletonLineShort} />
              <div className={styles.skeletonBlock} />
              <p className={styles.loadingNote} role="status">
                กำลังดึงข้อมูลใบเสร็จจากระบบ...
              </p>
            </section>
          )}

          {uiState === 'ERROR' && !detail && (
            <section className={styles.card} aria-label="ไม่สามารถโหลดใบเสร็จ">
              <div className={styles.errorBanner} role="alert">
                <span className={styles.errorIcon}>
                  <AlertGlyph />
                </span>
                <div>
                  <p className={styles.errorTitle}>ไม่สามารถโหลดใบเสร็จได้</p>
                  <p className={styles.errorText}>{error ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'}</p>
                </div>
              </div>
              <p className={styles.refLine}>
                <span className={styles.refLabel}>รหัสคำสั่งซื้อ</span>
                <span className={styles.refValue}>{orderId || '—'}</span>
              </p>
              <div className={styles.actions}>
                <button type="button" className={styles.primaryButton} onClick={() => void load()}>
                  <RefreshGlyph />
                  <span>ลองอีกครั้ง</span>
                </button>
                <Link className={styles.secondaryButton} href="/orders">
                  <OrdersGlyph />
                  <span>กลับไปหน้าคำสั่งซื้อ</span>
                </Link>
              </div>
            </section>
          )}

          {detail && !(uiState === 'LOADING' && !detail) && (
            <section className={styles.card} aria-label="รายละเอียดใบเสร็จ">
              <div className={styles.hero}>
                <div className={styles.heroTop}>
                  <div className={styles.heroLabelGroup}>
                    <span className={styles.docBadge}>E-RECEIPT</span>
                    <span className={styles.orderBadge} title={detail.orderNumber}>
                      #{detail.orderNumber}
                    </span>
                  </div>
                  <span
                    className={isDelivered ? styles.statusPillSuccess : styles.statusPill}
                    data-status={detail.status}
                  >
                    <span className={styles.statusDot} aria-hidden="true" />
                    <span>{isDelivered ? 'ยืนยันแล้ว' : 'อยู่ระหว่างดำเนินการ'}</span>
                  </span>
                </div>

                <p className={styles.amountLabel}>ยอดชำระสุทธิ</p>
                <p className={styles.amountValue}>{formatThb(detail.netAmount)}</p>

                <p className={styles.statusLine} role="status">
                  {isDelivered ? <CheckGlyph /> : <span className={styles.statusDotInline} aria-hidden="true" />}
                  <span>{statusText}</span>
                </p>
              </div>

              <div className={styles.metaGrid} aria-label="ข้อมูลอ้างอิง">
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>หมายเลขคำสั่งซื้อ</span>
                  <span className={styles.metaValue}>{detail.orderNumber || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>รหัสอ้างอิง</span>
                  <span className={styles.metaValue} title={detail.orderId}>
                    {shortRef(detail.orderId)}
                  </span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>สถานะการส่ง</span>
                  <span className={styles.metaValue}>{detail.status}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>ส่งเมื่อ</span>
                  <span className={styles.metaValue}>{formatDateTime(detail.sentAt)}</span>
                </div>
              </div>

              <div className={styles.itemsBlock}>
                <div className={styles.sectionHead}>
                  <h2 className={styles.sectionTitle}>รายการสินค้า</h2>
                  <span className={styles.sectionCount}>{detail.items.length} รายการ</span>
                </div>
                {detail.items.length > 0 ? (
                  <ul className={styles.itemList}>
                    {detail.items.map((item, index) => (
                      <li key={`${item.title}-${index}`} className={styles.itemRow}>
                        <div className={styles.itemMain}>
                          <span className={styles.itemTitle}>{item.title}</span>
                          <span className={styles.itemQty}>x{item.quantity}</span>
                        </div>
                        <span className={styles.itemPrice}>{formatThb(item.totalPrice)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.emptyItems}>ไม่พบรายการสินค้าในใบเสร็จนี้</p>
                )}
                <div className={styles.totalRow}>
                  <span className={styles.totalLabel}>ยอดชำระสุทธิ (Net Amount)</span>
                  <span className={styles.totalValue}>{formatThb(detail.netAmount)}</span>
                </div>
              </div>

              {error && (
                <div className={styles.inlineAlert} role="alert">
                  <AlertGlyph />
                  <span>{error}</span>
                </div>
              )}

              {uiState === 'LOADING' && (
                <p className={styles.inlineLoading} role="status" aria-live="polite">
                  กำลังอัปเดตสถานะใบเสร็จ...
                </p>
              )}

              <div className={styles.actions}>
                {detail.downloadUrl ? (
                  <a className={styles.primaryButton} href={detail.downloadUrl}>
                    <DownloadGlyph />
                    <span>ดาวน์โหลดใบเสร็จ (PDF)</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => void resend()}
                    disabled={uiState === 'LOADING'}
                  >
                    <RefreshGlyph />
                    <span>{uiState === 'LOADING' ? 'กำลังจัดเตรียม...' : 'ขอใบเสร็จอีกครั้ง'}</span>
                  </button>
                )}

                <a className={styles.secondaryButton} href={detail.liffLibraryUrl || '/library'}>
                  <LibraryGlyph />
                  <span>เข้าสู่คลังหนังสือ / คอร์สเรียน</span>
                </a>

                <Link className={styles.ghostButton} href="/orders">
                  <OrdersGlyph />
                  <span>ดูคำสั่งซื้อทั้งหมด</span>
                </Link>
                <Link className={styles.ghostButton} href="/support">
                  <span aria-hidden="true">?</span>
                  <span>ศูนย์ช่วยเหลือ</span>
                </Link>
              </div>

              <p className={styles.footerNote}>
                ใบเสร็จนี้ออกโดยระบบอัตโนมัติจากข้อมูลการชำระเงินที่ยืนยันแล้ว
                {detail.retryCount > 0 ? ` · พยายามส่งแล้ว ${detail.retryCount} ครั้ง` : ''}
              </p>
            </section>
          )}
        </main>

        <footer className={styles.footer}>
          <p className={styles.footerBrand}>DIGITAL RECEIPT · SECURE RECORD</p>
          <p className={styles.footerMeta}>
            อ้างอิงคำสั่งซื้อ <span className={styles.footerCode}>{detail?.orderNumber ?? shortRef(orderId)}</span>
          </p>
        </footer>
      </div>
    </div>
  );
}
