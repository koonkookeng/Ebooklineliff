// SSOT screenshot/allpage.md page 17 (/share/preview) + Phase 026 viral share preview.
// Canonical: apps/frontend/app/(liff)/share/preview/page.tsx
// Thin server entry + client island. Real backend wiring lives in SharePreviewLanding
// (share preview API + affiliate attribution persistence). No fake data.

import { Suspense } from 'react';
import { SharePreviewLanding } from '../../../../components/share/SharePreviewLanding';
import styles from '../../../../components/share/share-preview.module.css';

function SharePreviewFallback() {
  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.stateCard} role="status" aria-live="polite" aria-busy="true">
          <div className={styles.stateIcon} aria-hidden="true">
            <span className={styles.spinner} />
          </div>
          <p className={styles.stateTitle}>กำลังเปิดตัวอย่างที่เพื่อนแชร์มา...</p>
          <p className={styles.stateBody}>กำลังเตรียมหน้าตรวจทานลิงก์แชร์ (Share Preview)</p>
        </div>
      </div>
    </div>
  );
}

export default function SharePreviewPage() {
  return (
    <Suspense fallback={<SharePreviewFallback />}>
      <SharePreviewLanding />
    </Suspense>
  );
}
