'use client';

// SSOT screenshot/6_consent/consent.md + design.md §3/§6.1/§9
// Canonical: apps/frontend/components/pdpa/ConsentGovernance.tsx
// - Sovereign Apex privacy governance: 2-column desktop (purpose toggles +
//   live Consent Receipt), tablet matrix + sticky action bar, mobile safe-area
//   consent sheet with the PDPA shield badge.
// - Real wiring only: load/save ride useLineLiffAuth -> /api/v1/pdpa/consent
//   BFF -> backend ConsentManagerService. A 401 shows a sign-in CTA instead of
//   pretending a consent was saved.
// - Receipt identity comes from the session BFF (/api/auth/me); the SHA-256
//   digest is computed in the browser over the current selection (preview,
//   never a claimed persisted state).
// - RISK_CALL: the shared ConsentPurposeEnum has 4 values. The spec's fourth
//   card ("AI Personalization & Slip Forensics") maps to THIRD_PARTY_TRANSFER
//   (the only remaining purpose) and says so in its description. No schema
//   change. Inline SVG icons only, zero new dependencies.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PDPA_CONSENT_VERSION } from '@repo/shared';
import { useLineLiffAuth } from '@/hooks/useLineLiffAuth';
import styles from './consent.module.css';

export type ConsentViewState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

type OptionalPurpose = 'analytics' | 'marketing' | 'ai';
type Selection = Record<OptionalPurpose, boolean>;
type IconName = 'shield' | 'chart' | 'megaphone' | 'spark';

interface PurposeRow {
  key: 'essential' | OptionalPurpose;
  code: 'NECESSARY_TERMS' | 'ANALYTICS_BEHAVIOR' | 'MARKETING_PROMOTION' | 'THIRD_PARTY_TRANSFER';
  title: string;
  english: string;
  description: string;
  locked?: boolean;
  icon: IconName;
}

const PURPOSES: PurposeRow[] = [
  {
    key: 'essential',
    code: 'NECESSARY_TERMS',
    title: 'ความปลอดภัยของเซสชันและระบบหลัก',
    english: 'Essential Session & Security',
    description: 'จำเป็นต่อการเข้าสู่ระบบ ความปลอดภัย และการให้บริการตามสัญญา ไม่สามารถปิดได้',
    locked: true,
    icon: 'shield',
  },
  {
    key: 'analytics',
    code: 'ANALYTICS_BEHAVIOR',
    title: 'การวิเคราะห์และประสิทธิภาพ',
    english: 'Analytics & Performance',
    description: 'วัดการใช้งานแบบไม่ระบุตัวตนเพื่อปรับปรุงประสบการณ์และประสิทธิภาพของระบบ',
    icon: 'chart',
  },
  {
    key: 'marketing',
    code: 'MARKETING_PROMOTION',
    title: 'การตลาดและแจ้งเตือนผ่าน LINE OA',
    english: 'Marketing & LINE OA Alerts',
    description: 'รับข้อเสนอ โปรโมชัน และการแจ้งเตือนผ่าน LINE Official Account',
    icon: 'megaphone',
  },
  {
    key: 'ai',
    code: 'THIRD_PARTY_TRANSFER',
    title: 'AI ปรับแต่งประสบการณ์และตรวจสอบสลิป',
    english: 'AI Personalization & Slip Forensics',
    description: 'ส่งต่อข้อมูลให้ผู้ประมวลผลที่ได้รับมอบหมาย เพื่อปรับแต่งเนื้อหาและตรวจสอบสลิปการชำระเงิน',
    icon: 'spark',
  },
];

const PURPOSE_LABEL: Record<string, string> = {
  NECESSARY_TERMS: 'ความปลอดภัย',
  ANALYTICS_BEHAVIOR: 'การวิเคราะห์',
  MARKETING_PROMOTION: 'การตลาด',
  THIRD_PARTY_TRANSFER: 'AI & สลิป',
};

