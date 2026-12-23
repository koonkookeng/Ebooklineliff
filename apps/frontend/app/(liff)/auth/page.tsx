// SSOT Phase 006 §2.1/§6 + screenshot/3_lineoauth/lineoauth.md
// Canonical: apps/frontend/app/(liff)/auth/page.tsx
// - Branded `liff-splash` fallback (no white screen) while the client handshake
//   resolves; the real status card renders underneath via Suspense.
import { Suspense } from 'react';
import { headers } from 'next/headers';
import { LineAuthFlow } from '../../../components/auth/LineAuthFlow';
import styles from '../../../components/auth/line-auth.module.css';

function AuthSkeleton({ brand }: { brand: string }) {
  return (
    <div className={`liff-splash ${styles.card}`} role="status" aria-live="polite" aria-busy="true">
      <div className={styles.providerRow}>
        <span className={styles.lineBadge} aria-hidden="true">
          LINE
        </span>
        <span className={styles.bridge} aria-hidden="true">
          ⇄
        </span>
        <span className={styles.brandCrest} aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
          </svg>
        </span>
      </div>
      <div className={styles.ringWrap}>
        <svg className={styles.ring} viewBox="0 0 120 120" aria-hidden="true">
          <circle className={styles.ringTrack} cx="60" cy="60" r="52" />
          <circle
            className={styles.ringProgress}
            cx="60"
            cy="60"
            r="52"
            strokeDasharray={2 * Math.PI * 52}
            strokeDashoffset={(2 * Math.PI * 52) / 2}
          />
        </svg>
        <span className={styles.ringValue} aria-hidden="true">
          50%
        </span>
      </div>
      <p className={styles.title}>กำลังโหลดระบบ LINE Mini App…</p>
      <p className={styles.subtitle}>{brand} • ตรวจสอบ Token ความปลอดภัยกับ LINE Platform</p>
      <div className={styles.actions}>
        <a className={styles.ghost} href="/login">
          เข้าสู่ระบบด้วยอีเมล / OTP
        </a>
      </div>
    </div>
  );
}

export default async function LiffAuthSplashPage({
  searchParams,
}: {
  searchParams?: Promise<{ tenant?: string }>;
}) {
  const resolvedParams = (await searchParams) ?? {};
  const headerStore = await headers();
  const tenant = resolvedParams.tenant ?? headerStore.get('x-tenant') ?? 'default';
  const primary = headerStore.get('x-primary-color') ?? '#16a34a';
  const brand = headerStore.get('x-brand-name') ?? tenant;
  const liffId = headerStore.get('x-liff-id') ?? process.env.NEXT_PUBLIC_DEFAULT_LIFF_ID ?? 'default-liff-id';

  return (
    <main
      className={styles.page}
      aria-label="LINE authentication"
      style={{ ['--primary-color' as string]: primary }}
    >
      <Suspense fallback={<AuthSkeleton brand={brand} />}>
        <LineAuthFlow liffId={liffId} tenant={tenant} />
      </Suspense>
    </main>
  );
}
