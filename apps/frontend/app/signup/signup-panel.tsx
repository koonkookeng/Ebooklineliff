'use client';

// Persona-isolated signup form (Client / Creator / Admin).
// - 5 mandatory states: IDLE -> LOADING -> SUCCESS | ERROR with traceId retry.
// - Posts to the same-origin BFF; tokens never reach client code (HttpOnly).
// - Admin signup additionally requires an invite code (server-validated).
import { useState } from 'react';
import Link from 'next/link';
import styles from '../login/login.module.css';
import type { PersonaId } from '../../lib/persona-routes';
import { PERSONA_DEFINITIONS, PERSONA_LIST, personaHomePath, personaLoginPath } from '../../lib/personas';

type SignupState = 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const ERROR_MESSAGES: Record<string, string> = {
  email_taken: 'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือใช้อีเมลอื่น',
  invite_invalid: 'รหัสเชิญผู้ดูแลไม่ถูกต้องหรือไม่ได้เปิดใช้งาน',
  invalid_input: 'ข้อมูลไม่ครบถ้วนหรือรหัสผ่านสั้นกว่า 8 ตัวอักษร',
  signup_unavailable: 'ระบบสมัครสมาชิกไม่พร้อมใช้งานชั่วคราว',
};

function createTraceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `trace-${Date.now().toString(36)}`;
}

interface SignupPanelProps {
  persona: PersonaId;
  tenant: string;
  next: string;
  error?: string;
}

