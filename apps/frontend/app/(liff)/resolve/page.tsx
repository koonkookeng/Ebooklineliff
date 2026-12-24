// SSOT Phase 166 — /resolve (Deep Link Resolver)
// Thin server entry: metadata + client island + branded fallback.
// Real backend wiring (resolve/deeplink/attribution) lives in ResolveExperience.
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ResolveExperience } from '../../../components/resolve/ResolveExperience';
import styles from '../../../components/resolve/resolve.module.css';

function ResolveFallback() {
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
          <p className={styles.title}>กำลังเปิดลิงก์...</p>
          <p className={styles.body}>กำลังเตรียมระบบ Deep Link Resolver</p>
        </div>
      </div>
    </div>
  );
}

export const metadata: Metadata = {
  title: 'Sovereign Apex — เปิดลิงก์',
  description: 'ถอดรหัส Deep Link และคง Attribution (enroller / campaign) อย่างปลอดภัยบน Sovereign Apex',
};

export default function LiffResolvePage() {
  return (
    <Suspense fallback={<ResolveFallback />}>
      <ResolveExperience />
    </Suspense>
  );
}