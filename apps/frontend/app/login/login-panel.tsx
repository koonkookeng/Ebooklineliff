'use client';

// SSOT screenshot/2_login/login.md + Phase 131 §6.9 — provider chooser + email OTP.
// Canonical: apps/frontend/app/login/login-panel.tsx
// - LINE / Google navigate top-level through the same-origin BFF (/api/auth/start).
// - Email sends a one-time sign-in link (the backend has no password grant, so
//   the design's password field is intentionally not rendered as a fake).
// - 5 states for the email form: IDLE -> LOADING -> SUCCESS | ERROR (+ retry).
import { useState } from 'react';
import Link from 'next/link';
import styles from './login.module.css';
import { PasswordLoginForm } from './password-login-form';
import type { PersonaId } from '../../lib/persona-routes';
import {
  PERSONA_DEFINITIONS,
  PERSONA_LIST,
  normalizePersona,
  personaHomePath,
  personaLoginPath,
  personaRouteOwner,
  personaSignupPath,
} from '../../lib/personas';

interface LoginPanelProps {
  tenant: string;
  next: string;
  error?: string;
  persona?: PersonaId | string;
  /** True when the user opened /login/client|creator|admin (an explicit
   *  persona choice). Generic /login leaves it false so OAuth/password land on
   *  the frontend matching the authenticated account's role. */
  personaExplicit?: boolean;
}

type EmailState = 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const ERROR_MESSAGES: Record<string, string> = {
  oauth_unavailable: 'ผู้ให้บริการเข้าสู่ระบบนี้ยังไม่พร้อมใช้งาน',
  oauth_failed: 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง',
  oauth_denied: 'คุณยกเลิกการเข้าสู่ระบบ',
  unsupported_provider: 'ไม่รู้จักผู้ให้บริการเข้าสู่ระบบ',
  magic_link_invalid: 'ลิงก์เข้าสู่ระบบไม่ถูกต้องหรือหมดอายุ',
  session_expired: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
  rate_limited: 'พยายามหลายครั้งเกินไป กรุณารอสักครู่',
  forbidden: 'บัญชีนี้ไม่มีสิทธิ์เข้าถึงส่วนนี้ กรุณาเข้าสู่ระบบในบทบาทที่ถูกต้อง',
};

function withQuery(path: string, params: Record<string, string>): string {
  return `${path}?${new URLSearchParams(params).toString()}`;
}

function Crest() {
  return (
    <span className={styles.crest} aria-hidden="true">
      <span className={styles.crestRing} />
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
        <path d="M8.5 12l2.4 2.4 4.6-5" />
      </svg>
    </span>
  );
}

