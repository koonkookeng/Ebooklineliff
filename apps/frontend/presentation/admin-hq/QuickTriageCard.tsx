'use client';

// SSOT Phase 170 §3.2 — Mobile Quick Triage Card
// Canonical: apps/frontend/presentation/admin-hq/QuickTriageCard.tsx
// - Single-case focus card with masked evidence, traceId, >=48px decision
//   buttons (Approve/Reject/Hold), explicit confirmation step and biometric /
//   OTP Step-Up gate before any decision is submitted.
import React, { useState } from 'react';
import {
  ADMIN_MUTATION_REASON_CODES,
  type QuickTriageCase,
  type TriageDecision,
} from '../../domain/admin-hq/admin-hq.types';
import { useStepUpAuth } from '../../application/client-pwa/use-step-up-auth';
import { StepUpAuthSheet } from '../client-pwa/StepUpAuthSheet';
import { newAdminIdempotencyKey } from '../../infrastructure/admin-hq/admin-api-client';
import styles from './admin-hq.module.css';

export interface QuickTriageCardProps {
  caseData: QuickTriageCase;
  onDecision: (input: {
    caseId: string;
    decision: TriageDecision;
    reasonCode: string;
    idempotencyKey: string;
  }) => Promise<void>;
  stepUpVerified?: boolean;
}

const DECISION_REASON: Record<TriageDecision, string> = {
  APPROVE: 'SLIP_MISMATCH_MANUAL_REVIEW',
  REJECT: 'KYC_DOCUMENT_REJECTED',
  HOLD: 'PDPA_UNMASK_JUSTIFIED',
};

export function QuickTriageCard({ caseData, onDecision, stepUpVerified }: QuickTriageCardProps) {
  const stepUp = useStepUpAuth(stepUpVerified);
  const [selected, setSelected] = useState<TriageDecision | null>(null);
  const [reasonCode, setReasonCode] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [status, setStatus] = useState<'IDLE' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');

  function choose(decision: TriageDecision) {
    setSelected(decision);
    setReasonCode(DECISION_REASON[decision]);
    setIdempotencyKey(newAdminIdempotencyKey());
    setStatus('IDLE');
    setError(null);
  }

  async function confirmDecision() {
    if (!selected) return;
    if (!stepUp.isVerified) {
      setStepUpOpen(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onDecision({
        caseId: caseData.id,
        decision: selected,
        reasonCode: reasonCode || DECISION_REASON[selected],
        idempotencyKey: idempotencyKey || newAdminIdempotencyKey(),
      });
      setStatus('SUCCESS');
      setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ไม่สามารถบันทึกคำตัดสินได้');
      setStatus('ERROR');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.triageCard} aria-label="Quick Triage" data-quick-triage="true">
      <header className={styles.triageHeader}>
        <div>
          <strong>{caseData.kind.replace(/_/g, ' ')}</strong>
          <p style={{ margin: 0, fontSize: 12, color: '#93a7bf' }}>
            Case #{caseData.id} · Tenant {caseData.tenantId}
          </p>
        </div>
        <span className={styles.triageBadge}>traceId: {caseData.traceId}</span>
      </header>

      <p style={{ margin: 0, fontSize: 13 }}>{caseData.summary}</p>
      <div className={styles.triageEvidence}>
        <strong>Evidence (PDPA Masked):</strong> {caseData.maskedEvidence}
      </div>
      {caseData.slaDueAt ? (
        <p style={{ margin: 0, fontSize: 12, color: '#fcd34d' }}>
          SLA due: {new Date(caseData.slaDueAt).toLocaleString('th-TH')}
        </p>
      ) : null}

      <div className={styles.triageActions}>
        <button type="button" className={`${styles.triageButton} ${styles.triageApprove}`} onClick={() => choose('APPROVE')}>
          Approve
        </button>
        <button type="button" className={`${styles.triageButton} ${styles.triageReject}`} onClick={() => choose('REJECT')}>
          Reject
        </button>
        <button type="button" className={`${styles.triageButton} ${styles.triageHold}`} onClick={() => choose('HOLD')}>
          Hold
        </button>
      </div>

      {selected ? (
        <div className={styles.triageConfirm} role="group" aria-label="ยืนยันคำตัดสิน">
          <strong>ยืนยัน {selected} — Case #{caseData.id}</strong>
          <label style={{ fontSize: 12, color: '#cbd5e1' }}>
            Reason Code
            <select
              className={styles.triageReason}
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value)}
              style={{ width: '100%', marginTop: 4 }}
            >
              {ADMIN_MUTATION_REASON_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`${styles.triageButton} ${styles.triageApprove}`}
              disabled={busy}
              onClick={() => void confirmDecision()}
            >
              {busy ? 'กำลังบันทึก…' : stepUp.isVerified ? 'ยืนยันคำตัดสิน' : 'ยืนยันด้วย Step-Up'}
            </button>
            <button
              type="button"
              className={styles.triageButton}
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              ยกเลิก
            </button>
          </div>
        </div>
      ) : null}

      {status === 'SUCCESS' ? (
        <p role="status" style={{ margin: 0, color: '#6ee7b7', fontSize: 12 }}>
          บันทึกคำตัดสินแล้ว (Append-Only Audit)
        </p>
      ) : null}
      {status === 'ERROR' ? (
        <p role="alert" style={{ margin: 0, color: '#fda4af', fontSize: 12 }}>
          {error}
        </p>
      ) : null}

      <StepUpAuthSheet
        open={stepUpOpen}
        headerVerified={stepUpVerified}
        title="Biometric / OTP Step-Up สำหรับ Quick Triage"
        onVerified={() => {
          stepUp.markVerified();
          setStepUpOpen(false);
        }}
        onCancel={() => setStepUpOpen(false)}
      />
    </section>
  );
}

export default QuickTriageCard;
