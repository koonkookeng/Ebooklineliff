// SSOT Phase 166 — /cart/recover (Abandoned Cart Recovery)
// Thin server entry: metadata + client island + branded fallback.
// Real backend wiring (useAbandonedCartRecovery / recoveryApi) lives in the island.
import { Suspense } from 'react';
import type { Metadata } from 'next';
import CartRecoverExperience from '@/components/cart/CartRecoverExperience';
import styles from '@/components/cart/cart-recover.module.css';

function CartRecoverFallback() {
  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.stateCard} role="status" aria-live="polite" aria-busy="true">
          <div className={styles.brandRow} aria-hidden="true">
            <span className={styles.lineBadge}>LINE</span>
            <span className={styles.bridge}>⇄</span>
            <span className={styles.brandCrest}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
              </svg>
            </span>
          </div>
          <div className={styles.ringWrap} aria-hidden="true">
            <div className={styles.spinner} />
          </div>
          <p className={styles.title}>กำลังกู้คืนตะกร้า…</p>
          <p className={styles.body}>กำลังดึงรายการสินค้าและคูปอง</p>
        </div>
      </div>
    </div>
  );
}

export const metadata: Metadata = {
  title: 'Sovereign Apex — กู้คืนตะกร้า',
  description: 'กู้คืนตะกร้าสินค้าที่ค้างไว้ พร้อมคูปองส่วนลด จากลิงก์ใน LINE',
};

export default function LiffCartRecoverPage() {
  return (
    <Suspense fallback={<CartRecoverFallback />}>
      <CartRecoverExperience />
    </Suspense>
  );
}
