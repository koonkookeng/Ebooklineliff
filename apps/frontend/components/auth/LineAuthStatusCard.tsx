'use client';

// SSOT screenshot/3_lineoauth/lineoauth.md + design.md §2.2 (5 states).
// Canonical: apps/frontend/components/auth/LineAuthStatusCard.tsx
// - Presentational handshake card shared by desktop/tablet/mobile: emerald
//   progress ring, masked LINE profile, tenant, security checklist, PDPA link.
// - Never renders tokens or the full LINE user id.
import type { LineAuthProfile, LineAuthStatus } from '../../hooks/useLineAuthAndFriendship';
import styles from './line-auth.module.css';

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const PERCENT: Record<LineAuthStatus, number> = {
  LIFF_INIT: 25,
  IDLE: 40,
  LOADING: 70,
  SUCCESS: 100,
  ERROR: 100,
};

function maskUserId(userId: string | null): string {
  if (!userId) return 'line:••••';
  return `line:••••${userId.slice(-4)}`;
}

function maskName(displayName: string | null): string | null {
  if (!displayName) return null;
  return `${displayName.slice(0, 3)}••••`;
}

export interface LineAuthStatusCardProps {
  status: LineAuthStatus;
  isFriend: boolean | null;
  error: string | null;
  tenant: string;
  profile: LineAuthProfile;
  onRetry: () => void;
}

export function LineAuthStatusCard({ status, isFriend, error, tenant, profile, onRetry }: LineAuthStatusCardProps) {
  const percent = PERCENT[status];
  const tone = status === 'ERROR' ? 'error' : 'default';
  const busy = status === 'LIFF_INIT' || status === 'LOADING';
  const canRetry = status === 'ERROR' || status === 'IDLE';

  const title =
    status === 'SUCCESS'
      ? 'ยืนยันตัวตนสำเร็จ'
      : status === 'ERROR'
        ? isFriend === false
          ? 'เพิ่มเพื่อน LINE OA เพื่อดำเนินการต่อ'
          : 'ยืนยันไม่สำเร็จ'
        : status === 'IDLE'
          ? 'พร้อมยืนยันตัวตน'
          : status === 'LOADING'
            ? 'กำลังยืนยันตัวตนผ่าน LINE…'
            : 'กำลังเชื่อมต่อ LINE…';

  const subtitle =
    status === 'SUCCESS'
      ? 'สิทธิ์ของคุณพร้อมใช้งาน กำลังพากลับไปยังหน้าหลัก…'
      : status === 'ERROR'
        ? (error ?? 'กรุณาลองอีกครั้ง หรือเข้าสู่ระบบด้วยอีเมล / OTP')
        : status === 'IDLE'
          ? 'กดดำเนินการต่อเพื่อตรวจสอบสิทธิ์อีกครั้ง'
          : 'ตรวจสอบ Token ความปลอดภัยกับ LINE Platform';

  const checklist: Array<{ label: string; state: 'DONE' | 'WAIT' | 'LINK'; href?: string }> = [
    { label: 'เชื่อมต่อ LINE Account', state: status !== 'LIFF_INIT' ? 'DONE' : 'WAIT' },
    { label: 'ตรวจสอบสิทธิ์ Tenant', state: status === 'SUCCESS' || status === 'ERROR' ? 'DONE' : 'WAIT' },
    { label: 'เข้ารหัสข้อมูล (AES-256)', state: 'DONE' },
    { label: 'นโยบายความเป็นส่วนตัว PDPA', state: 'LINK', href: '/consent' },
  ];

  const maskedName = maskName(profile.displayName);

  return (
    <section
      className={styles.card}
      aria-live="polite"
      aria-busy={busy}
      aria-label="สถานะการยืนยันตัวตน LINE"
    >
      <div className={styles.providerRow}>
        <span className={styles.lineBadge} aria-hidden="true">
          LINE
        </span>
        <span className={styles.bridge} aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
        <span className={styles.brandCrest} aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
            <path d="M8.5 12l2.4 2.4 4.6-5" />
          </svg>
        </span>
      </div>
      <p className={styles.providerCaption}>เชื่อมต่อบัญชี LINE กับ Sovereign Apex</p>

      <div className={styles.ringWrap}>
        <svg className={styles.ring} viewBox="0 0 120 120" role="img" aria-label={`ความคืบหน้า ${percent}%`}>
          <circle className={styles.ringTrack} cx="60" cy="60" r={RADIUS} />
          <circle
            className={styles.ringProgress}
            data-tone={tone}
            cx="60"
            cy="60"
            r={RADIUS}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - percent / 100)}
          />
        </svg>
        <span className={styles.ringValue} data-tone={tone} aria-hidden="true">
          {percent}%
        </span>
      </div>

      <h2 className={styles.title}>{title}</h2>
      <p className={styles.subtitle}>{subtitle}</p>

      <div className={styles.pdpaBadge}>
        <span aria-hidden="true">🛡</span>
        <span>
          PDPA COMPLIANT
          <small>ข้อมูลส่วนบุคคลได้รับการคุ้มครองตามกฎหมาย</small>
        </span>
      </div>

      <dl className={styles.details}>
        <div>
          <dt>LINE ID</dt>
          <dd>{maskedName ? `${maskedName} • ${maskUserId(profile.userId)}` : maskUserId(profile.userId)}</dd>
        </div>
        <div>
          <dt>Tenant</dt>
          <dd>{tenant}</dd>
        </div>
      </dl>

      <ul className={styles.checklist}>
        {checklist.map((item) => (
          <li key={item.label}>
            <span className={styles.checkIcon} data-state={item.state} aria-hidden="true">
              {item.state === 'DONE' ? '✓' : item.state === 'LINK' ? '→' : '•'}
            </span>
            {item.href ? <a href={item.href}>{item.label}</a> : item.label}
          </li>
        ))}
      </ul>

      <div className={styles.actions}>
        {canRetry ? (
          <button type="button" className={styles.primary} onClick={onRetry}>
            ลองอีกครั้ง
          </button>
        ) : (
          <a className={styles.primary} href="/login">
            เข้าสู่ระบบด้วยอีเมล / OTP
          </a>
        )}
        <a className={styles.ghost} href="/">
          ยกเลิก
        </a>
      </div>

      <p className={styles.foot}>LINE Login • Sovereign Apex Security Engine • PDPA</p>
    </section>
  );
}

export default LineAuthStatusCard;