/** Keep the account recognisable without ever printing the full id. */
export function maskUserId(userId: string | null): string {
  if (!userId) return 'usr:••••';
  return `usr:••••${userId.slice(-4)}`;
}

/** Browser-native SHA-256 (Web Crypto), hex encoded for the receipt digest. */
export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function formatStamp(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Bangkok',
  }).format(date);
}

function shortDigest(hex: string): string {
  if (hex.length <= 26) return hex;
  return `${hex.slice(0, 16)}…${hex.slice(-8)}`;
}

// ---------------------------------------------------------------- icons (inline SVG only)
interface IconProps {
  size?: number;
}

function ShieldIcon({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2l8 3.5v5.2c0 5-3.4 9.4-8 11.3-4.6-1.9-8-6.3-8-11.3V5.5L12 2z" fill="currentColor" opacity="0.16" />
      <path d="M12 2l8 3.5v5.2c0 5-3.4 9.4-8 11.3-4.6-1.9-8-6.3-8-11.3V5.5L12 2z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.5 12l2.4 2.4 4.6-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChartIcon({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function MegaphoneIcon({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 11v2a2 2 0 002 2h1l3 4h2v-4l8 3V4L10 9H5a2 2 0 00-2 2z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M19 8.5v7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function SparkIcon({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

function LockIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 015 0v2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function ReceiptIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 8h6M9 12h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon({ size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 12.5l2.6 2.5L16 9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AlertIcon({ size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3l9.5 17H2.5L12 3z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 9v5M12 17h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const PURPOSE_ICONS: Record<IconName, React.FC<IconProps>> = {
  shield: ShieldIcon,
  chart: ChartIcon,
  megaphone: MegaphoneIcon,
  spark: SparkIcon,
};

// ---------------------------------------------------------------- component
export function ConsentGovernance() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const tenantName = params.get('tenantName') ?? 'E-Book Store';
  const { state, status, error, submitConsent, retry } = useLineLiffAuth(tenant);

  const [selection, setSelection] = useState<Selection>({ analytics: false, marketing: false, ai: false });
  const [editing, setEditing] = useState(false);
  const [identity, setIdentity] = useState<{ id: string; tenantId: string } | null>(null);
  const [identityUnauthorized, setIdentityUnauthorized] = useState(false);
  const [digest, setDigest] = useState('');
  const [issuedAt, setIssuedAt] = useState('');

  const viewState: ConsentViewState =
    state === 'LIFF_INIT'
      ? 'LIFF_INIT'
      : state === 'PROCESSING_RIGHTS'
        ? 'LOADING'
        : state === 'ERROR_NON_COMPLIANT'
          ? 'ERROR'
          : state === 'IDLE_COMPLIANT' && !editing
            ? 'SUCCESS'
            : 'IDLE';

  const busy = viewState === 'LOADING';
  const isReauth = error === 'REAUTH_REQUIRED' || identityUnauthorized;

  // Leaving the save flow: the backend confirmed the new consent snapshot.
  const previousState = useRef(state);
  useEffect(() => {
    if (previousState.current === 'PROCESSING_RIGHTS' && state === 'IDLE_COMPLIANT') setEditing(false);
    previousState.current = state;
  }, [state]);

  // Prefill only once from the server snapshot; non-essential stays OFF by default.
  const prefilled = useRef(false);
  useEffect(() => {
    if (!status || prefilled.current) return;
    prefilled.current = true;
    setSelection((prev) => ({
      ...prev,
      analytics: status.isAnalyticsAccepted,
      marketing: status.isMarketingAccepted,
    }));
  }, [status]);

  // Real session identity for the receipt (masked, never the full id).
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    fetch('/api/auth/me', { headers: { Accept: 'application/json' }, signal: controller.signal })
      .then(async (res) => {
        if (res.status === 401) {
          if (alive) setIdentityUnauthorized(true);
          return null;
        }
        if (!res.ok) return null;
        return (await res.json()) as { user?: { id?: string; tenantId?: string } };
      })
      .then((data) => {
        if (!alive || !data?.user?.id) return;
        setIdentity({ id: data.user.id, tenantId: data.user.tenantId ?? '' });
      })
      .catch(() => {
        /* receipt falls back to the masked placeholder */
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, []);

  const selectedPurposes = useMemo(() => {
    const purposes: string[] = ['NECESSARY_TERMS'];
    if (selection.analytics) purposes.push('ANALYTICS_BEHAVIOR');
    if (selection.marketing) purposes.push('MARKETING_PROMOTION');
    if (selection.ai) purposes.push('THIRD_PARTY_TRANSFER');
    return purposes;
  }, [selection]);

  const maskedId = useMemo(() => maskUserId(identity?.id ?? null), [identity]);
  const effectiveTenant = identity?.tenantId || tenant;

  // Live receipt: the digest changes with the selection, never claims a save.
  useEffect(() => {
    let alive = true;
    setIssuedAt(new Date().toISOString());
    const canonical = [
      PDPA_CONSENT_VERSION,
      effectiveTenant,
      maskedId,
      [...selectedPurposes].sort().join('+'),
    ].join('|');
    sha256Hex(canonical)
      .then((hex) => {
        if (alive) setDigest(hex);
      })
      .catch(() => {
        if (alive) setDigest('unavailable');
      });
    return () => {
      alive = false;
    };
  }, [effectiveTenant, maskedId, selectedPurposes]);

  const save = (purposes: string[]) => {
    setEditing(true);
    void submitConsent(purposes);
  };

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.masthead}>
          <div className={styles.brandRow}>
            <span className={styles.crest} aria-hidden="true">
              <ShieldIcon size={24} />
            </span>
            <div className={styles.brandText}>
              <strong>{tenantName}</strong>
              <span>Sovereign Apex · Privacy Governance</span>
            </div>
            <span className={styles.versionChip}>PDPA · v{PDPA_CONSENT_VERSION}</span>
          </div>

          <h1 className={styles.title}>การจัดการความยินยอมและความเป็นส่วนตัว</h1>
          <p className={styles.lede}>
            คุณเป็นเจ้าของข้อมูลส่วนบุคคลของคุณ เลือกได้ทีละหมวด เปลี่ยนใจภายหลังได้เสมอ และทุกครั้งที่บันทึกจะถูกเก็บในบันทึกแบบ
            Append-Only พร้อมลายนิ้วมือดิจิทัลเพื่อป้องกันการปฏิเสธภายหลัง
          </p>

          <div className={styles.badges}>
            <span className={styles.badge}>
              <span className={styles.badgeDot} aria-hidden="true" /> PDPA COMPLIANT
            </span>
            <span className={styles.badgeGold}>APPEND-ONLY AUDIT LEDGER</span>
            <span className={styles.mobileShield}>
              <ShieldIcon size={14} /> PDPA PROTECTED
            </span>
          </div>
        </header>

        {viewState === 'LIFF_INIT' && (
          <section className={styles.statePanel} role="status" aria-live="polite" aria-busy="true">
            <span className={styles.spinner} aria-hidden="true" />
            <h2>กำลังเริ่มต้นเซสชัน LINE</h2>
            <p>กำลังยืนยันตัวตนกับ LINE LIFF เพื่อโหลดสถานะความยินยอมของคุณ…</p>
          </section>
        )}

        {viewState === 'LOADING' && (
          <section className={styles.statePanel} role="status" aria-live="polite" aria-busy="true">
            <span className={styles.spinner} aria-hidden="true" />
            <h2>กำลังบันทึกความยินยอม</h2>
            <p>โปรดรอสักครู่ ระบบกำลังส่งคำขอไปยังเซิร์ฟเวอร์และยืนยันผลลัพธ์…</p>
          </section>
        )}

        {viewState === 'ERROR' && (
          <section className={styles.statePanel} data-tone="error" role="alert">
            <span className={styles.stateIcon} aria-hidden="true">
              <AlertIcon size={28} />
            </span>
            <h2>{isReauth ? 'เซสชันของคุณหมดอายุ' : 'โหลดความยินยอมไม่สำเร็จ'}</h2>
            <p>
              {isReauth
                ? 'กรุณาเข้าสู่ระบบอีกครั้งเพื่อยืนยันตัวตนก่อนจัดการความยินยอม เราไม่บันทึกความยินยอมใด ๆ จนกว่าจะยืนยันสำเร็จ'
                : error ?? 'เกิดข้อขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง'}
            </p>
            <div className={styles.stateActions}>
              {isReauth ? (
                <a className={styles.primary} href="/login?next=/consent">
                  เข้าสู่ระบบอีกครั้ง
                </a>
              ) : (
                <button type="button" className={styles.primary} onClick={retry}>
                  ลองใหม่
                </button>
              )}
              <a className={styles.ghost} href="/support">
                ติดต่อฝ่ายช่วยเหลือ
              </a>
            </div>
          </section>
        )}

        {viewState === 'SUCCESS' && (
          <section className={styles.statePanel} role="status" aria-live="polite">
            <span className={styles.stateIcon} aria-hidden="true">
              <CheckIcon size={30} />
            </span>
            <h2>บันทึกความยินยอมเรียบร้อยแล้ว</h2>
            <p>
              เซิร์ฟเวอร์ยืนยันความยินยอมของคุณแล้ว (เวอร์ชัน {status?.consentVersion ?? PDPA_CONSENT_VERSION}) คุณสามารถกลับมาแก้ไขได้ทุกเมื่อ
            </p>
            <ul className={styles.savedList}>
              {status?.isNecessaryAccepted && <li>ความปลอดภัยของเซสชัน</li>}
              {status?.isAnalyticsAccepted && <li>การวิเคราะห์และประสิทธิภาพ</li>}
              {status?.isMarketingAccepted && <li>การตลาดและ LINE OA</li>}
            </ul>
            <div className={styles.stateActions}>
              <button type="button" className={styles.ghost} onClick={() => setEditing(true)}>
                จัดการความยินยอม
              </button>
              <a className={styles.primary} href="/library">
                เข้าสู่ห้องสมุด
              </a>
            </div>
          </section>
        )}

        {viewState === 'IDLE' && (
          <div className={styles.layout}>
            <div className={styles.leftCol}>
              <section className={styles.governance} aria-labelledby="consent-purposes-heading">
                <div className={styles.sectionHead}>
                  <h2 id="consent-purposes-heading">หมวดความยินยอม</h2>
                  <span className={styles.sectionHint}>เลือกได้เฉพาะหมวดที่ไม่จำเป็น</span>
                </div>

                <ul className={styles.purposeList}>
                  {PURPOSES.map((purpose) => {
                    const Icon = PURPOSE_ICONS[purpose.icon];
                    const checked = purpose.key === 'essential' ? true : selection[purpose.key];
                    return (
                      <li
                        key={purpose.key}
                        className={styles.purposeCard}
                        data-on={checked}
                        data-locked={purpose.locked === true}
                      >
                        <span className={styles.purposeIcon} aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <div className={styles.purposeMeta}>
                          <div className={styles.purposeName}>
                            {purpose.title}
                            {purpose.locked && (
                              <span className={styles.lockChip}>
                                <LockIcon /> จำเป็น
                              </span>
                            )}
                          </div>
                          <div className={styles.purposeEnglish}>{purpose.english}</div>
                          <p className={styles.purposeDesc}>{purpose.description}</p>
                        </div>
                        <label className={styles.switch}>
                          <span className={styles.srOnly}>ความยินยอม: {purpose.title}</span>
                          <input
                            type="checkbox"
                            role="switch"
                            className={styles.switchInput}
                            aria-checked={checked}
                            aria-label={`ความยินยอม: ${purpose.title}`}
                            checked={checked}
                            disabled={purpose.locked}
                            readOnly={purpose.locked}
                            onChange={(event) => {
                              const key = purpose.key;
                              if (key === 'essential') return;
                              const next = event.target.checked;
                              setSelection((prev) => ({ ...prev, [key]: next }));
                            }}
                          />
                          <span className={styles.switchTrack} aria-hidden="true">
                            <span className={styles.switchThumb} />
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <details className={styles.accordion}>
                <summary className={styles.accordionSummary}>
                  <span>สรุปนโยบายความเป็นส่วนตัวและสิทธิของคุณ</span>
                  <ChevronIcon />
                </summary>
                <div className={styles.accordionBody}>
                  <p>
                    เราเก็บรวบรวมข้อมูลเท่าที่จำเป็นตามวัตถุประสงค์ที่แจ้งไว้ คุณมีสิทธิ์เข้าถึง แก้ไข ลบ หรือคัดค้านการประมวลผลได้
                    ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)
                  </p>
                  <ul>
                    <li>หมวดจำเป็นใช้เพื่อความปลอดภัยของบัญชีและการให้บริการตามสัญญา</li>
                    <li>หมวดที่ไม่จำเป็นถูกปิดไว้เป็นค่าเริ่มต้น และถอนได้ทุกเมื่อ</li>
                    <li>การถอนความยินยอมไม่กระทบการประมวลผลที่ทำไปแล้วตามกฎหมาย</li>
                  </ul>
                  <div className={styles.policyLinks}>
                    <a href="/support">ศูนย์ช่วยเหลือ</a>
                    <a href="/profile">จัดการบัญชีของฉัน</a>
                  </div>
                </div>
              </details>
            </div>

            <aside className={styles.rightCol} aria-labelledby="consent-receipt-heading">
              <div className={styles.receipt}>
                <div className={styles.receiptTop}>
                  <span className={styles.receiptIcon} aria-hidden="true">
                    <ReceiptIcon />
                  </span>
                  <div>
                    <h2 id="consent-receipt-heading" className={styles.receiptTitle}>
                      ใบรับความยินยอม
                    </h2>
                    <p className={styles.receiptSub}>Consent Receipt Preview</p>
                  </div>
                  <span className={styles.liveDot} aria-hidden="true" />
                </div>

                <dl className={styles.receiptRows}>
                  <div>
                    <dt>ผู้ใช้</dt>
                    <dd className={styles.mono}>{maskedId}</dd>
                  </div>
                  <div>
                    <dt>องค์กร (Tenant)</dt>
                    <dd className={styles.mono}>{effectiveTenant}</dd>
                  </div>
                  <div>
                    <dt>เวลา</dt>
                    <dd className={styles.mono}>{formatStamp(issuedAt)}</dd>
                  </div>
                  <div>
                    <dt>SHA-256</dt>
                    <dd className={`${styles.mono} ${styles.digest}`} title={digest}>
                      {digest ? shortDigest(digest) : 'กำลังคำนวณ…'}
                    </dd>
                  </div>
                  <div>
                    <dt>สถานะ</dt>
                    <dd>
                      <span className={styles.statusPill} data-pending={!status?.isNecessaryAccepted}>
                        {status?.isNecessaryAccepted ? 'ACTIVE' : 'PENDING SIGNATURE'}
                      </span>
                    </dd>
                  </div>
                </dl>

                <div className={styles.receiptSummary}>
                  <span>หมวดที่เลือก</span>
                  <ul className={styles.chips}>
                    {selectedPurposes.map((purpose) => (
                      <li key={purpose} data-mandatory={purpose === 'NECESSARY_TERMS'}>
                        {PURPOSE_LABEL[purpose] ?? purpose}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => save(selectedPurposes)}
                >
                  ยืนยันและบันทึกความยินยอม
                </button>
                <button
                  type="button"
                  className={styles.ghost}
                  disabled={busy}
                  onClick={() => save(['NECESSARY_TERMS'])}
                >
                  ปฏิเสธหมวดที่ไม่จำเป็น
                </button>
                <p className={styles.actionHint}>
                  บันทึกเข้าสู่ Append-Only Ledger พร้อม Digest สำหรับตรวจสอบย้อนหลัง
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

export default ConsentGovernance;