export function SignupPanel({ persona, tenant, next, error }: SignupPanelProps) {
  const def = PERSONA_DEFINITIONS[persona];
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [state, setState] = useState<SignupState>('IDLE');
  const [message, setMessage] = useState(error ? ERROR_MESSAGES[error] ?? 'สมัครสมาชิกไม่สำเร็จ' : '');
  const [traceId, setTraceId] = useState('');
  const [redirectTo, setRedirectTo] = useState(personaHomePath(persona));

  async function submit(): Promise<void> {
    if (state === 'LOADING' || state === 'SUCCESS') return;
    if (!displayName.trim() || !email.trim() || password.length < 8) {
      setState('ERROR');
      setMessage('กรุณากรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 8 ตัวอักษร');
      setTraceId(createTraceId());
      return;
    }
    if (password !== confirmPassword) {
      setState('ERROR');
      setMessage('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      setTraceId(createTraceId());
      return;
    }
    if (persona === 'ADMIN' && !inviteCode.trim()) {
      setState('ERROR');
      setMessage('กรุณากรอกรหัสเชิญผู้ดูแล (Admin invite code)');
      setTraceId(createTraceId());
      return;
    }
    setState('LOADING');
    setMessage('');
    setTraceId('');
    try {
      const res = await fetch('/api/auth/password/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          persona,
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          tenant,
          inviteCode: persona === 'ADMIN' ? inviteCode.trim() : undefined,
          next,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        next?: string;
        error?: string;
      };
      if (res.ok && payload.ok) {
        const destination = payload.next || next || personaHomePath(persona);
        setRedirectTo(destination);
        setState('SUCCESS');
        setMessage('สร้างบัญชีสำเร็จ กำลังพาไปยังพื้นที่ทำงานของคุณ…');
        window.setTimeout(() => window.location.assign(destination), 700);
        return;
      }
      setState('ERROR');
      setMessage(ERROR_MESSAGES[payload.error ?? ''] ?? ERROR_MESSAGES.signup_unavailable);
      setTraceId(createTraceId());
    } catch {
      setState('ERROR');
      setMessage('เครือข่ายขัดข้อง กรุณาลองอีกครั้ง');
      setTraceId(createTraceId());
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.authShell}>
        <section className={styles.brandPane} aria-label={`สมัครสมาชิก ${def.name}`}>
          <span className={styles.brandGlow} aria-hidden="true" />
          <span className={styles.brandGrid} aria-hidden="true" />
          <span className={styles.crest} aria-hidden="true">
            <span className={styles.crestRing} />
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
              <path d="M8.5 12l2.4 2.4 4.6-5" />
            </svg>
          </span>
          <p className={styles.brandTitle}>Sovereign Apex · {def.name}</p>
          <p className={styles.brandTagline}>{def.tagline}</p>
          <dl className={styles.brandStats}>
            <div className={styles.brandStat}>
              <span className={styles.statValue}>{def.nameTh}</span>
              <span className={styles.statLabel}>พื้นที่เฉพาะบทบาท</span>
            </div>
            <div className={styles.brandStat}>
              <span className={styles.statValue}>RBAC</span>
              <span className={styles.statLabel}>กำกับสิทธิ์ตามบทบาท</span>
            </div>
            <div className={styles.brandStat}>
              <span className={styles.statValue}>PDPA</span>
              <span className={styles.statLabel}>คุ้มครองข้อมูลส่วนบุคคล</span>
            </div>
          </dl>
        </section>

        <section className={styles.formPane} aria-label={`แบบฟอร์มสมัครสมาชิก ${def.name}`}>
          <div className={styles.card}>
            <header className={styles.cardHead}>
              <h1 className={styles.title}>
                สมัครสมาชิก <span className={styles.titleAccent}>/ {def.name}</span>
              </h1>
              <p className={styles.subtitle}>{def.tagline}</p>
            </header>

            <nav className={styles.personaTabs} aria-label="เลือกประเภทผู้ใช้">
              {PERSONA_LIST.map((item) => (
                <Link
                  key={item.id}
                  href={`/signup/${item.id.toLowerCase()}?tenant=${encodeURIComponent(tenant)}`}
                  className={`${styles.personaTab} ${item.id === persona ? styles.personaTabActive : ''}`}
                  aria-current={item.id === persona ? 'page' : undefined}
                >
                  {item.name}
                </Link>
              ))}
            </nav>

            <div className={styles.providers}>
              {(['line', 'google'] as const).map((provider) => (
                <button
                  key={provider}
                  type="button"
                  className={`${styles.button} ${provider === 'line' ? styles.line : styles.google}`}
                  onClick={() => {
                    const params = new URLSearchParams({
                      provider,
                      tenant,
                      persona,
                      next: next && next !== '/' ? next : personaHomePath(persona),
                    });
                    window.location.assign(`/api/auth/start?${params.toString()}`);
                  }}
                  aria-label={`สมัครด้วย ${provider === 'line' ? 'LINE' : 'Google'}`}
                >
                  <span className={styles.badge} aria-hidden="true">
                    {provider === 'line' ? 'LINE' : 'G'}
                  </span>
                  สมัครด้วย {provider === 'line' ? 'LINE' : 'Google'}
                </button>
              ))}
            </div>
            <div className={styles.divider}>หรือสมัครด้วยอีเมลและรหัสผ่าน</div>
            {persona === 'ADMIN' ? (
              <p className={styles.inputHint}>
                หมายเหตุ: การเข้าสู่ระบบผู้ดูแลด้วย Google/LINE ใช้ได้เฉพาะบัญชีที่มีสิทธิ์ผู้ดูแลอยู่แล้ว ส่วนการสมัครผู้ดูแลใหม่ต้องใช้รหัสเชิญด้านล่าง
              </p>
            ) : null}

            {message ? (
              <p
                role={state === 'ERROR' ? 'alert' : 'status'}
                className={state === 'ERROR' ? styles.error : styles.success}
              >
                {message}
              </p>
            ) : null}

            {state === 'SUCCESS' ? (
              <div className={styles.retryRow}>
                <Link className={`${styles.button} ${styles.primary}`} href={redirectTo}>
                  ไปยังพื้นที่ทำงาน
                </Link>
                <span className={styles.trace}>traceId: {traceId || 'ok'}</span>
              </div>
            ) : (
              <form
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
                noValidate
              >
                <label className={styles.label} htmlFor={`signup-name-${persona}`}>
                  ชื่อที่แสดง
                </label>
                <input
                  id={`signup-name-${persona}`}
                  className={styles.input}
                  type="text"
                  name="displayName"
                  autoComplete="name"
                  required
                  placeholder={persona === 'CREATOR' ? 'ชื่อร้านหรือชื่อผู้สร้าง' : persona === 'ADMIN' ? 'ชื่อผู้ดูแล' : 'ชื่อของคุณ'}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  disabled={state === 'LOADING'}
                />

                <label className={styles.label} htmlFor={`signup-email-${persona}`}>
                  อีเมล
                </label>
                <input
                  id={`signup-email-${persona}`}
                  className={styles.input}
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={state === 'LOADING'}
                />

                <label className={styles.label} htmlFor={`signup-password-${persona}`}>
                  รหัสผ่าน
                </label>
                <input
                  id={`signup-password-${persona}`}
                  className={styles.input}
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="อย่างน้อย 8 ตัวอักษร"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={state === 'LOADING'}
                />

                <label className={styles.label} htmlFor={`signup-confirm-${persona}`}>
                  ยืนยันรหัสผ่าน
                </label>
                <input
                  id={`signup-confirm-${persona}`}
                  className={styles.input}
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  disabled={state === 'LOADING'}
                />

                {persona === 'ADMIN' ? (
                  <>
                    <label className={styles.label} htmlFor={`signup-invite-${persona}`}>
                      รหัสเชิญผู้ดูแล (Admin invite code)
                    </label>
                    <input
                      id={`signup-invite-${persona}`}
                      className={styles.input}
                      type="text"
                      name="inviteCode"
                      autoComplete="off"
                      required
                      placeholder="ADMIN-XXXX"
                      value={inviteCode}
                      onChange={(event) => setInviteCode(event.target.value)}
                      disabled={state === 'LOADING'}
                    />
                    <p className={styles.inputHint}>
                      การสมัคร ADMIN ต้องมีรหัสเชิญที่ตั้งค่าไว้ฝั่งเซิร์ฟเวอร์ (ค่าเริ่มต้นสำหรับเดโม: ADMIN-DEMO-2026)
                    </p>
                  </>
                ) : null}

                <input type="hidden" name="tenant" value={tenant} />

                <button
                  className={`${styles.button} ${styles.primary} ${styles.submit}`}
                  type="submit"
                  disabled={
                    state === 'LOADING' ||
                    displayName.trim().length === 0 ||
                    email.trim().length === 0 ||
                    password.length < 8 ||
                    confirmPassword.length === 0
                  }
                >
                  {state === 'LOADING' ? 'กำลังสร้างบัญชี…' : `สมัครสมาชิก ${def.name}`}
                </button>
                {state === 'ERROR' && traceId ? (
                  <div className={styles.retryRow}>
                    <span className={styles.trace}>traceId: {traceId}</span>
                    <button type="button" className={styles.quickLink} onClick={() => void submit()}>
                      ลองอีกครั้ง
                    </button>
                  </div>
                ) : null}
              </form>
            )}

            <div className={styles.quickRow}>
              <Link className={styles.quickLink} href={personaLoginPath(persona)}>
                มีบัญชีแล้ว? เข้าสู่ระบบ {def.name}
              </Link>
              <Link className={styles.quickLink} href="/login">
                ดูตัวเลือกเข้าสู่ระบบทั้งหมด
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
