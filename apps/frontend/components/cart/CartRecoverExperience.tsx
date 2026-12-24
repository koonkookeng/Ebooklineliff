'use client';

// SSOT Phase 166 — /cart/recover (Abandoned Cart Recovery)
// Sovereign Apex recovery surface: LIFF_INIT → IDLE → LOADING → SUCCESS → ERROR.
// Real wiring only: useAbandonedCartRecovery + RecoverySheet + /api/v1/abandoned-cart/recover.
import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAbandonedCartRecovery } from '../../hooks/useAbandonedCartRecovery';
import { RecoverySheet } from '../messaging/RecoverySheet';
import { recoveryApi } from '../../lib/messaging/recovery-client';
import styles from './cart-recover.module.css';

type RecoverState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function CartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 5h2l2.1 9.2a1 1 0 0 0 1 .8h7.9a1 1 0 0 0 1-.7L19 8H7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.5" cy="18" r="1.3" fill="currentColor" />
      <circle cx="16.5" cy="18" r="1.3" fill="currentColor" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M21 3v6h-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3l9.5 17H2.5L12 3z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 9v5M12 17h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 12.5l2.6 2.5L16 9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function CartRecoverExperience() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const token = params.get('token');
  const { status, payload, error, retry } = useAbandonedCartRecovery(slug, token);

  // Keep the real recovery client referenced for typing/analytics (no fake data).
  void recoveryApi;

  const viewState: RecoverState =
    status === 'LIFF_INIT'
      ? 'LIFF_INIT'
      : status === 'LOADING'
        ? 'LOADING'
        : status === 'SUCCESS'
          ? 'SUCCESS'
          : status === 'ERROR'
            ? 'ERROR'
            : 'IDLE';

  const busy = viewState === 'LIFF_INIT' || viewState === 'LOADING';

  return (
    <main className={styles.page} data-state={viewState} id="cart-recover-main" aria-label="กู้คืนตะกร้า">
      <a href="#cart-recover-main" className={styles.skipLink}>
        ข้ามไปยังเนื้อหาหลัก
      </a>
      <div className={styles.shell}>
        <header className={styles.masthead}>
          <div className={styles.brandRow}>
            <span className={styles.crest} aria-hidden="true">
              <CartIcon />
            </span>
            <div className={styles.brandText}>
              <strong>กู้คืนตะกร้าสินค้า</strong>
              <span>Sovereign Apex · Cart Recovery</span>
            </div>
            <span className={styles.badge}>MAGIC LINK</span>
          </div>
          <h1 className={styles.title}>กู้คืนตะกร้าที่ค้างไว้</h1>
          <p className={styles.lede}>
            ระบบจะดึงรายการสินค้าและคูปองส่วนลดที่คุณทิ้งไว้จากลิงก์ใน LINE แล้วให้คุณดำเนินการชำระเงินต่อได้ทันที
            ทุกยอดและส่วนลดอ้างอิงจากเซิร์ฟเวอร์เท่านั้น
          </p>
        </header>

        {viewState === 'LIFF_INIT' && (
          <section className={styles.stateCard} role="status" aria-live="polite" aria-busy="true">
            <div className={styles.ringWrap} aria-hidden="true">
              <div className={styles.spinner} />
            </div>
            <h2>กำลังเริ่มต้นเซสชัน LINE</h2>
            <p>กำลังยืนยันตัวตนกับ LINE LIFF เพื่อกู้คืนตะกร้าของคุณ…</p>
          </section>
        )}

        {viewState === 'LOADING' && (
          <section className={styles.stateCard} role="status" aria-live="polite" aria-busy="true">
            <div className={styles.ringWrap} aria-hidden="true">
              <div className={styles.spinner} />
            </div>
            <h2>กำลังกู้คืนตะกร้า…</h2>
            <p>กำลังดึงรายการสินค้าและคูปอง</p>
          </section>
        )}

        {viewState === 'ERROR' && (
          <section className={styles.stateCard} data-tone="error" role="alert">
            <span className={styles.stateIcon} aria-hidden="true">
              <AlertIcon />
            </span>
            <h2>กู้คืนไม่สำเร็จ</h2>
            <p>{error ?? payload?.message ?? 'ลิงก์กู้คืนอาจหมดอายุหรือรายการสินค้าไม่พร้อม'}</p>
            <div className={styles.stateActions}>
              <button type="button" className={styles.primary} onClick={retry} disabled={busy}>
                <RefreshIcon /> ลองใหม่
              </button>
              <Link className={styles.ghost} href="/cart">
                เลือกซื้อสินค้าต่อ
              </Link>
              <Link className={styles.ghost} href="/storefront">
                กลับหน้าร้าน
              </Link>
            </div>
          </section>
        )}

        {viewState === 'SUCCESS' && payload?.cartSession && (
          <section className={styles.stateCard} data-tone="success" role="status" aria-live="polite">
            <span className={styles.stateIcon} aria-hidden="true">
              <CheckIcon />
            </span>
            <h2>กู้คืนตะกร้าแล้ว</h2>
            <p>{payload.message}</p>
            <div className={styles.recoveryWrap}>
              <Suspense fallback={<p>กำลังแสดงรายละเอียดตะกร้า…</p>}>
                <RecoverySheet session={payload.cartSession} />
              </Suspense>
            </div>
            <div className={styles.stateActions}>
              <Link className={styles.primary} href="/checkout">
                ชำระเงินต่อ
              </Link>
              <Link className={styles.ghost} href="/cart">
                ดูตะกร้าทั้งหมด
              </Link>
            </div>
          </section>
        )}

        {viewState === 'IDLE' && (
          <section className={styles.stateCard} role="status" aria-live="polite">
            <div className={styles.ringWrap} aria-hidden="true">
              <div className={styles.spinner} />
            </div>
            <h2>กำลังเตรียมตะกร้า…</h2>
            <p>โปรดรอสักครู่</p>
          </section>
        )}
      </div>
    </main>
  );
}

// Compatibility aliases
export const CartRecover = CartRecoverExperience;
export const CartRecovery = CartRecoverExperience;
export const LiffCartRecoverPage = CartRecoverExperience;
