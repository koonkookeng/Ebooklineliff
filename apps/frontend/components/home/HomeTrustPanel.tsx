// SSOT screenshot/0_home/home.md — Trust & Payment Security panel / bottom sheet.
// Canonical: apps/frontend/components/home/HomeTrustPanel.tsx
// - All values come from the backend trust endpoint (SSOT); account numbers
//   are already masked server-side and are never recomputed client-side.
'use client';

import { useState } from 'react';
import type { StorefrontTrust } from '@repo/shared';
import { HomeIcon } from './HomeIcons';
import styles from './home-storefront.module.css';

export type HomeUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

export interface HomeTrustPanelProps {
  state: HomeUiState;
  trust: StorefrontTrust | null;
  error: string | null;
  onRetry: () => void;
  onClose?: () => void;
  compact?: boolean;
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

export function HomeTrustPanel({ state, trust, error, onRetry, onClose, compact }: HomeTrustPanelProps) {
  const [verified, setVerified] = useState(false);
  const loading = state === 'LIFF_INIT' || state === 'IDLE' || state === 'LOADING';
  const failed = state === 'ERROR';

  return (
    <div className={styles.trustContent} data-compact={compact ? 'true' : 'false'}>
      {onClose ? (
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle}>Trust &amp; Payment Security</h2>
          <button type="button" className={styles.sheetClose} onClick={onClose} aria-label="ปิดแผงความปลอดภัย">
            <HomeIcon name="close" size={18} />
          </button>
        </div>
      ) : null}

      <section className={styles.trustCard} aria-labelledby="home-compliance-title">
        <header className={styles.trustCardHead}>
          <h3 id="home-compliance-title" className={styles.trustCardTitle}>
            Live Compliance
          </h3>
          <span className={styles.trustStatus} data-status={trust?.liveCompliance.status ?? 'LOADING'}>
            {trust?.liveCompliance.status ?? '…'}
          </span>
        </header>
        {loading ? <SkeletonRows count={3} /> : null}
        {failed ? (
          <div className={styles.trustError} role="alert">
            <p>โหลดสถานะความปลอดภัยไม่สำเร็จ{error ? ` (${error})` : ''}</p>
            <button type="button" className={styles.retryBtn} onClick={onRetry}>
              <HomeIcon name="refresh" size={14} /> ลองใหม่
            </button>
          </div>
        ) : null}
        {state === 'SUCCESS' && trust ? (
          <>
            <ul className={styles.complianceList}>
              {trust.liveCompliance.badges.map((badge) => (
                <li key={badge.key} data-active={badge.active ? 'true' : 'false'}>
                  <span className={styles.complianceDot} aria-hidden="true" />
                  <span className={styles.complianceText}>
                    <strong>{badge.label}</strong>
                    <small>{badge.detail}</small>
                  </span>
                </li>
              ))}
            </ul>
            <div className={styles.infraChecks} aria-label="สถานะโครงสร้างระบบ">
              <span data-up={trust.liveCompliance.checks.database ? 'true' : 'false'}>DB</span>
              <span data-up={trust.liveCompliance.checks.redis ? 'true' : 'false'}>Redis</span>
              <span data-up={trust.liveCompliance.checks.r2 ? 'true' : 'false'}>R2</span>
            </div>
          </>
        ) : null}
      </section>

      <section className={styles.trustCard} aria-labelledby="home-slip-title">
        <header className={styles.trustCardHead}>
          <h3 id="home-slip-title" className={styles.trustCardTitle}>
            Slip Approval Stats
          </h3>
          {trust ? <span className={styles.hr06Badge}>{trust.slipApproval.hr06Label}</span> : null}
        </header>
        {loading ? <SkeletonRows count={3} /> : null}
        {state === 'SUCCESS' && trust ? (
          <>
            <div className={styles.statGrid}>
              <div className={styles.statBox}>
                <span className={styles.statValue}>
                  {trust.slipApproval.autoApprovalRate === null
                    ? '—'
                    : `${trust.slipApproval.autoApprovalRate}%`}
                </span>
                <span className={styles.statLabel}>อัตราอนุมัติสลิปอัตโนมัติ</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statValue}>{trust.slipApproval.avgVerificationLabel}</span>
                <span className={styles.statLabel}>เวลาเฉลี่ยตรวจสลิป</span>
              </div>
            </div>
            <p className={styles.slipMeta}>
              {trust.slipApproval.totalChecked > 0
                ? `ตรวจแล้ว ${trust.slipApproval.totalChecked.toLocaleString('th-TH')} รายการ · อนุมัติ ${(
                    trust.slipApproval.autoApproved + trust.slipApproval.graceApproved
                  ).toLocaleString('th-TH')} · ปฏิเสธ ${trust.slipApproval.rejected.toLocaleString('th-TH')}`
                : 'ยังไม่มีข้อมูลการตรวจสลิปในระบบ'}
            </p>
            <p className={styles.policyNote}>
              นโยบาย {trust.slipApproval.policyCode}: ยอดขาดไม่เกิน ±{trust.slipApproval.shortfallTolerancePct}% อนุมัติได้
            </p>
          </>
        ) : null}
      </section>

      <section className={styles.trustCard} aria-labelledby="home-bank-title">
        <header className={styles.trustCardHead}>
          <h3 id="home-bank-title" className={styles.trustCardTitle}>
            Receiving Bank Whitelist
          </h3>
          {trust ? <span className={styles.bankCount}>{trust.receivingBanks.activeCount} บัญชี</span> : null}
        </header>
        {loading ? <SkeletonRows count={2} /> : null}
        {state === 'SUCCESS' && trust ? (
          <>
            {trust.receivingBanks.accounts.length === 0 ? (
              <p className={styles.emptyBank}>ยังไม่มีบัญชีรับโอนที่เปิดใช้งานในระบบ</p>
            ) : (
              <ul className={styles.bankList}>
                {trust.receivingBanks.accounts.map((account) => (
                  <li key={account.id} className={styles.bankItem}>
                    <span className={styles.bankMark} aria-hidden="true">
                      <HomeIcon name="lock" size={14} />
                    </span>
                    <span className={styles.bankText}>
                      <strong>
                        {account.bankCode} {account.maskedAccountNumber}
                      </strong>
                      <small>
                        {account.bankName} · {account.accountNameTh}
                      </small>
                      {account.promptPayIdMasked ? (
                        <small>PromptPay {account.promptPayIdMasked}</small>
                      ) : null}
                    </span>
                    {account.isPrimary ? <span className={styles.primaryTag}>หลัก</span> : null}
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className={styles.verifyBtn}
              data-verified={verified ? 'true' : 'false'}
              onClick={() => setVerified((value) => !value)}
            >
              <HomeIcon name={verified ? 'check' : 'shield'} size={15} />
              {verified ? 'ตรวจสอบบัญชีแล้ว' : 'ตรวจสอบก่อนโอน'}
            </button>
            <p className={styles.pdpaNote} aria-live="polite">
              {verified
                ? 'โปรดโอนเฉพาะเข้าบัญชีที่แสดงในรายการด้านบนเท่านั้น'
                : 'เลขบัญชีแสดงแบบปิดบังตาม PDPA และตรวจสอบจากระบบทุกครั้งก่อนโอน'}
            </p>
          </>
        ) : null}
        {failed ? (
          <p className={styles.pdpaNote}>ไม่สามารถโหลดรายชื่อบัญชีรับเงินได้ในขณะนี้</p>
        ) : null}
      </section>
    </div>
  );
}

export default HomeTrustPanel;
