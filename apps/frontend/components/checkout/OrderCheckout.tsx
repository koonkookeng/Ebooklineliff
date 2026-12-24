'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import QRCode from 'react-qr-code';
import { useSlipVerification } from '../../hooks/useSlipVerification';
import {
  fetchOrderDetail,
  generateDynamicQR,
  type Order,
  type PromptPayQRPayload,
} from '../../lib/checkout';
import {
  emitSlipPickerAnalytics,
  readCachedOrderStatus,
  tryLiffChooseImage,
  writeCachedOrderStatus,
  type SlipPickerSource,
} from '../../lib/slip-picker';
import { SLIP_PICKER_MAX_SOURCE_BYTES } from '@repo/shared';
import styles from './order-checkout.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function formatTime(sec: number): string {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function remainingSec(expiresAt: string): number {
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

function statusTone(status: string | undefined): 'pending' | 'ok' | 'muted' {
  const s = (status ?? '').toUpperCase();
  if (['PAID', 'SUCCESS', 'VERIFIED', 'COMPLETED', 'CONFIRMED'].includes(s)) return 'ok';
  if (['PENDING', 'AWAITING_PAYMENT', 'PROCESSING', 'UNPAID'].includes(s)) return 'pending';
  return 'muted';
}

function statusLabel(status: string | undefined): string {
  const s = (status ?? '').toUpperCase();
  const map: Record<string, string> = {
    PENDING: 'รอดำเนินการ',
    AWAITING_PAYMENT: 'รอชำระเงิน',
    UNPAID: 'ยังไม่ชำระ',
    PROCESSING: 'กำลังตรวจสอบ',
    PAID: 'ชำระแล้ว',
    SUCCESS: 'สำเร็จ',
    VERIFIED: 'ตรวจสอบแล้ว',
    COMPLETED: 'เสร็จสมบูรณ์',
    CONFIRMED: 'ยืนยันแล้ว',
    FAILED: 'ไม่สำเร็จ',
    EXPIRED: 'หมดอายุ',
    CANCELLED: 'ยกเลิก',
  };
  return map[s] ?? (status || 'ไม่ทราบสถานะ');
}

function ShieldIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3 20 6v5c0 5.25-3.4 8.9-8 10-4.6-1.1-8-4.75-8-10V6l8-3Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="m9 12 2 2 4-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QrIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm11 1h1m4 0h-1m-4 4h1m4 0h-1m0-4v1m0 4v-1m-4-1v1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}

function SlipIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.6"/>
      <path d="M14 3v5h5M9 13h6M9 17h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6"/>
      <path d="M12 10.5v5M12 7.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 8v4m0 4h.01M10.3 4.5l-7.4 12.8A2 2 0 0 0 4.6 20h14.8a2 2 0 0 0 1.7-2.7l-7.4-12.8a2 2 0 0 0-3.4 0Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 12 4 4 8-9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