export function LoginPanel({
  tenant,
  next,
  error,
  persona: personaProp = 'CLIENT',
  personaExplicit = true,
}: LoginPanelProps) {
  const persona = normalizePersona(personaProp);
  const personaDef = PERSONA_DEFINITIONS[persona];
  const [email, setEmail] = useState('');
  const [state, setState] = useState<EmailState>('IDLE');
  const [message, setMessage] = useState('');

  const errorMessage = error ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.oauth_failed) : '';

  // OAuth must be a top-level navigation through the same-origin BFF
  // (/api/auth/start sets the state+persona cookies and 307s to the provider).
  // A fetch() cannot complete the redirect — and POSTing to the backend path
  // /api/v1/auth/web/start is rejected by the edge middleware (401).
  function requestOAuthStart(provider: 'line' | 'google'): void {
    const params = new URLSearchParams({ provider, tenant, next });
    if (personaExplicit) params.set('persona', persona);
    window.location.assign(`/api/auth/start?${params.toString()}`);
  }

  async function requestMagicLink(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (state === 'LOADING') return;
    setState('LOADING');
    setMessage('');
    try {
      const res = await fetch('/api/auth/email/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, tenant, next }),
      });
      if (res.status === 429) {
        setState('ERROR');
        setMessage('ขอรหัสบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่');
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setState('ERROR');
        setMessage(
          data.error === 'invalid_email'
            ? 'กรุณากรอกอีเมลให้ถูกต้อง'
            : 'ไม่สามารถส่งลิงก์เข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่',
        );
        return;
      }
      setState('IDLE');
      setMessage('หากอีเมลนี้มีอยู่ในระบบ เราได้ส่งลิงก์เข้าสู่ระบบให้แล้ว กรุณาตรวจสอบกล่องจดหมาย');
    } catch {
      setState('ERROR');
      setMessage('เครือข่ายขัดข้อง กรุณาลองอีกครั้ง');
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.authShell}>
        {/* Left: security highlights + 2FA (desktop split screen) */}
        <section className={styles.brandPane} aria-label="จุดเด่นด้านความปลอดภัย">
          <span className={styles.brandGlow} aria-hidden="true" />
          <span className={styles.brandGrid} aria-hidden="true" />
          <Crest />
          <p className={styles.brandTitle}>Sovereign Apex</p>
          <p className={styles.brandTagline}>
            ระบบเศรษฐกิจดิจิทัลครบวงจร — ร้านค้า E-Book คอร์สเรียน และสังคมการเรียนรู้ ในความปลอดภัยระดับองค์กร
          </p>
          <dl className={styles.brandStats}>
            <div className={styles.brandStat}>
              <span className={styles.statValue}>100%</span>
              <span className={styles.statLabel}>เข้ารหัสข้อมูล (AES-256)</span>
            </div>
            <div className={styles.brandStat}>
              <span className={styles.statValue}>2 ชั้น</span>
              <span className={styles.statLabel}>ยืนยันตัวตน (LINE OAuth + 2FA)</span>
            </div>
            <div className={styles.brandStat}>
              <span className={styles.statValue}>0 บาท</span>
              <span className={styles.statLabel}>ค่า Egress (Zero-Egress R2)</span>
            </div>
          </dl>
          <p className={styles.brandFoot}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="4" y="10" width="16" height="10" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            ความปลอดภัยระดับองค์กร • PDPA • Zero-Egress Storage
          </p>
        </section>

        {/* Right: sign-in form */}
        <section className={styles.formPane} aria-label="แบบฟอร์มเข้าสู่ระบบ">
          <div className={styles.card}>
            <header className={styles.cardHead}>
              <h1 className={styles.title}>
                เข้าสู่ระบบ <span className={styles.titleAccent}>/ {personaDef.name}</span>
              </h1>
              <p className={styles.subtitle}>{personaDef.tagline}</p>
            </header>

            <nav className={styles.personaTabs} aria-label="เลือกประเภทผู้ใช้">
              {PERSONA_LIST.map((item) => (
                <Link
                  key={item.id}
                  href={withQuery(personaLoginPath(item.id), {
                    tenant,
                    // Preserve `next` only when it belongs to that tab's own
                    // frontend — never leak e.g. /admin into a Creator login.
                    ...(next && (personaRouteOwner(next) === null || personaRouteOwner(next) === item.id)
                      ? { next }
                      : {}),
                  })}
                  className={`${styles.personaTab} ${item.id === persona ? styles.personaTabActive : ''}`}
                  aria-current={item.id === persona ? 'page' : undefined}
                >
                  {item.name}
                </Link>
              ))}
            </nav>

            {errorMessage ? (
              <p role="alert" className={styles.alert}>
                {errorMessage}
              </p>
            ) : null}

            <div className={styles.providers}>
              <button
                className={`${styles.button} ${styles.line}`}
                onClick={(e) => {
                  e.preventDefault();
                  requestOAuthStart('line');
                }}
                disabled={state === 'LOADING'}
                aria-label="เข้าสู่ระบบด้วย LINE"
              >
                <span className={styles.badge} aria-hidden="true">
                  LINE
                </span>
                เข้าสู่ระบบด้วย LINE
              </button>
              <button
                className={`${styles.button} ${styles.google}`}
                onClick={(e) => {
                  e.preventDefault();
                  requestOAuthStart('google');
                }}
                disabled={state === 'LOADING'}
                aria-label="เข้าสู่ระบบด้วย Google"
              >
                <span className={styles.badge} aria-hidden="true">
                  G
                </span>
                เข้าสู่ระบบด้วย Google
              </button>
            </div>

            <div className={styles.divider}>หรือเข้าสู่ระบบด้วยอีเมลและรหัสผ่าน</div>

            <PasswordLoginForm
              persona={personaExplicit ? persona : undefined}
              tenant={tenant}
              next={next}
              email={email}
              onEmailChange={setEmail}
            />

            <div className={styles.divider}>หรือใช้ลิงก์ OTP ทางอีเมล (ไม่ต้องใช้รหัสผ่าน)</div>

            <form className={styles.form} onSubmit={requestMagicLink} noValidate>
              <label className={styles.label} htmlFor="login-email">
                อีเมล
              </label>
              <input
                id="login-email"
                className={styles.input}
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={state === 'LOADING' || state === 'SUCCESS'}
              />
              <p className={styles.inputHint}>เราจะส่งลิงก์เข้าสู่ระบบแบบใช้ครั้งเดียวให้คุณ (ไม่มีรหัสผ่าน)</p>
              <button
                className={`${styles.button} ${styles.primary} ${styles.submit}`}
                type="submit"
                disabled={state === 'LOADING' || state === 'SUCCESS' || email.trim().length === 0}
              >
                {state === 'LOADING' ? 'กำลังส่ง…' : state === 'SUCCESS' ? 'ส่งลิงก์แล้ว' : 'ส่งลิงก์เข้าสู่ระบบ'}
              </button>
            </form>

            {message ? (
              <p role="status" className={state === 'ERROR' ? styles.error : styles.success}>
                {message}
              </p>
            ) : null}

            <div className={styles.quickRow}>
              <a className={styles.quickLink} href={withQuery('/auth/qr-login', { tenant, next })}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1" />
                </svg>
                สแกน QR Code เข้าสู่ระบบ
              </a>
              <a className={styles.quickLink} href="/support">
                ต้องการความช่วยเหลือ?
              </a>
            </div>

            <p className={styles.signupCta}>
              ยังไม่มีบัญชี {personaDef.name}?{' '}
              <Link href={withQuery(personaSignupPath(persona), { tenant })}>
                สมัครสมาชิก {personaDef.name}
              </Link>
            </p>

            <footer className={styles.footer}>
              <p className={styles.note}>
                เปิดหน้านี้ภายในแอป LINE? ระบบจะยืนยันตัวตนให้อัตโนมัติผ่าน LINE Mini App
              </p>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}

export default LoginPanel;
