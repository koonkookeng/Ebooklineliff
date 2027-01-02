'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SETTINGS_PATH_COPY, detectDevicePlatform, type DevicePlatform, type PermissionType } from '@repo/shared';
import { ReceivingBankPanel } from '../../../../components/checkout/receiving-bank-panel';
import { useSlipVerification } from '../../../../hooks/useSlipVerification';
import { useDevicePermissions } from '../../../../hooks/useDevicePermissions';
import { copyText } from '../../../../lib/permissions/permission-client';
import { StepUpAuthSheet } from '../../../../presentation/client-pwa/StepUpAuthSheet';
import { useStepUpAuth } from '../../../../application/client-pwa/use-step-up-auth';
import { newIdempotencyKey } from '../../../../lib/context-headers';
import styles from './slip-upload.module.css';

type PageState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';
type Source = 'gallery' | 'camera';

export interface SlipUploadClientProps {
  orderId: string;
  tenantId: string;
  tenantName: string;
  amount: number;
}

function maskOrderId(value: string): string {
  if (!value) return '—';
  if (value.length <= 10) return `${value.slice(0, 4)}••••`;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

function formatThb(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '—';
  return `฿${amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function stageLabel(stage: string): string {
  if (stage === 'compressing') return 'กำลังบีบอัดภาพสลิป...';
  if (stage === 'uploading') return 'กำลังอัปโหลดหลักฐานการโอน...';
  if (stage === 'verifying') return 'กำลังตรวจสอบสลิปกับระบบ...';
  if (stage === 'done') return 'ตรวจสอบเสร็จสิ้น';
  return 'พร้อมรับไฟล์สลิป';
}

function stageProgress(stage: string): number {
  if (stage === 'compressing') return 25;
  if (stage === 'uploading') return 60;
  if (stage === 'verifying') return 85;
  if (stage === 'done') return 100;
  return 0;
}

export function SlipUploadClient({ orderId, tenantId, tenantName, amount }: SlipUploadClientProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pageState, setPageState] = useState<PageState>('LIFF_INIT');
  const [source, setSource] = useState<Source>('gallery');
  const [copied, setCopied] = useState(false);

  const { verifySlip, reset, stage, uiState, error, result } = useSlipVerification();
  const stepUp = useStepUpAuth();
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const pendingUploadRef = useRef<{ file: File; idempotencyKey: string } | null>(null);
  const permissionType: PermissionType = source === 'gallery' ? 'PHOTO_LIBRARY' : 'CAMERA';
  const {
    status: permissionStatus,
    isSheetOpen,
    setIsSheetOpen,
    error: permissionError,
    requestPermission,
  } = useDevicePermissions(permissionType, {
    purpose: `slip verification for order ${orderId}`,
  });

  const hasValidParams = Boolean(orderId) && Number.isFinite(amount) && amount > 0;

  useEffect(() => {
    // LIFF_INIT -> IDLE/ERROR after first client paint (real mount boundary).
    setPageState(hasValidParams ? 'IDLE' : 'ERROR');
  }, [hasValidParams]);

  useEffect(() => {
    if (stepUp.needsStepUp) setStepUpOpen(true);
  }, [stepUp.needsStepUp]);

  useEffect(() => () => {
    if (successTimer.current) clearTimeout(successTimer.current);
  }, []);

  useEffect(() => {
    if (uiState === 'LOADING') setPageState('LOADING');
    if (uiState === 'SUCCESS') setPageState('SUCCESS');
    if (uiState === 'ERROR') setPageState('ERROR');
    if (uiState === 'IDLE' && hasValidParams && pageState !== 'LIFF_INIT') setPageState('IDLE');
  }, [uiState, hasValidParams, pageState]);

  const busy = uiState === 'LOADING';
  const platform: DevicePlatform =
    typeof navigator !== 'undefined' ? detectDevicePlatform(navigator.userAgent, false) : 'LINE_LIFF';
  const settingsPath = SETTINGS_PATH_COPY[platform];

  const handlePickClick = () => {
    if (busy) return;
    if (permissionStatus === 'GRANTED') {
      inputRef.current?.click();
      return;
    }
    setIsSheetOpen(true);
  };

  const handleConfirmPermission = async () => {
    const next = await requestPermission();
    // PHOTO_LIBRARY resolves GRANTED optimistically (picker is the OS prompt).
    // CAMERA grants after getUserMedia; then open picker/capture input.
    if (next === 'GRANTED') {
      window.setTimeout(() => inputRef.current?.click(), 0);
    }
  };

  const handleCopy = async () => {
    const ok = await copyText(settingsPath);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const runUpload = async (file: File, idempotencyKey: string): Promise<void> => {
    if (!hasValidParams) return;
    // verifySlip(orderId, file, tenantId) with Phase 168 idempotency + 2FA context.
    setPageState('LOADING');
    const res = await verifySlip(orderId, file, tenantId, {
      idempotencyKey,
      twoFactorVerified: true,
    });
    if (res?.success) {
      if (successTimer.current) clearTimeout(successTimer.current);
      successTimer.current = setTimeout(() => {
        router.push(`/receipt/${orderId}?tenant=${encodeURIComponent(tenantId)}`);
        router.refresh();
      }, 1200);
    }
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy || !hasValidParams) return;
    const idempotencyKey = newIdempotencyKey();
    if (stepUp.needsStepUp) {
      pendingUploadRef.current = { file, idempotencyKey };
      setStepUpOpen(true);
      return;
    }
    await runUpload(file, idempotencyKey);
  };

  const statusLabel =
    pageState === 'LIFF_INIT'
      ? 'กำลังเตรียมหน้าตรวจสอบสลิป'
      : pageState === 'LOADING'
        ? stageLabel(stage)
        : pageState === 'SUCCESS'
          ? 'ตรวจสอบสลิปสำเร็จ'
          : pageState === 'ERROR'
            ? 'ต้องตรวจสอบข้อมูลก่อนดำเนินการต่อ'
            : 'พร้อมอัปโหลดสลิป';

  const statusTone: 'emerald' | 'gold' | 'danger' =
    pageState === 'SUCCESS' ? 'emerald' : pageState === 'ERROR' ? 'danger' : 'gold';

  const stepState = (name: 'prepare' | 'upload' | 'verify'): 'done' | 'active' | 'pending' => {
    if (pageState === 'SUCCESS') return 'done';
    if (name === 'prepare') return pageState === 'LIFF_INIT' ? 'active' : 'done';
    if (name === 'upload') {
      if (stage === 'compressing' || stage === 'uploading') return 'active';
      if (stage === 'verifying' || stage === 'done') return 'done';
      return 'pending';
    }
    if (stage === 'verifying') return 'active';
    if (stage === 'done') return 'done';
    return 'pending';
  };

  return (
    <div className={styles.page} data-page-state={pageState}>
      <main className={styles.shell} aria-busy={pageState === 'LIFF_INIT' || pageState === 'LOADING'}>
        <header className={styles.topBar}>
          <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
            <Link href="/checkout">ชำระเงิน</Link>
            <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
            <span aria-current="page">อัปโหลดสลิป</span>
          </nav>

          <div className={styles.contextRow}>
            <div>
              <p className={styles.kicker}>
                <span className={styles.kickerDot} aria-hidden="true" />
                Slip Verification · HR-06 Guard
              </p>
              <h1 className={styles.title}>อัปโหลดสลิปชำระเงิน</h1>
              <p className={styles.subtitle}>
                แนบหลักฐานการโอนจากบัญชีที่ขึ้นบัญชีขาวเพื่อให้ระบบตรวจสอบยอดและปลดล็อกสิทธิ์ตามเงื่อนไขคำสั่งซื้ออย่างปลอดภัย
              </p>
            </div>
            <div className={styles.metaPills} aria-label="บริบทคำสั่งซื้อ">
              <span className={styles.pill} data-tone="emerald">{tenantName}</span>
              <span className={styles.pill} data-tone="gold">ยอด {formatThb(amount)}</span>
              <span className={styles.pill}>
                สถานะ: <span data-testid="page-state">{pageState}</span>
              </span>
            </div>
          </div>
        </header>

        <div className={styles.grid}>
          <div className={styles.mainCol}>
            <section className={styles.card} aria-labelledby="bank-panel-title">
              <div className={styles.cardHeader}>
                <div>
                  <h2 id="bank-panel-title" className={styles.cardTitle}>บัญชีรับเงินที่ขึ้นบัญชีขาว</h2>
                  <p className={styles.cardDesc}>โอนเข้าบัญชีนี้เท่านั้น ระบบจะเทียบหลักฐานกับบัญชี Whitelisted และ Order Snapshot จากเซิร์ฟเวอร์</p>
                </div>
                <span className={styles.badge} data-tone="gold">SSOT</span>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.bankWrap}>
                  <ReceivingBankPanel tenantId={tenantId} />
                </div>
                <p className={styles.bankHint}>
                  คำเตือน: ห้ามโอนนอกบัญชีที่แสดง หากยอดขาดเกินกรอบ HR-06 (±5%) ระบบจะพาไปขั้นตอนตรวจสอบหรือเปิดเคสช่วยเหลือ
                </p>
              </div>
            </section>

            <section className={styles.card} aria-labelledby="upload-title">
              <div className={styles.cardHeader}>
                <div>
                  <h2 id="upload-title" className={styles.cardTitle}>แนบสลิปเพื่อตรวจสอบ</h2>
                  <p className={styles.cardDesc}>เลือกรูปจากอัลบั้มหรือถ่ายภาพใหม่ ระบบจะบีบอัดและตรวจสอบโดยไม่คำนวณยอดฝั่งอุปกรณ์</p>
                </div>
                <span className={styles.badge} data-tone={statusTone}>{statusLabel}</span>
              </div>
              <div className={styles.cardBody}>
                {pageState === 'LIFF_INIT' ? (
                  <div className={styles.skeleton} aria-hidden="true" />
                ) : null}

                {!hasValidParams ? (
                  <div className={styles.errorBox} role="alert">
                    <p>ลิงก์อัปโหลดสลิปไม่สมบูรณ์ (ต้องมี orderId และยอดที่ต้องชำระ) กรุณากลับไปหน้าชำระเงินเพื่อสร้างคำสั่งซื้อใหม่</p>
                    <div className={styles.errorActions}>
                      <Link className={styles.primaryBtn} href="/checkout">กลับไปหน้าชำระเงิน</Link>
                      <Link className={styles.ghostBtn} href="/support">ติดต่อฝ่ายสนับสนุน</Link>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={styles.sourceRow} role="tablist" aria-label="แหล่งรูปภาพ">
                      {(['gallery', 'camera'] as const).map((value) => (
                        <button
                          key={value}
                          type="button"
                          role="tab"
                          aria-selected={source === value}
                          className={styles.sourceBtn}
                          data-active={source === value}
                          onClick={() => {
                            setSource(value);
                            reset();
                            setPageState('IDLE');
                          }}
                        >
                          {value === 'gallery' ? 'เลือกจากอัลบั้ม (แนะนำ)' : 'ถ่ายภาพสลิป'}
                        </button>
                      ))}
                    </div>

                    <input
                      ref={inputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      capture={source === 'camera' ? 'environment' : undefined}
                      className={styles.fileInput}
                      onChange={(e) => { void upload(e); }}
                      disabled={busy}
                      data-testid="slip-file-input"
                    />

                    {uiState !== 'SUCCESS' ? (
                      <button
                        type="button"
                        className={styles.dropZone}
                        onClick={handlePickClick}
                        disabled={busy}
                        data-testid="slip-pick-trigger"
                        aria-label={source === 'gallery' ? 'เลือกภาพสลิปจากอัลบั้ม' : 'ถ่ายภาพสลิป'}
                      >
                        <span className={styles.dropIcon} aria-hidden="true">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.9A5 5 0 1115.9 6h.1a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                          </svg>
                        </span>
                        <span className={styles.dropTitle}>
                          {busy ? 'กำลังประมวลผลสลิป...' : source === 'gallery' ? 'แตะเพื่อเลือกภาพสลิป' : 'แตะเพื่อถ่ายภาพสลิป'}
                        </span>
                        <span className={styles.dropSub}>
                          รองรับ PNG, JPG, WEBP ระบบบีบอัดอัตโนมัติก่อนส่งตรวจ (ไม่ต้องแก้ไขยอดเอง)
                        </span>
                      </button>
                    ) : null}

                    {busy || stage !== 'idle' || uiState === 'SUCCESS' ? (
                      <div className={styles.progressBlock} aria-live="polite">
                        <div className={styles.progressLabel}>
                          <span>{stageLabel(stage)}</span>
                          <span>{stageProgress(stage)}%</span>
                        </div>
                        <div className={styles.progressTrack} aria-hidden="true">
                          <div className={styles.progressBar} data-stage={stage} style={{ width: `${stageProgress(stage)}%` }} />
                        </div>
                        <ul className={styles.statusList} aria-label="ขั้นตอนการตรวจสอบ">
                          <li className={styles.statusItem}>
                            <span className={styles.statusDot} data-state={stepState('prepare')}>{stepState('prepare') === 'done' ? '✓' : '1'}</span>
                            <span>เตรียมคำสั่งซื้อและบัญชีรับเงิน (Server SSOT)</span>
                          </li>
                          <li className={styles.statusItem}>
                            <span className={styles.statusDot} data-state={stepState('upload')}>{stepState('upload') === 'done' ? '✓' : '2'}</span>
                            <span>บีบอัด/อัปโหลดหลักฐานสลิปไปยังพื้นที่ปลอดภัย</span>
                          </li>
                          <li className={styles.statusItem}>
                            <span className={styles.statusDot} data-state={stepState('verify')}>{stepState('verify') === 'done' ? '✓' : '3'}</span>
                            <span>ตรวจสอบยอดและบัญชีปลายทาง (รวมกรอบ HR-06 ฝั่งระบบ)</span>
                          </li>
                        </ul>
                      </div>
                    ) : null}

                    {uiState === 'SUCCESS' && result ? (
                      <div className={styles.successBox} role="status" data-testid="slip-success">
                        <p className={styles.successTitle}>ตรวจสอบสลิปสำเร็จ</p>
                        <p className={styles.successText}>
                          ระบบบันทึกผลการตรวจแล้ว ({result.processedInMs}ms) กำลังพาไปหน้ารายการคำสั่งซื้อ/ใบเสร็จเพื่อดูสถานะสิทธิ์ถัดไป
                        </p>
                        <div className={styles.errorActions}>
                          <Link className={styles.primaryBtn} href={`/receipt/${orderId}?tenant=${encodeURIComponent(tenantId)}`}>ดูสถานะคำสั่งซื้อ</Link>
                          <Link className={styles.ghostBtn} href="/orders">ไปหน้าคำสั่งซื้อ</Link>
                        </div>
                      </div>
                    ) : null}

                    {uiState === 'ERROR' && error ? (
                      <div className={styles.errorBox} role="alert" data-testid="slip-error">
                        <p>{error}</p>
                        <div className={styles.errorActions}>
                          <button type="button" className={styles.primaryBtn} onClick={handlePickClick}>ลองอัปโหลดใหม่</button>
                          <Link className={styles.ghostBtn} href={orderId ? `/dispute?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(tenantId)}&netAmount=${encodeURIComponent(String(amount || ''))}` : '/dispute'}>เปิดเคสโต้แย้ง</Link>
                          <Link className={styles.ghostBtn} href="/support">ติดต่อฝ่ายสนับสนุน</Link>
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </section>
          </div>

          <aside className={styles.railCol} aria-label="สรุปคำสั่งซื้อและความปลอดภัย">
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>สรุปคำสั่งซื้อ</h2>
                  <p className={styles.cardDesc}>ข้อมูลอ้างอิงจากพารามิเตอร์คำสั่งซื้อและผลตรวจจากเซิร์ฟเวอร์</p>
                </div>
              </div>
              <div className={styles.cardBody}>
                <dl className={styles.summaryList}>
                  <div className={styles.summaryRow}>
                    <dt>รหัสคำสั่งซื้อ</dt>
                    <dd className={styles.mono} title={orderId || undefined}>{maskOrderId(orderId)}</dd>
                  </div>
                  <div className={styles.summaryRow}>
                    <dt>Tenant</dt>
                    <dd>{tenantName || tenantId || '—'}</dd>
                  </div>
                  <div className={styles.summaryRow}>
                    <dt>ยอดที่ต้องชำระ</dt>
                    <dd className={styles.amountValue}>{formatThb(amount)}</dd>
                  </div>
                  <div className={styles.summaryRow}>
                    <dt>สถานะหน้า</dt>
                    <dd>{statusLabel}</dd>
                  </div>
                </dl>
                <p className={styles.note}>
                  <strong>HR-06:</strong> ระบบตรวจส่วนต่างยอดและบัญชีปลายทางฝั่งเซิร์ฟเวอร์เท่านั้น หน้านี้ไม่คำนวณส่วนลด/ค่าธรรมเนียม/CV/PV
                </p>
              </div>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>เงื่อนไขความปลอดภัย</h2>
                  <p className={styles.cardDesc}>หลักฐานสลิปถูกจัดการแบบตรวจสอบย้อนกลับได้</p>
                </div>
              </div>
              <div className={styles.cardBody}>
                <ul className={styles.guardList}>
                  <li className={styles.guardItem}>
                    <span className={styles.guardIcon} aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3z" /><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-5" /></svg>
                    </span>
                    <span>อัปโหลดผ่าน API ตรวจสลิปจริง (`/api/storage/upload-slip` และ `/api/v1/payment/verify-slip`) พร้อม Idempotent flow ฝั่งระบบ</span>
                  </li>
                  <li className={styles.guardItem}>
                    <span className={styles.guardIcon} aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M3 7h18M7 7V5h10v2M7 11h4m-4 4h4m6-5h.01M17 15h.01" /></svg>
                    </span>
                    <span>แสดงเฉพาะบัญชีรับเงินที่ Whitelisted จาก Server และไม่เปิดเผยข้อมูลส่วนบุคคลที่ไม่จำเป็น</span>
                  </li>
                  <li className={styles.guardItem}>
                    <span className={styles.guardIcon} aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    </span>
                    <span>หากพบปัญหา ให้เปิดเคสช่วยเหลือหรือโต้แย้งผ่านช่องทางจริง โดยอ้างอิงรหัสคำสั่งซื้อ</span>
                  </li>
                </ul>
                <div className={styles.railLinks}>
                  <Link className={styles.ghostBtn} href="/checkout">กลับหน้า Checkout</Link>
                  <Link className={styles.ghostBtn} href={orderId ? `/checkout/status?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(tenantId)}` : '/checkout/status'}>สถานะคำสั่งซื้อ</Link>
                  <Link className={styles.ghostBtn} href={orderId ? `/dispute?orderId=${encodeURIComponent(orderId)}&tenant=${encodeURIComponent(tenantId)}&netAmount=${encodeURIComponent(String(amount || ''))}` : '/dispute'}>เปิดเคสโต้แย้ง</Link>
                  <Link className={styles.ghostBtn} href="/support">ติดต่อ Support</Link>
                  <Link className={styles.ghostBtn} href="/orders">คำสั่งซื้อของฉัน</Link>
                </div>
              </div>
            </section>
          </aside>
        </div>

        <p className={styles.footerNote}>
          หน้านี้ใช้การตรวจสอบฝั่งเซิร์ฟเวอร์เป็นแหล่งความจริงเดียว (SSOT) และรองรับการใช้งานบน LINE Mini App / Web
        </p>
      </main>

      {isSheetOpen && (permissionStatus === 'PROMPT' || permissionStatus === 'GRANTED') ? (
        <div className={styles.sheetOverlay} role="dialog" aria-modal="true" aria-label="ขอสิทธิ์ก่อนใช้งาน" onClick={() => setIsSheetOpen(false)}>
          <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
            <h2 className={styles.sheetTitle}>ขอสิทธิ์ก่อนเข้าถึง {source === 'gallery' ? 'รูปภาพ' : 'กล้อง'}</h2>
            <p className={styles.sheetText}>
              ใช้เพื่อแนบสลิปยืนยันการชำระเงินของคำสั่งซื้อ {maskOrderId(orderId)} เท่านั้น ระบบจะไม่ใช้สิทธิ์นี้เกินวัตถุประสงค์ที่แจ้ง
            </p>
            <p className={styles.sheetText}>ผู้ให้บริการ: {tenantName || 'แพลตฟอร์ม'}</p>
            <div className={styles.sheetActions}>
              <button type="button" className={styles.ghostBtn} onClick={() => setIsSheetOpen(false)}>ไว้ทีหลัง</button>
              <button type="button" className={styles.primaryBtn} onClick={() => { void handleConfirmPermission(); }}>
                อนุญาตและดำเนินการต่อ
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isSheetOpen && (permissionStatus === 'DENIED' || permissionStatus === 'RESTRICTED' || permissionStatus === 'UNSUPPORTED') ? (
        <div className={styles.sheetOverlay} role="alertdialog" aria-modal="true" aria-label="วิธีเปิดสิทธิ์การใช้งาน" onClick={() => setIsSheetOpen(false)}>
          <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
            <h2 className={styles.sheetTitle}>เปิดสิทธิ์เพื่อใช้งานต่อ</h2>
            <p className={styles.sheetText}>
              {permissionStatus === 'UNSUPPORTED'
                ? 'อุปกรณ์นี้ไม่รองรับการเข้าถึงโดยตรง กรุณาใช้อุปกรณ์อื่นหรือเลือกไฟล์จากเครื่อง'
                : 'คุณได้ปฏิเสธสิทธิ์ไว้ก่อนหน้า แอปไม่สามารถเรียกขอซ้ำได้ กรุณาเปิดสิทธิ์ตามขั้นตอนนี้'}
            </p>
            {permissionStatus !== 'UNSUPPORTED' ? (
              <p className={styles.sheetText}>เส้นทางการตั้งค่า: {settingsPath}</p>
            ) : null}
            {permissionError ? <p className={styles.sheetText} role="status">{permissionError}</p> : null}
            <div className={styles.sheetActions}>
              <button type="button" className={styles.ghostBtn} onClick={() => { void handleCopy(); }}>
                {copied ? 'คัดลอกแล้ว' : 'คัดลอกเส้นทาง'}
              </button>
              {permissionStatus !== 'UNSUPPORTED' ? (
                <button type="button" className={styles.primaryBtn} onClick={() => { void requestPermission(); }}>
                  ลองอีกครั้ง
                </button>
              ) : (
                <button type="button" className={styles.primaryBtn} onClick={() => setIsSheetOpen(false)}>ปิด</button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <StepUpAuthSheet
        open={stepUpOpen}
        headerVerified={false}
        title="ยืนยันตัวตนก่อนอัปโหลดสลิป (Step-Up Auth)"
        onVerified={() => {
          setStepUpOpen(false);
          const pending = pendingUploadRef.current;
          pendingUploadRef.current = null;
          if (pending) void runUpload(pending.file, pending.idempotencyKey);
        }}
        onCancel={() => {
          pendingUploadRef.current = null;
          setStepUpOpen(false);
        }}
      />
    </div>
  );
}

export default SlipUploadClient;
