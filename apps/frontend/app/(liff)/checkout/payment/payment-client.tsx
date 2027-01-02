'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'react-qr-code';
import {
  generateDynamicQR,
  regenerateDynamicQR,
  getPromptPayQRStatus,
  type PromptPayQRPayload,
} from '../../../../lib/checkout';
import { useSlipVerification } from '../../../../hooks/useSlipVerification';
import { StepUpAuthSheet } from '../../../../presentation/client-pwa/StepUpAuthSheet';
import { useStepUpAuth } from '../../../../application/client-pwa/use-step-up-auth';
import { newIdempotencyKey } from '../../../../lib/context-headers';
import styles from './payment.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface Props {
  orderId: string;
  tenantId: string;
  amount: number;
}

const STATUS_POLL_MS = 20_000;
const ACCEPT = 'image/png,image/jpeg,image/webp';

function remainingSec(expiresAt: string): number {
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function stageLabel(stage: string): string {
  switch (stage) {
    case 'compressing':
      return 'กำลังบีบอัดภาพสลิป...';
    case 'uploading':
      return 'กำลังอัปโหลดหลักฐานการโอน...';
    case 'verifying':
      return 'กำลังตรวจสอบสลิปกับระบบธนาคาร...';
    case 'done':
      return 'ตรวจสอบสำเร็จ';
    default:
      return 'พร้อมตรวจสอบสลิป';
  }
}

function stagePercent(stage: string): number {
  switch (stage) {
    case 'compressing':
      return 28;
    case 'uploading':
      return 58;
    case 'verifying':
      return 84;
    case 'done':
      return 100;
    default:
      return 0;
  }
}

export function PaymentClient({ orderId, tenantId, amount }: Props) {
  const router = useRouter();
  const [pageState, setPageState] = useState<UiState>(orderId ? 'LIFF_INIT' : 'ERROR');
  const [qr, setQr] = useState<PromptPayQRPayload | null>(null);
  const [left, setLeft] = useState(0);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const qrRef = useRef<PromptPayQRPayload | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { verifySlip, stage, error: slipError, result } = useSlipVerification();
  const stepUp = useStepUpAuth();
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const pendingSlipRef = useRef<{ file: File; idempotencyKey: string } | null>(null);

  useEffect(() => {
    if (stepUp.needsStepUp) setStepUpOpen(true);
  }, [stepUp.needsStepUp]);

  qrRef.current = qr;

  useEffect(() => () => {
    if (successTimer.current) clearTimeout(successTimer.current);
  }, []);

  const loadQr = useCallback(async (regen: boolean) => {
    if (!orderId) return;
    setQrError(null);
    setPageState('LIFF_INIT');
    try {
      const data = await (regen ? regenerateDynamicQR({ orderId }) : generateDynamicQR({ orderId }));
      setQr(data);
      setLeft(remainingSec(data.expiresAt));
      setPageState('IDLE');
    } catch (e) {
      setQrError((e as Error).message || 'สร้าง QR ไม่สำเร็จ');
      setPageState('ERROR');
    }
  }, [orderId]);

  useEffect(() => {
    if (!orderId) {
      setPageState('ERROR');
      return;
    }
    void loadQr(false);
  }, [orderId, loadQr]);

  useEffect(() => {
    if (pageState !== 'IDLE') return;
    const t = setInterval(() => {
      const cur = qrRef.current;
      if (!cur) return;
      const s = remainingSec(cur.expiresAt);
      setLeft(s);
      if (s <= 0) setQrError('QR Code หมดอายุแล้ว กรุณาสร้าง QR ใหม่');
    }, 1000);
    return () => clearInterval(t);
  }, [pageState]);

  useEffect(() => {
    if (pageState !== 'IDLE') return;
    const t = setInterval(() => {
      void (async () => {
        try {
          const st = await getPromptPayQRStatus(orderId);
          if (st.status === 'PAID') {
            setPageState('SUCCESS');
          } else if (st.isExpired) {
            setQrError('QR Code หมดอายุแล้ว กรุณาสร้าง QR ใหม่');
          }
        } catch {
          // best-effort poll; countdown remains source of truth
        }
      })();
    }, STATUS_POLL_MS);
    return () => clearInterval(t);
  }, [pageState, orderId]);

  const copy = async (kind: 'amount' | 'ref', value: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(kind);
    setTimeout(() => setCopied((c) => (c === kind ? null : c)), 1500);
  };

  const runSlipUpload = useCallback(async (file: File, idempotencyKey: string): Promise<void> => {
    if (!orderId) return;
    // verifySlip(orderId, file, tenantId) with Phase 168 idempotency + 2FA context.
    setFileName(file.name);
    setQrError(null);
    setPageState('LOADING');
    const res = await verifySlip(orderId, file, tenantId, {
      idempotencyKey,
      twoFactorVerified: true,
    });
    if (res?.success) {
      setPageState('SUCCESS');
      if (successTimer.current) clearTimeout(successTimer.current);
      successTimer.current = setTimeout(() => {
        router.push('/library');
        router.refresh();
      }, 1400);
    } else {
      setPageState('IDLE');
    }
  }, [orderId, tenantId, verifySlip, router]);

  const onPickSlip = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !orderId) return;
    const idempotencyKey = newIdempotencyKey();
    if (stepUp.needsStepUp) {
      pendingSlipRef.current = { file, idempotencyKey };
      setStepUpOpen(true);
      return;
    }
    await runSlipUpload(file, idempotencyKey);
  };

  const expired = left <= 0 && !!qr;
  const busy = pageState === 'LOADING';
  const showQr = !!qr && pageState !== 'LIFF_INIT' && pageState !== 'SUCCESS';
  const displayAmount = qr?.totalAmount ?? (Number.isFinite(amount) ? amount : 0);
  const displayRef = qr?.reference1 ?? '-';

  const stateTone = pageState === 'ERROR' ? 'error' : pageState === 'LOADING' ? 'warn' : 'ok';
  const stateLabel =
    pageState === 'LIFF_INIT'
      ? 'กำลังเตรียมหน้าชำระเงิน...'
      : pageState === 'LOADING'
        ? stageLabel(stage)
        : pageState === 'SUCCESS'
          ? 'ชำระเงินยืนยันสำเร็จ'
          : pageState === 'ERROR'
            ? 'ต้องตรวจสอบข้อมูลก่อนชำระเงิน'
            : 'พร้อมชำระเงินผ่าน PromptPay';

  return (
    <div className={styles.page} data-page-state={pageState} data-testid="payment-page-state">
      <a className={styles.skipLink} href="#payment-main">ข้ามไปยังเนื้อหาหลัก</a>
      <div className={styles.shell}>
        <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
          <a href="/checkout">เช็กเอาต์</a>
          <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
          <span aria-current="page">ชำระเงิน</span>
        </nav>

        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>SOVEREIGN APEX • SECURE PAYMENT</p>
            <h1 className={styles.title} id="payment-title">ชำระเงินผ่าน PromptPay</h1>
            <p className={styles.lead}>
              สแกน QR เพื่อโอนตามยอดที่กำหนด แล้วอัปโหลดสลิปเพื่อยืนยันการชำระเงินแบบเรียลไทม์ ระบบจะปลดล็อกสิทธิ์ให้อัตโนมัติเมื่อยืนยันสำเร็จ
            </p>
          </div>
          <div className={styles.headerBadge} aria-label="ช่องทางชำระเงิน">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 3 20 7v5c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7l8-4Z" stroke="currentColor" strokeWidth="1.5" />
              <path d="m9 12 2 2 4-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>PromptPay QR</span>
          </div>
        </header>

        <div className={styles.stateBanner} role="status" aria-live="polite">
          <span className={styles.stateDot} data-tone={stateTone} aria-hidden="true" />
          <span data-testid="payment-state-label">{stateLabel}</span>
        </div>

        <main id="payment-main" className={styles.grid} aria-labelledby="payment-title">
          <section className={styles.panel} aria-labelledby="summary-title">
            <div className={styles.panelHeader}>
              <p className={styles.panelEyebrow}>ORDER SUMMARY</p>
              <h2 className={styles.panelTitle} id="summary-title">สรุปรายการชำระเงิน</h2>
              <p className={styles.panelSub}>ตรวจสอบยอดและรหัสอ้างอิงก่อนโอนเงิน</p>
            </div>
            <div className={styles.panelBody}>
              {!orderId ? (
                <div className={styles.errorBox} role="alert" data-testid="payment-missing-order">
                  <strong>ไม่พบคำสั่งซื้อ</strong>
                  <div>กรุณากลับไปหน้าเช็กเอาต์เพื่อสร้างคำสั่งซื้อใหม่อีกครั้ง</div>
                  <div className={styles.actions}>
                    <a className={`${styles.btn} ${styles.btnPrimary}`} href="/checkout">กลับไปหน้าเช็กเอาต์</a>
                    <a className={styles.btn} href="/cart">กลับตะกร้า</a>
                  </div>
                </div>
              ) : (
                <>
                  <dl className={styles.summaryList} data-testid="payment-summary">
                    <div className={styles.summaryRow}>
                      <dt>หมายเลขคำสั่งซื้อ</dt>
                      <dd className={styles.refMono} data-testid="payment-order-id">{orderId}</dd>
                    </div>
                    <div className={styles.summaryRow}>
                      <dt>วิธีชำระเงิน</dt>
                      <dd>PromptPay QR Code</dd>
                    </div>
                    <div className={styles.summaryRow}>
                      <dt>ยอดที่ต้องชำระ</dt>
                      <dd>
                        <span className={styles.amountValue} data-testid="payment-amount">
                          {Number(displayAmount).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className={styles.amountUnit}>บาท</span>
                      </dd>
                    </div>
                    <div className={styles.summaryRow}>
                      <dt>รหัสอ้างอิง (Ref)</dt>
                      <dd className={styles.refMono} data-testid="payment-ref">{displayRef}</dd>
                    </div>
                  </dl>

                  <div className={styles.methodCard} data-testid="payment-method">
                    <div className={styles.methodLabel}>
                      <span className={styles.methodIcon} aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                          <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M7 9h4v4H7zM14 9h3M14 13h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span>PromptPay (พร้อมเพย์)</span>
                    </div>
                    <p className={styles.methodNote}>
                      โอนให้ตรงยอดรวมถึงเศษสตางค์ เพื่อให้ระบบจับคู่และยืนยันอัตโนมัติได้รวดเร็ว
                    </p>
                  </div>

                  <div className={styles.copyRow}>
                    <button
                      type="button"
                      className={styles.copyBtn}
                      onClick={() => void copy('amount', Number(displayAmount).toFixed(2))}
                      disabled={!qr && !Number.isFinite(amount)}
                      data-testid="payment-copy-amount"
                    >
                      {copied === 'amount' ? 'คัดลอกยอดแล้ว ✓' : 'คัดลอกยอดเงิน'}
                    </button>
                    <button
                      type="button"
                      className={styles.copyBtn}
                      onClick={() => void copy('ref', displayRef)}
                      disabled={!qr}
                      data-testid="payment-copy-ref"
                    >
                      {copied === 'ref' ? 'คัดลอก Ref แล้ว ✓' : 'คัดลอก Ref'}
                    </button>
                  </div>

                  <div className={styles.notice}>
                    <strong>หมายเหตุ:</strong> QR มีอายุจำกัด หากหมดอายุให้กดสร้าง QR ใหม่ ระบบจะออกยอดยืนยันตัวตนชุดใหม่ให้โดยอัตโนมัติ
                  </div>
                </>
              )}
            </div>
          </section>

          <section className={styles.panel} aria-labelledby="action-title">
            <div className={styles.panelHeader}>
              <p className={styles.panelEyebrow}>PAYMENT ACTION</p>
              <h2 className={styles.panelTitle} id="action-title">สแกน QR และยืนยันสลิป</h2>
              <p className={styles.panelSub}>เมื่อโอนแล้ว ให้อัปโหลดสลิปเพื่อให้ระบบตรวจสอบและปลดล็อกสิทธิ์</p>
            </div>
            <div className={styles.panelBody}>
              {pageState === 'SUCCESS' ? (
                <div className={styles.successBox} role="status" data-testid="payment-success">
                  <div className={styles.successIcon} aria-hidden="true">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
                      <path d="m8 12 3 3 5-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <h3 className={styles.successTitle}>ชำระเงินสำเร็จ</h3>
                  <p className={styles.successText}>
                    {result?.entitlementGranted
                      ? 'ปลดล็อกสิทธิ์เรียบร้อยแล้ว กำลังพาไปยังคลังเนื้อหา...'
                      : 'ระบบยืนยันการชำระเงินแล้ว คุณสามารถเข้าใช้งานเนื้อหาได้ทันที'}
                  </p>
                  <div className={styles.actions} style={{ justifyContent: 'center' }}>
                    <a className={`${styles.btn} ${styles.btnPrimary}`} href="/library" data-testid="payment-go-library">ไปที่คลังของฉัน</a>
                    <a className={`${styles.btn} ${styles.btnGold}`} href={`/receipt/${encodeURIComponent(orderId)}`} data-testid="payment-go-receipt">ดูใบเสร็จ</a>
                  </div>
                </div>
              ) : !orderId ? (
                <div className={styles.errorBox} role="alert">
                  ไม่สามารถสร้าง QR ได้ เพราะไม่พบรหัสคำสั่งซื้อ
                </div>
              ) : (
                <>
                  <div className={styles.qrFrame} aria-busy={pageState === 'LIFF_INIT'} aria-live="polite">
                    {pageState === 'LIFF_INIT' ? (
                      <>
                        <div className={styles.skeleton} data-testid="payment-qr-loading" aria-label="กำลังสร้าง QR Code" />
                        <p className={styles.qrHint}>กำลังสร้าง PromptPay QR Code...</p>
                      </>
                    ) : showQr ? (
                      <>
                        <div className={styles.qrBox} data-testid="payment-qr">
                          <QRCode value={qr.qrCodePayload} size={252} style={{ width: '100%', height: '100%' }} />
                        </div>
                        <p className={styles.qrHint}>สแกนด้วยแอปธนาคารหรือแอปที่รองรับ PromptPay</p>
                        <div className={styles.countdown} data-testid="payment-countdown">
                          <span>เวลาที่เหลือ</span>
                          <span className={styles.countdownTime} data-urgent={left < 120}>
                            {formatTime(left)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className={styles.errorBox} role="alert" data-testid="payment-qr-error">
                        {qrError || 'ไม่สามารถแสดง QR ได้ในขณะนี้'}
                      </div>
                    )}
                  </div>

                  {(expired || (qrError && pageState === 'ERROR')) && (
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnPrimary}`}
                        onClick={() => void loadQr(true)}
                        data-testid="payment-regenerate"
                      >
                        สร้าง QR Code ใหม่
                      </button>
                    </div>
                  )}

                  {qrError && pageState !== 'ERROR' && !expired ? (
                    <div className={styles.errorBox} role="alert">{qrError}</div>
                  ) : null}

                  <div className={styles.uploadZone} data-testid="payment-upload-zone">
                    <label className={styles.uploadLabel} data-disabled={busy || expired || !qr}>
                      <span className={styles.uploadIcon} aria-hidden="true">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <path d="M12 16V4m0 0 4 4m-4-4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M4 18h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className={styles.uploadText}>
                        <strong>อัปโหลดสลิปเพื่อยืนยันการชำระเงิน</strong>
                        <span>รองรับ PNG, JPG, WEBP ระบบจะบีบอัดและตรวจสอบให้อัตโนมัติ</span>
                      </span>
                      <input
                        ref={inputRef}
                        className={styles.fileInput}
                        type="file"
                        accept={ACCEPT}
                        onChange={(e) => void onPickSlip(e)}
                        disabled={busy || expired || !qr}
                        data-testid="payment-slip-input"
                        aria-label="อัปโหลดสลิปการโอนเงิน"
                      />
                    </label>

                    {fileName ? <div className={styles.fileName}>ไฟล์ที่เลือก: {fileName}</div> : null}

                    {busy || stage !== 'idle' ? (
                      <div aria-live="polite">
                        <div className={styles.progressTrack} aria-hidden="true">
                          <div className={styles.progressBar} style={{ width: `${stagePercent(stage)}%` }} data-stage={stage} />
                        </div>
                        <div className={styles.progressMeta} data-testid="payment-stage">{stageLabel(stage)}</div>
                      </div>
                    ) : null}

                    {slipError ? (
                      <div className={styles.errorBox} role="alert" data-testid="payment-slip-error">
                        {slipError}
                      </div>
                    ) : null}

                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnPrimary}`}
                        onClick={() => inputRef.current?.click()}
                        disabled={busy || expired || !qr}
                        data-testid="payment-confirm-upload"
                      >
                        {busy ? 'กำลังตรวจสอบสลิป...' : 'เลือกสลิปเพื่อยืนยัน'}
                      </button>
                      <a className={styles.btn} href="/orders">ดูคำสั่งซื้อของฉัน</a>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        </main>

        <footer className={styles.footerLinks} aria-label="ลิงก์ที่เกี่ยวข้อง">
          <a href="/checkout">กลับหน้าเช็กเอาต์</a>
          <a href="/cart">ตะกร้าสินค้า</a>
          <a href="/orders">คำสั่งซื้อ</a>
          <a href="/support">ติดต่อฝ่ายสนับสนุน</a>
        </footer>
      </div>
      <StepUpAuthSheet
        open={stepUpOpen}
        headerVerified={false}
        title="ยืนยันตัวตนก่อนชำระเงิน (Step-Up Auth)"
        onVerified={() => {
          setStepUpOpen(false);
          const pending = pendingSlipRef.current;
          pendingSlipRef.current = null;
          if (pending) void runSlipUpload(pending.file, pending.idempotencyKey);
        }}
        onCancel={() => {
          pendingSlipRef.current = null;
          setStepUpOpen(false);
        }}
      />
    </div>
  );
}
