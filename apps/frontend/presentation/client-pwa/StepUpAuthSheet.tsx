'use client';

// SSOT Phase 168 — Step-Up Auth Sheet (bottom sheet mobile / modal desktop)
// Canonical: apps/frontend/presentation/client-pwa/StepUpAuthSheet.tsx

import React, { useState } from 'react';
import { useStepUpAuth } from '../../application/client-pwa/use-step-up-auth';
import styles from './client-pwa.module.css';

export interface StepUpAuthSheetProps {
  open: boolean;
  onVerified: () => void;
  onCancel?: () => void;
  headerVerified?: boolean;
  title?: string;
}

export function StepUpAuthSheet({
  open,
  onVerified,
  onCancel,
  headerVerified,
  title = 'ยืนยันตัวตนเพื่อดำเนินการต่อ',
}: StepUpAuthSheetProps) {
  const { requestOtp, requestWebAuthn } = useStepUpAuth(headerVerified);
  const [mode, setMode] = useState<'choose' | 'otp'>('choose');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function handleWebAuthn() {
    setBusy(true);
    setError('');
    const ok = await requestWebAuthn();
    setBusy(false);
    if (ok) onVerified();
    else setError('ไม่สามารถยืนยันด้วย WebAuthn ได้');
  }

  async function handleOtp() {
    setBusy(true);
    setError('');
    const ok = await requestOtp(otp);
    setBusy(false);
    if (ok) onVerified();
    else setError('รหัส OTP ไม่ถูกต้อง (ต้องเป็น 6 หลัก)');
  }

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={title}>
      <div className={styles.sheet} data-step-up-auth-sheet="true">
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>{title}</h2>
        {mode === 'choose' ? (
          <>
            <button
              type="button"
              className={styles.actionBtn}
              disabled={busy}
              onClick={() => void handleWebAuthn()}
            >
              ยืนยันด้วย WebAuthn / Passkey
            </button>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
              disabled={busy}
              onClick={() => setMode('otp')}
            >
              ใช้รหัส OTP 6 หลัก
            </button>
            {onCancel ? (
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                onClick={onCancel}
              >
                ยกเลิก
              </button>
            ) : null}
          </>
        ) : (
          <>
            <input
              className={styles.otpInput}
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              aria-label="รหัส OTP 6 หลัก"
            />
            <button
              type="button"
              className={styles.actionBtn}
              disabled={busy || otp.length !== 6}
              onClick={() => void handleOtp()}
            >
              ยืนยัน OTP
            </button>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
              onClick={() => setMode('choose')}
            >
              กลับ
            </button>
          </>
        )}
        {error ? <span className={styles.errorText}>{error}</span> : null}
      </div>
    </div>
  );
}

export default StepUpAuthSheet;