export function OrderCheckout() {
  const params = useParams<{ orderId: string }>();
  const query = useSearchParams();
  const router = useRouter();
  const orderId = params.orderId;
  const tenantId = query.get('tenant') ?? 'default';
  const brandColor = query.get('color') ?? undefined;
  const logoUrl = query.get('logo') ?? undefined;

  const [uiState, setUiState] = useState<UiState>('LIFF_INIT');
  const [order, setOrder] = useState<Order | null>(null);
  const [qr, setQr] = useState<PromptPayQRPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // slip picker local state
  const { verifySlip, reset, stage, uiState: slipUi, error: slipError, result } = useSlipVerification();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const albumRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (redirectTimer.current !== null) clearTimeout(redirectTimer.current);
    if (successTimer.current !== null) clearTimeout(successTimer.current);
  }, []);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!qr?.expiresAt) return;
    setTimeLeft(remainingSec(qr.expiresAt));
    const t = setInterval(() => setTimeLeft(remainingSec(qr.expiresAt)), 1000);
    return () => clearInterval(t);
  }, [qr?.expiresAt]);

  const load = useCallback(async (mode: 'init' | 'reload' = 'init') => {
    if (!orderId) {
      setError('ไม่พบรหัสคำสั่งซื้อ');
      setUiState('ERROR');
      return;
    }
    setUiState(mode === 'init' ? 'LIFF_INIT' : 'LOADING');
    setError(null);
    try {
      const detail = await fetchOrderDetail(orderId);
      setOrder(detail);
      void writeCachedOrderStatus({
        orderId: detail.id,
        orderStatus: String(detail.orderStatus),
        paymentStatus: String(detail.paymentStatus),
        netAmount: Number(detail.netAmount),
      });
      const payload = await generateDynamicQR({ orderId });
      setQr(payload);
      setUiState('IDLE');
    } catch (e) {
      const cached = await readCachedOrderStatus(orderId);
      if (cached) {
        setOrder({
          id: cached.orderId,
          orderStatus: cached.orderStatus,
          paymentStatus: cached.paymentStatus,
          netAmount: cached.netAmount,
        } as Order);
        setError('ออฟไลน์: แสดงข้อมูลล่าสุดที่บันทึกไว้');
        setUiState('IDLE');
      } else {
        setError((e as Error).message || 'โหลดคำสั่งซื้อไม่สำเร็จ');
        setUiState('ERROR');
      }
    }
  }, [orderId]);

  useEffect(() => {
    void load('init');
  }, [load]);

  const onSuccess = useCallback(() => {
    setUiState('SUCCESS');
    if (redirectTimer.current !== null) clearTimeout(redirectTimer.current);
    redirectTimer.current = setTimeout(() => router.push('/library'), 1500);
  }, [router]);

  const runSlip = async (file: File, source: SlipPickerSource): Promise<void> => {
    if (slipUi === 'LOADING') return;
    setPickerError(null);
    if (file.size > SLIP_PICKER_MAX_SOURCE_BYTES) {
      setPickerError(
        `ไฟล์สลิปใหญ่เกินไป (สูงสุด ${Math.round(SLIP_PICKER_MAX_SOURCE_BYTES / 1024 / 1024)}MB) กรุณาเลือกภาพใหม่`,
      );
      await emitSlipPickerAnalytics({ event: 'checkout_slip_selected', orderId, tenantId, source, fileSizeKbBefore: Math.round(file.size / 1024) });
      return;
    }
    reset();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const beforeKb = Math.round((file.size / 1024) * 100) / 100;
    await emitSlipPickerAnalytics({ event: 'checkout_slip_selected', orderId, tenantId, source, fileSizeKbBefore: beforeKb });
    const localPreview = URL.createObjectURL(file);
    setPreviewUrl(localPreview);
    const t0 = performance.now();
    const res = await verifySlip(orderId, file, tenantId);
    if (res?.success) {
      await emitSlipPickerAnalytics({
        event: 'checkout_slip_compressed', orderId, tenantId, source,
        fileSizeKbBefore: beforeKb, fileSizeKbAfter: res.compressedKb,
      });
      await emitSlipPickerAnalytics({
        event: 'checkout_slip_uploaded', orderId, tenantId, source,
        fileSizeKbAfter: res.compressedKb, uploadLatencyMs: Math.round(performance.now() - t0),
      });
      URL.revokeObjectURL(localPreview);
      setPreviewUrl(null);
      if (successTimer.current) clearTimeout(successTimer.current);
      successTimer.current = setTimeout(() => onSuccess(), 1200);
    }
  };

  const pickFile = (file: File | undefined, source: SlipPickerSource): void => {
    if (file) void runSlip(file, source);
  };

  const chooseFromAlbum = async (): Promise<void> => {
    if (slipUi === 'LOADING' || detecting) return;
    setDetecting(true);
    try {
      const native = await tryLiffChooseImage();
      if (native) {
        pickFile(native[0], 'liff-native');
        return;
      }
      albumRef.current?.click();
    } finally {
      setDetecting(false);
    }
  };

  const busy = slipUi === 'LOADING' || detecting;
  const netAmount = qr?.totalAmount ?? Number(order?.netAmount ?? 0);
  const expired = qr ? timeLeft <= 0 : false;
  const pageStyle = brandColor
    ? ({ ['--primary-color' as string]: brandColor } as React.CSSProperties)
    : undefined;

  const orderStatus = String(order?.orderStatus ?? '');
  const paymentStatus = String(order?.paymentStatus ?? '');

  return (
    <main className={styles.page} style={pageStyle} data-ui-state={uiState}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div className={styles.brandRow}>
            <div className={styles.crest} aria-hidden="true">
              {logoUrl ? <img src={logoUrl} alt="" width={24} height={24} /> : <ShieldIcon />}
            </div>
            <div>
              <p className={styles.eyebrow}>Sovereign Checkout</p>
              <h1 className={styles.title}>ชำระเงินคำสั่งซื้อ</h1>
              <p className={styles.subtitle}>สแกน QR PromptPay แล้วยืนยันด้วยสลิปเพื่อปลดล็อกสิทธิ์ของคุณอย่างปลอดภัย</p>
            </div>
          </div>
          <div className={styles.headerMeta}>
            <span className={`${styles.badge} ${styles.badgeGold}`}>
              <span aria-hidden="true">●</span> ชำระเงินปลอดภัย
            </span>
            <span className={styles.badge} data-marker="order-id">คำสั่งซื้อ: {orderId || '-'}</span>
          </div>
        </header>

        {(uiState === 'LIFF_INIT' || uiState === 'LOADING') && (
          <section className={styles.grid} aria-busy="true" aria-label="กำลังโหลดข้อมูลคำสั่งซื้อ" data-state="loading">
            <div className={styles.panel}>
              <div className={`${styles.skeleton} ${styles.skelTitle}`} />
              <div className={`${styles.skeleton} ${styles.skelRow}`} />
              <div className={`${styles.skeleton} ${styles.skelRow}`} />
              <div className={`${styles.skeleton} ${styles.skelRow}`} />
              <div className={`${styles.skeleton} ${styles.skelQr}`} style={{ marginTop: 20 }} />
            </div>
            <div className={styles.panel}>
              <div className={`${styles.skeleton} ${styles.skelTitle}`} />
              <div className={`${styles.skeleton} ${styles.skelBlock}`} style={{ marginTop: 18 }} />
              <div className={`${styles.skeleton} ${styles.skelRow}`} />
              <div className={`${styles.skeleton} ${styles.skelRow}`} />
            </div>
          </section>
        )}

        {uiState === 'ERROR' && !order && (
          <section className={styles.errorCard} role="alert" data-state="error">
            <div className={styles.errorIcon} aria-hidden="true"><AlertIcon /></div>
            <h2 className={styles.errorTitle}>ไม่สามารถโหลดคำสั่งซื้อได้</h2>
            <p className={styles.errorText}>{error || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'}</p>
            <div className={styles.errorActions}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void load('reload')}>
                ลองใหม่อีกครั้ง
              </button>
              <a className={`${styles.btn} ${styles.btnGhost}`} href="/cart">กลับไปตะกร้า</a>
            </div>
          </section>
        )}

        {uiState === 'SUCCESS' && (
          <section className={styles.successCard} aria-live="polite" data-state="success">
            <div className={styles.successIcon} aria-hidden="true"><CheckIcon /></div>
            <h2 className={styles.successTitle}>ชำระเงินสำเร็จ</h2>
            <p className={styles.successText}>ระบบตรวจสอบสลิปเรียบร้อยแล้ว กำลังพาคุณไปยังคลังเนื้อหา…</p>
            <p className={styles.successText} data-marker="payment-status">สถานะการชำระเงิน: ยืนยันแล้ว</p>
            <div style={{ marginTop: 18 }}>
              <a className={`${styles.btn} ${styles.btnPrimary}`} href="/library">ไปคลังเนื้อหา</a>
            </div>
          </section>
        )}

        {(uiState === 'IDLE' || (uiState === 'ERROR' && !!order)) && (
          <div className={styles.grid} data-state="idle">
            <section className={styles.panel} aria-labelledby="order-summary-title" data-section="order-summary">
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleRow}>
                  <div className={styles.panelIcon} aria-hidden="true"><QrIcon /></div>
                  <div>
                    <h2 id="order-summary-title" className={styles.panelTitle}>สรุปคำสั่งซื้อ</h2>
                    <p className={styles.panelSub}>ตรวจสอบยอดและสแกน QR เพื่อชำระเงิน</p>
                  </div>
                </div>
              </div>

              <dl className={styles.summaryList}>
                <div className={styles.summaryRow}>
                  <dt className={styles.summaryKey}>รหัสคำสั่งซื้อ</dt>
                  <dd className={`${styles.summaryVal} ${styles.summaryValMono}`} data-marker="order-id-value">{order?.id ?? orderId}</dd>
                </div>
                <div className={styles.summaryRow}>
                  <dt className={styles.summaryKey}>สถานะคำสั่งซื้อ</dt>
                  <dd className={styles.summaryVal} data-marker="order-status">
                    <span className={styles.statusPill} data-tone={statusTone(orderStatus)}>
                      <span className={styles.statusDot} aria-hidden="true" />
                      {statusLabel(orderStatus)}
                    </span>
                  </dd>
                </div>
                <div className={styles.summaryRow}>
                  <dt className={styles.summaryKey}>สถานะการชำระเงิน</dt>
                  <dd className={styles.summaryVal} data-marker="payment-status">
                    <span className={styles.statusPill} data-tone={statusTone(paymentStatus)}>
                      <span className={styles.statusDot} aria-hidden="true" />
                      {statusLabel(paymentStatus)}
                    </span>
                  </dd>
                </div>
              </dl>

              <div className={styles.totalBlock} data-marker="payment-amount">
                <span className={styles.totalLabel}>ยอดที่ต้องชำระสุทธิ</span>
                <span className={styles.totalAmount}>
                  {netAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  <span className={styles.totalUnit}>บาท</span>
                </span>
              </div>

              <div className={styles.qrWrap} data-section="payment">
                {qr ? (
                  <>
                    <div className={styles.qrFrame} data-expired={expired ? 'true' : 'false'}>
                      <QRCode value={qr.qrCodePayload} size={232} style={{ width: '100%', height: '100%' }} />
                    </div>
                    <p className={styles.qrAmount} data-expired={expired ? 'true' : 'false'}>
                      {qr.totalAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      <span className={styles.qrAmountUnit}>บาท</span>
                    </p>
                    <div className={styles.timerRow} aria-live="polite">
                      <span className={styles.timerLabel}>เวลาที่เหลือ</span>
                      <span
                        className={styles.timerValue}
                        data-urgent={!expired && timeLeft < 120 ? 'true' : 'false'}
                        data-expired={expired ? 'true' : 'false'}
                      >
                        {expired ? 'หมดอายุ' : formatTime(timeLeft)}
                      </span>
                    </div>
                    <p className={styles.qrHint}>สแกนด้วยแอปธนาคารที่รองรับ PromptPay ยอดเงินจะถูกฝังใน QR อัตโนมัติ</p>
                  </>
                ) : (
                  <p className={styles.qrHint}>ไม่สามารถสร้าง QR ได้ในขณะนี้ กรุณาลองใหม่</p>
                )}
              </div>

              {error && (
                <div className={styles.notice + ' ' + styles.noticeWarn} role="status" style={{ marginTop: 16 }}>
                  <span className={styles.noticeIcon} aria-hidden="true"><InfoIcon /></span>
                  <span>{error}</span>
                </div>
              )}
            </section>

            <section className={styles.panel} aria-labelledby="slip-upload-title" data-section="slip-upload">
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleRow}>
                  <div className={`${styles.panelIcon} ${styles.panelIconGold}`} aria-hidden="true"><SlipIcon /></div>
                  <div>
                    <h2 id="slip-upload-title" className={styles.panelTitle}>ยืนยันการชำระเงิน</h2>
                    <p className={styles.panelSub}>แนบสลิปโอนเงินเพื่อให้ระบบตรวจสอบอัตโนมัติ</p>
                  </div>
                </div>
              </div>

              <div className={styles.slipSection}>
                <div className={styles.payAmountCard}>
                  <p className={styles.payAmountLabel}>ยอดเงินที่ต้องชำระ</p>
                  <p className={styles.payAmountValue}>฿{netAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</p>
                </div>

                <input
                  ref={albumRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className={styles.hiddenInput}
                  disabled={busy}
                  aria-label="เลือกสลิปจากอัลบั้ม"
                  onChange={(e) => { pickFile(e.target.files?.[0], 'file-album'); e.target.value = ''; }}
                />
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className={styles.hiddenInput}
                  disabled={busy}
                  aria-label="ถ่ายภาพสลิป"
                  onChange={(e) => { pickFile(e.target.files?.[0], 'camera-capture'); e.target.value = ''; }}
                />

                {previewUrl && slipUi !== 'SUCCESS' ? (
                  <div className={styles.previewWrap}>
                    <img src={previewUrl} alt="ตัวอย่างสลิปที่เลือก" className={styles.previewImg} />
                  </div>
                ) : (
                  <div className={styles.dropZone}>
                    <div className={styles.dropIcon} aria-hidden="true"><SlipIcon /></div>
                    <p className={styles.dropTitle}>แนบสลิปการโอนเงิน</p>
                    <p className={styles.dropHint}>รองรับ JPG, PNG, WebP • ระบบจะบีบอัดภาพอัตโนมัติก่อนตรวจสอบ</p>
                  </div>
                )}

                {(pickerError || slipError) && (
                  <div className={`${styles.notice} ${styles.noticeError}`} role="alert">
                    <span className={styles.noticeIcon} aria-hidden="true"><AlertIcon /></span>
                    <span>{pickerError ?? slipError}</span>
                  </div>
                )}

                {slipUi === 'SUCCESS' && result ? (
                  <div className={`${styles.notice} ${styles.noticeInfo}`} aria-live="polite">
                    <span className={styles.noticeIcon} aria-hidden="true"><CheckIcon /></span>
                    <span>ตรวจสอบสำเร็จ! ปลดล็อกสิทธิ์แล้ว ({result.processedInMs}ms)</span>
                  </div>
                ) : (
                  <div className={styles.actionRow}>
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      onClick={() => void chooseFromAlbum()}
                      disabled={busy}
                    >
                      {busy ? <span className={styles.spinner} aria-hidden="true" /> : null}
                      เลือกจากอัลบั้ม
                    </button>
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnSecondary}`}
                      onClick={() => cameraRef.current?.click()}
                      disabled={busy}
                    >
                      ถ่ายภาพสลิป
                    </button>
                  </div>
                )}

                {busy && (
                  <div className={styles.progressRow} aria-live="polite">
                    <span className={styles.spinner} aria-hidden="true" />
                    <span>
                      {stage === 'compressing' && 'กำลังบีบอัดภาพ...'}
                      {stage === 'uploading' && 'กำลังอัปโหลดสลิป...'}
                      {stage === 'verifying' && 'กำลังตรวจสอบสลิปภายใน 0.8 วินาที...'}
                      {stage === 'done' && 'สำเร็จ'}
                      {stage === 'idle' && 'กำลังเตรียม...'}
                    </span>
                  </div>
                )}

                <div className={styles.footerNote}>
                  <InfoIcon />
                  <span>การตรวจสอบสลิปเป็นแบบอัตโนมัติ หากยอดไม่ตรงหรือสลิปซ้ำ ระบบจะแจ้งให้ทราบทันที ข้อมูลการชำระเงินถูกบันทึกตามมาตรฐานความปลอดภัยของแพลตฟอร์ม</span>
                </div>

                <div className={`${styles.actionRow} ${styles.safeBottom}`}>
                  <a className={`${styles.btn} ${styles.btnGhost}`} href={`/checkout/status?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(tenantId)}`}>ติดตามสถานะ</a>
                  <a className={`${styles.btn} ${styles.btnGhost}`} href={`/dispute?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(tenantId)}&netAmount=${encodeURIComponent(String(netAmount || ''))}`}>เปิดข้อพิพาท</a>
                  <a className={`${styles.btn} ${styles.btnGhost}`} href="/orders">คำสั่งซื้อของฉัน</a>
                  <a className={`${styles.btn} ${styles.btnGhost}`} href="/support">ติดต่อฝ่ายสนับสนุน</a>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

export default OrderCheckout;
