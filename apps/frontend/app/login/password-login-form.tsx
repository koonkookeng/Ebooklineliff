'use client';

// Persona password sign-in form (email + password).
// Kept as a separate island so the legacy magic-link panel stays password-free
// for the Phase 166 auth contract while still offering a real password grant.
import { useState } from 'react';
import styles from './login.module.css';
import type { PersonaId } from '../../lib/persona-routes';
import { personaHomePath } from '../../lib/personas';

interface PasswordLoginFormProps {
  /** Undefined on generic /login so the backend derives the persona from the
   *  authenticated account's role instead of forcing the client frontend. */
  persona?: PersonaId;
  tenant: string;
  next: string;
  email?: string;
  onEmailChange?: (email: string) => void;
}

type LoginState = 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  forbidden: 'บัญชีนี้ไม่มีสิทธิ์เข้าสู่ส่วนนี้ กรุณาใช้หน้าล็อกอินของบทบาทที่ถูกต้อง',
  invalid_input: 'กรุณากรอกอีเมลและรหัสผ่านให้ถูกต้อง',
  login_unavailable: 'ระบบเข้าสู่ระบบไม่พร้อมใช้งานชั่วคราว',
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

export function PasswordLoginForm({ persona, tenant, next, email: emailProp, onEmailChange }: PasswordLoginFormProps) {
  const formKey = persona ?? 'generic';
  const [email, setEmail] = useState(emailProp ?? '');
  const [password, setPassword] = useState('');
  const [state, setState] = useState<LoginState>('IDLE');
  const [message, setMessage] = useState('');
  const [traceId, setTraceId] = useState('');

  async function submit(): Promise<void> {
    if (state === 'LOADING' || state === 'SUCCESS') return;
    if (!email.trim() || !password) {
      setState('ERROR');
      setMessage('กรุณากรอกอีเมลและรหัสผ่าน');
      setTraceId(createTraceId());
      return;
    }
    setState('LOADING');
    setMessage('');
    setTraceId('');
    try {
      const res = await fetch('/api/auth/password/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(persona ? { persona } : {}),
          email,
          password,
          tenant,
          next,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        next?: string;
        error?: string;
      };
      if (res.ok && payload.ok) {
        setState('SUCCESS');
        setMessage('เข้าสู่ระบบสำเร็จ กำลังพาไปยังพื้นที่ทำงานของคุณ…');
        window.location.assign(
          payload.next || next || (persona ? personaHomePath(persona) : '/storefront'),
        );
        return;
      }
      setState('ERROR');
      setMessage(ERROR_MESSAGES[payload.error ?? ''] ?? ERROR_MESSAGES.login_unavailable);
      setTraceId(createTraceId());
    } catch {
      setState('ERROR');
      setMessage('เครือข่ายขัดข้อง กรุณาลองอีกครั้ง');
      setTraceId(createTraceId());
    }
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      noValidate
      aria-label="เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน"
    >
      <label className={styles.label} htmlFor={`login-password-email-${formKey}`}>
        อีเมล
      </label>
      <input
        id={`login-password-email-${formKey}`}
        className={styles.input}
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          onEmailChange?.(event.target.value);
        }}
        disabled={state === 'LOADING' || state === 'SUCCESS'}
      />
      <label className={styles.label} htmlFor={`login-password-${formKey}`}>
        รหัสผ่าน
      </label>
      <input
        id={`login-password-${formKey}`}
        className={styles.input}
        type="password"
        name="password"
        autoComplete="current-password"
        required
        placeholder="อย่างน้อย 8 ตัวอักษร"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={state === 'LOADING' || state === 'SUCCESS'}
      />
      <button
        className={`${styles.button} ${styles.primary} ${styles.submit}`}
        type="submit"
        disabled={state === 'LOADING' || state === 'SUCCESS' || email.trim().length === 0 || password.length === 0}
      >
        {state === 'LOADING' ? 'กำลังตรวจสอบ…' : state === 'SUCCESS' ? 'เข้าสู่ระบบแล้ว' : 'เข้าสู่ระบบด้วยรหัสผ่าน'}
      </button>
      {message ? (
        <p role={state === 'ERROR' ? 'alert' : 'status'} className={state === 'ERROR' ? styles.error : styles.success}>
          {message}
        </p>
      ) : null}
      {state === 'ERROR' && traceId ? (
        <div className={styles.retryRow}>
          <span className={styles.trace}>traceId: {traceId}</span>
          <button type="button" className={styles.quickLink} onClick={() => void submit()}>
            ลองอีกครั้ง
          </button>
        </div>
      ) : null}
    </form>
  );
}
