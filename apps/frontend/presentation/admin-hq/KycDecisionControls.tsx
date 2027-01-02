'use client';

// SSOT Phase 170 §2.3/§5 — KYC decision controls with Step-Up + reason code
// Canonical: apps/frontend/presentation/admin-hq/KycDecisionControls.tsx
// - Replaces direct fetch/window.prompt with createAdminApi mutations carrying
//   all 6 context headers + X-Idempotency-Key and mandatory schema reasonCode.
import React, { useState } from 'react';
import {
  ADMIN_MUTATION_REASON_CODES,
  validateReasonCode,
} from '../../domain/admin-hq/admin-hq.types';
import { useStepUpAuth } from '../../application/client-pwa/use-step-up-auth';
import { StepUpAuthSheet } from '../client-pwa/StepUpAuthSheet';
import {
  createAdminApi,
  newAdminIdempotencyKey,
} from '../../infrastructure/admin-hq/admin-api-client';

export type KycDecisionStatus = 'VERIFIED' | 'REJECTED' | 'ACTION_REQUIRED';

export interface KycDecisionControlsProps {
  tenant: string;
  kycId: string;
  actorId?: string;
  onDone?: (message: string) => void;
  onError?: (message: string) => void;
}

const DEFAULT_REASON: Record<KycDecisionStatus, string> = {
  VERIFIED: 'KYC_DOCUMENT_VERIFIED',
  REJECTED: 'KYC_DOCUMENT_REJECTED',
  ACTION_REQUIRED: 'KYC_DOCUMENT_REJECTED',
};

export function KycDecisionControls({
  tenant,
  kycId,
  actorId = 'admin',
  onDone,
  onError,
}: KycDecisionControlsProps) {
  const stepUp = useStepUpAuth();
  const [pending, setPending] = useState<KycDecisionStatus | null>(null);
  const [reasonCode, setReasonCode] = useState<string>('KYC_DOCUMENT_VERIFIED');
  const [note, setNote] = useState<string>('');
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function choose(status: KycDecisionStatus): void {
    setPending(status);
    setReasonCode(DEFAULT_REASON[status]);
    setNote('');
    setLocalError(null);
    if (!stepUp.isVerified) setStepUpOpen(true);
  }

  async function submit(): Promise<void> {
    if (!pending) return;
    if (!stepUp.isVerified) {
      setStepUpOpen(true);
      return;
    }
    if (!validateReasonCode(reasonCode)) {
      setLocalError('กรุณาเลือก Reason Code ตาม schema');
      return;
    }
    if (pending === 'REJECTED' && note.trim().length < 3) {
      setLocalError('กรุณาระบุหมายเหตุสั้นๆ ก่อนปฏิเสธ');
      return;
    }
    setBusy(true);
    setLocalError(null);
    try {
      const res = await createAdminApi({ tenantId: tenant, actorId }).decideKyc(
        kycId,
        {
          status: pending,
          reasonCode,
          rejectionReason: note.trim() || undefined,
        },
        {
          idempotencyKey: newAdminIdempotencyKey(),
          stepUpVerified: true,
          reasonCode,
        },
      );
      if (!res.ok) throw new Error(res.error ?? `decide failed (${res.status})`);
      onDone?.(`อัปเดต ${kycId} → ${pending}`);
      setPending(null);
      setNote('');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'บันทึกผล KYC ไม่สำเร็จ';
      setLocalError(message);
      onError?.(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-kyc-decision-controls="true">
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="rounded border px-3 py-2 text-sm" disabled={busy} onClick={() => choose('VERIFIED')}>
          อนุมัติ
        </button>
        <button type="button" className="rounded border px-3 py-2 text-sm" disabled={busy} onClick={() => choose('ACTION_REQUIRED')}>
          ขอข้อมูลเพิ่ม
        </button>
        <button
          type="button"
          className="rounded border px-3 py-2 text-sm"
          style={{ color: '#fca5a5' }}
          disabled={busy}
          onClick={() => choose('REJECTED')}
        >
          ปฏิเสธ
        </button>
      </div>
      {pending ? (
        <div
          role="group"
          aria-label="ยืนยันคำตัดสิน KYC"
          style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}
        >
          <label style={{ fontSize: 12 }}>
            Reason Code ({pending})
            <select
              value={reasonCode}
              onChange={(event) => setReasonCode(event.target.value)}
              style={{ width: '100%', marginTop: 4 }}
            >
              {ADMIN_MUTATION_REASON_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 12 }}>
            หมายเหตุสั้นๆ {pending === 'REJECTED' ? '(บังคับ)' : '(ไม่บังคับ)'}
            <input
              type="text"
              value={note}
              maxLength={200}
              onChange={(event) => setNote(event.target.value)}
              style={{ width: '100%', marginTop: 4 }}
            />
          </label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="rounded border px-3 py-2 text-sm"
              disabled={busy}
              onClick={() => void submit()}
            >
              {busy ? 'กำลังบันทึก…' : stepUp.isVerified ? 'ยืนยันคำตัดสิน' : 'ยืนยันด้วย Step-Up'}
            </button>
            <button
              type="button"
              className="rounded border px-3 py-2 text-sm"
              disabled={busy}
              onClick={() => setPending(null)}
            >
              ยกเลิก
            </button>
          </div>
        </div>
      ) : null}
      {localError ? (
        <p role="alert" style={{ margin: '6px 0 0', color: '#fda4af', fontSize: 12 }}>
          {localError}
        </p>
      ) : null}
      <StepUpAuthSheet
        open={stepUpOpen}
        headerVerified={false}
        title="ยืนยัน Step-Up ก่อนตัดสินใจ KYC"
        onVerified={() => {
          stepUp.markVerified();
          setStepUpOpen(false);
        }}
        onCancel={() => setStepUpOpen(false)}
      />
    </div>
  );
}

export default KycDecisionControls;
