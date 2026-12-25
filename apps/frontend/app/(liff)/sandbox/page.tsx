// SSOT Phase 035 Task 4 + screenshot/8_sandbox/sandbox.md (allpage page 8/92).
// Canonical: apps/frontend/app/(liff)/sandbox/page.tsx
// - Server-side guard: the review sandbox is open outside production, and in
//   production only with NEXT_PUBLIC_ENABLE_REVIEW_SANDBOX === 'true' or an
//   allowed role (PLATFORM_EXEC_OPS / SYSTEM_OPERATOR_SUPPORT). Otherwise a
//   friendly denied card renders instead of the workbench.
// - The client workbench gathers evidence (first-paint, requestedScopes, heap)
//   and posts it to /api/v1/line-sandbox/run-audit; ?audit=1 auto-runs it. Its
//   SandboxInspector shows the grade parsed from LineReviewAuditSummarySchema
//   as READY / NOT READY.
// - Suspense keeps the search-param driven workbench inside the QA shell.
import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, SESSION_COOKIE_PLAIN, backendBaseUrl } from '../../../lib/auth-cookies';
import { SandboxWorkbench } from '../../../components/sandbox/SandboxWorkbench';
import styles from '../../../components/sandbox/sandbox.module.css';

export const metadata = {
  title: 'LINE Review Sandbox',
  robots: { index: false, follow: false },
};

/** Roles allowed to open the review sandbox in production without the flag. */
const REVIEW_SANDBOX_ROLES = ['PLATFORM_EXEC_OPS', 'SYSTEM_OPERATOR_SUPPORT'] as const;

function reviewSandboxFlagEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_REVIEW_SANDBOX === 'true';
}

async function readSessionRole(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? store.get(SESSION_COOKIE_PLAIN)?.value;
  if (!token) return null;
  try {
    const res = await fetch(`${backendBaseUrl()}/api/v1/auth/web/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: { role?: string | null } };
    return data.user?.role ?? null;
  } catch {
    // Backend unreachable: fail closed in production.
    return null;
  }
}

async function canUseReviewSandbox(): Promise<boolean> {
  if (process.env.NODE_ENV !== 'production') return true;
  if (reviewSandboxFlagEnabled()) return true;
  const role = await readSessionRole();
  return role !== null && (REVIEW_SANDBOX_ROLES as readonly string[]).includes(role);
}

function SandboxDenied() {
  return (
    <main className={styles.deniedPage}>
      <section className={styles.deniedCard} aria-labelledby="sandbox-denied-title">
        <span className={styles.deniedBadge}>SANDBOX • RESTRICTED</span>
        <div className={styles.deniedIcon} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" focusable="false">
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            <path d="M12 15v2" />
          </svg>
        </div>
        <h1 id="sandbox-denied-title" className={styles.deniedTitle}>
          โหมดทดสอบถูกปิดในสภาพแวดล้อมนี้
        </h1>
        <p className={styles.deniedText}>
          หน้านี้ใช้สำหรับทีม QA และ LINE Review เท่านั้น ใน production ต้องเปิดด้วย
          <code> NEXT_PUBLIC_ENABLE_REVIEW_SANDBOX=true </code>
          หรือเข้าด้วยบัญชีที่มีสิทธิ์ดังต่อไปนี้
        </p>
        <ul className={styles.deniedRoles}>
          {REVIEW_SANDBOX_ROLES.map((role) => (
            <li key={role}>{role}</li>
          ))}
        </ul>
        <a className={styles.deniedLink} href="/">
          กลับหน้าหลัก
        </a>
      </section>
    </main>
  );
}

export default async function LiffSandboxPage() {
  const allowed = await canUseReviewSandbox();
  if (!allowed) return <SandboxDenied />;
  return (
    <Suspense
      fallback={
        <main className={styles.page} aria-busy="true">
          <p className={styles.stateText}>กำลังโหลด sandbox…</p>
        </main>
      }
    >
      <SandboxWorkbench />
    </Suspense>
  );
}
