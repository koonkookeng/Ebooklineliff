// SSOT Phase 007 §6.1 + screenshot/4_qrlogin + allpage.md หน้า 4/92
// Canonical: apps/frontend/app/(web)/auth/qr-login/page.tsx
// - Desktop: split QR card | 3-step instructions + email fallback.
// - Tablet: centred QR card. Mobile: approval shell (a phone cannot scan its
//   own screen) with the /scan-login and instant sign-in shortcuts.
import { headers } from 'next/headers';
import { DesktopQrLogin } from '../../../../components/auth/desktop-qr-login';
import styles from '../../../../components/auth/qr-login.module.css';

function Crest() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
        <path d="M8.5 12l2.4 2.4 4.6-5" />
      </svg>
    </span>
  );
}

export default async function QrLoginPage() {
  const headerStore = await headers();
  const tenantId = headerStore.get('x-tenant-id') ?? 'default';

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/">
          <Crest />
          Sovereign Apex
          <span className={styles.region}>TH</span>
        </a>
        <span className={styles.shellBadge}>Web Portal · QR Login</span>
      </header>

      <div className={styles.shell}>
        <section className={styles.qrPane} aria-label="QR code">
          <DesktopQrLogin tenantId={tenantId} />
        </section>

        <section className={styles.stepsPane} aria-labelledby="qr-login-title">
          <h1 id="qr-login-title" className={styles.title}>
            ล็อกอินด้วย QR จากมือถือ
          </h1>
          <p className={styles.subtitle}>Cross-Device QR Login</p>

          <ol className={styles.steps}>
            <li>
              <span className={styles.stepNo} aria-hidden="true">
                1
              </span>
              <span className={styles.stepText}>
                <strong>เปิด LINE Mini App หรือเว็บมือถือ</strong>
                <small>Open LINE Mini App or mobile web</small>
              </span>
            </li>
            <li>
              <span className={styles.stepNo} aria-hidden="true">
                2
              </span>
              <span className={styles.stepText}>
                <strong>ไปที่หน้า /scan-login</strong>
                <small>Navigate to /scan-login on your phone</small>
              </span>
            </li>
            <li>
              <span className={styles.stepNo} aria-hidden="true">
                3
              </span>
              <span className={styles.stepText}>
                <strong>สแกน QR เพื่ออนุมัติเข้าสู่ระบบ</strong>
                <small>Scan to approve and authenticate instantly</small>
              </span>
            </li>
          </ol>

          <a className={styles.secondary} href="/login">
            เข้าสู่ระบบด้วยอีเมล / OTP
          </a>
          <p className={styles.secure}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="4" y="10" width="16" height="10" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            เข้ารหัสแบบ End-to-End Encryption
          </p>

          <div className={styles.mobileCta}>
            <p className={styles.mobileHint}>เข้าสู่ระบบ QR บนคอมพิวเตอร์? เปิดกล้องสแกนจากมือถือเครื่องนี้</p>
            <a className={styles.primary} href="/scan-login">
              เปิดกล้องสแกน /scan-login
            </a>
            <a className={styles.secondary} href="/login">
              เข้าสู่ระบบทันทีด้วยบัญชีนี้
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
