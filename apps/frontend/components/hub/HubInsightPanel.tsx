// SSOT screenshot/1_hub/hub.md § right panel. Canonical: components/hub/HubInsightPanel.tsx
// - Live Compliance reads the public readiness BFF (real DB/Redis/R2 verdicts).
// - Slip approval + bank whitelist are auth-gated: a 401 renders a locked
//   widget with a sign-in CTA instead of fake numbers.
// - 5 states: LIFF_INIT/LOADING skeletons, SUCCESS data, ERROR retry.
'use client';

import type { BanksWidget, ComplianceSnapshot, HubPanelState } from './use-hub-panel';
import styles from './hub.module.css';

export interface HubInsightPanelProps {
  state: HubPanelState;
  compliance: ComplianceSnapshot | null;
  banks: BanksWidget | null;
  error: string | null;
  onRetry: () => void;
}

function Dot({ up }: { up: boolean | undefined }) {
  const label = up === undefined ? 'ไม่ทราบสถานะ' : up ? 'ปกติ' : 'ขัดข้อง';
  return (
    <span
      className={styles.statusDot}
      data-up={up === undefined ? 'unknown' : up ? 'true' : 'false'}
      role="img"
      aria-label={label}
    />
  );
}

function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <div className={styles.skeletonStack} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={styles.skeletonRow} />
      ))}
    </div>
  );
}

export function HubInsightPanel({ state, compliance, banks, error, onRetry }: HubInsightPanelProps) {
  const loading = state === 'LIFF_INIT' || state === 'IDLE' || state === 'LOADING';
  const failed = state === 'ERROR';
  const db = compliance?.database;
  const redis = compliance?.redis;
  const r2 = compliance?.r2;
  const apiUp = compliance ? compliance.status !== 'CRITICAL_FAILURE' : undefined;

  return (
    <aside className={styles.insights} aria-label="ข้อมูลระบบแบบเรียลไทม์">
      {/* 1. Live compliance */}
      <section className={styles.panel} aria-labelledby="hub-compliance-title">
        <header className={styles.panelHead}>
          <h2 id="hub-compliance-title" className={styles.panelTitle}>
            Live Compliance Activity
          </h2>
          <span className={styles.panelTag}>{compliance?.status ?? 'Today'}</span>
        </header>
        {loading && <SkeletonRows count={4} />}
        {failed && (
          <div className={styles.panelError} role="alert">
            <p>โหลดสถานะระบบไม่สำเร็จ{error ? ` (${error})` : ''}</p>
            <button type="button" className={styles.retryButton} onClick={onRetry}>
              ลองใหม่
            </button>
          </div>
        )}
        {state === 'SUCCESS' && compliance && (
          <ul className={styles.activityList}>
            <li>
              <Dot up={apiUp} />
              <span className={styles.activityName}>
                API Gateway
                <small>NestJS + Fastify</small>
              </span>
              <span className={styles.activityMeta}>{compliance.elapsedMs ?? 0}ms</span>
            </li>
            <li>
              <Dot up={db?.up} />
              <span className={styles.activityName}>
                PostgreSQL 16
                <small>Primary cluster</small>
              </span>
              <span className={styles.activityMeta}>{db?.elapsedMs ?? 0}ms</span>
            </li>
            <li>
              <Dot up={redis?.up} />
              <span className={styles.activityName}>
                Redis 7.2
                <small>Cluster &amp; edge cache</small>
              </span>
              <span className={styles.activityMeta}>{redis?.elapsedMs ?? 0}ms</span>
            </li>
            <li>
              <Dot up={r2?.up} />
              <span className={styles.activityName}>
                Cloudflare R2
                <small>Zero-egress vault</small>
              </span>
              <span className={styles.activityMeta}>{r2?.elapsedMs ?? 0}ms</span>
            </li>
          </ul>
        )}
      </section>

      {/* 2. Slip approval statistics (auth-gated surface) */}
      <section className={styles.panel} aria-labelledby="hub-slip-title">
        <header className={styles.panelHead}>
          <h2 id="hub-slip-title" className={styles.panelTitle}>
            Slip Approval Statistics
          </h2>
        </header>
        <div className={styles.gateRow}>
          <span className={styles.gateValue}>—</span>
          <span className={styles.gateLabel}>Approval rate</span>
          <span className={styles.gateValue}>—</span>
          <span className={styles.gateLabel}>Rejection</span>
        </div>
        <a className={styles.panelCta} href="/finance/slip-review">
          เปิดหน้าตรวจสลิป (ต้องเข้าสู่ระบบ) →
        </a>
      </section>

      {/* 3. Receiving bank whitelist */}
      <section className={styles.panel} aria-labelledby="hub-bank-title">
        <header className={styles.panelHead}>
          <h2 id="hub-bank-title" className={styles.panelTitle}>
            Annex Receiving Bank Whitelist
          </h2>
        </header>
        {loading && <SkeletonRows count={3} />}
        {state === 'SUCCESS' && banks?.kind === 'list' && (
          <ul className={styles.bankList}>
            {banks.names.length === 0 && <li className={styles.mutedText}>ยังไม่มีข้อมูลธนาคาร</li>}
            {banks.names.map((name) => (
              <li key={name}>
                <span className={styles.bankName}>{name}</span>
                <span className={styles.activeBadge}>Active</span>
              </li>
            ))}
          </ul>
        )}
        {state === 'SUCCESS' && banks?.kind !== 'list' && (
          <p className={styles.mutedText}>
            {banks?.kind === 'locked'
              ? 'ต้องเข้าสู่ระบบเพื่อดูรายชื่อบัญชีรับเงิน'
              : 'ดึงรายชื่อบัญชีรับเงินไม่ได้ในขณะนี้'}
          </p>
        )}
        <a className={styles.panelCta} href="/finance/receiving-banks">
          จัดการบัญชีรับเงิน →
        </a>
      </section>
    </aside>
  );
}

export default HubInsightPanel;
