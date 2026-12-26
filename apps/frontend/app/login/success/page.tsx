// SSOT Phase 131 §6.10 + screenshot/2_login/login.md — post-login confirmation.
// Canonical: apps/frontend/app/login/success/page.tsx
// - Server-rendered profile; the countdown/progress bar is a client island.
// - Never renders the session token: only its storage/verification metadata.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ACCESS_MAX_AGE_SEC, REFRESH_MAX_AGE_SEC, SESSION_COOKIE, SESSION_COOKIE_PLAIN, backendBaseUrl } from '../../../lib/auth-cookies';
import { PERSONA_DEFINITIONS, personaForRole, personaHomePath } from '../../../lib/personas';
import { SuccessRedirect } from './success-redirect';
import styles from '../login.module.css';

export const metadata = {
  title: 'เข้าสู่ระบบสำเร็จ',
  robots: { index: false, follow: false },
};

interface Profile {
  displayName?: string;
  email?: string | null;
  role?: string | null;
}

async function loadProfile(token: string): Promise<Profile | null> {
  try {
    const res = await fetch(`${backendBaseUrl()}/api/v1/auth/web/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: Profile };
    return data.user ?? null;
  } catch {
    return null;
  }
}

/** Keep the account recognisable without printing the full address. */
function maskEmail(email: string | null | undefined): string {
  if (!email) return '••••••';
  const [name, domain] = email.split('@');
  if (!domain) return '••••••';
  return `${name.slice(0, 2)}•••@${domain}`;
}

function tokenLifetime(seconds: number): string {
  if (seconds >= 86400) return `${Math.round(seconds / 86400)} วัน`;
  return `${Math.round(seconds / 60)} นาที`;
}

export default async function LoginSuccessPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value ?? cookieStore.get(SESSION_COOKIE_PLAIN)?.value;
  if (!token) redirect('/login');

  const profile = await loadProfile(token);
  // Same role -> persona separation as LIFF/QR/web callbacks: each account
  // continues into its own frontend (CLIENT / CREATOR / ADMIN HQ).
  const persona = personaForRole(profile?.role) ?? 'CLIENT';
  const destination = personaHomePath(persona);
  const personaLabel = PERSONA_DEFINITIONS[persona].name;

  return (
    <main className={styles.page}>
      <div className={styles.successCard}>
        <div className={styles.successTop}>
          <span className={styles.successBadge}>Sovereign Apex Ecosystem</span>
          <div className={styles.checkRing} aria-hidden="true">
            <span className={styles.checkMark}>✓</span>
          </div>
          <h1 className={styles.successTitle}>ยืนยันตัวตนสำเร็จ</h1>
          <p className={styles.successSub}>
            {profile?.displayName
              ? `ยินดีต้อนรับกลับมา ${profile.displayName}`
              : 'เซสชันของคุณพร้อมใช้งานบนอุปกรณ์นี้แล้ว'}
          </p>
        </div>

        <dl className={styles.detailGrid}>
          <div className={styles.detailRow}>
            <dt className={styles.detailKey}>บัญชี</dt>
            <dd className={`${styles.detailValue} ${styles.masked}`}>{maskEmail(profile?.email)}</dd>
          </div>
          <div className={styles.detailRow}>
            <dt className={styles.detailKey}>สถานะเซสชัน</dt>
            <dd className={styles.detailValue}>HttpOnly cookie • verified</dd>
          </div>
          <div className={styles.detailRow}>
            <dt className={styles.detailKey}>อายุ token</dt>
            <dd className={styles.detailValue}>
              {tokenLifetime(ACCESS_MAX_AGE_SEC)} • refresh {tokenLifetime(REFRESH_MAX_AGE_SEC)}
            </dd>
          </div>
          <div className={styles.detailRow}>
            <dt className={styles.detailKey}>สิทธิ์การใช้งาน</dt>
            <dd className={styles.detailValue}>{profile?.role ?? 'MEMBER'}</dd>
          </div>
        </dl>

        <SuccessRedirect destination={destination} personaLabel={personaLabel} />

        <div className={styles.toast} role="status">
          <span className={styles.toastIcon} aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>เข้าสู่ระบบสำเร็จ / Login Success</strong>
            <small>เซสชันถูกยืนยันและเข้ารหัสเรียบร้อยแล้ว</small>
          </div>
        </div>
      </div>
    </main>
  );
}
