// SSOT Phase 153 §6 Task 153.10/153.07 — Admin slip audit workbench.
// Canonical: apps/frontend/components/finance/SlipAuditWorkbench.tsx
// 5 mandatory states + HR-06 variance display + manual override (audited).
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  amountVarianceLabel,
  formatThb,
  receivingBankApi,
  type FinanceUiState,
  type SlipAuditRow,
} from '@/lib/finance/receiving-bank-client';
import { useStepUpAuth } from '@/application/client-pwa/use-step-up-auth';
import { StepUpAuthSheet } from '@/presentation/client-pwa/StepUpAuthSheet';
import {
  createAdminApi,
  newAdminIdempotencyKey,
  newAdminTraceId,
} from '@/infrastructure/admin-hq/admin-api-client';
import {
  ADMIN_MUTATION_REASON_CODES,
  validateReasonCode,
} from '@/domain/admin-hq/admin-hq.types';

type ManualDecision = 'AUTO_APPROVED' | 'APPROVED_BY_GRACE' | 'REJECTED';

interface PendingDecision {
  id: string;
  decision: ManualDecision;
  reasonCode: string;
  note: string;
}

function defaultReasonFor(decision: ManualDecision): string {
  if (decision === 'REJECTED') return 'SLIP_MISMATCH_MANUAL_REVIEW';
  if (decision === 'APPROVED_BY_GRACE') return 'SLIP_HR06_GRACE_APPROVAL';
  return 'SLIP_MISMATCH_MANUAL_REVIEW';
}

export function SlipAuditWorkbench({ tenant }: { tenant: string }) {
  const [state, setState] = useState<FinanceUiState>('LIFF_INIT');
  const [rows, setRows] = useState<SlipAuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stepUp = useStepUpAuth();
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [pending, setPending] = useState<PendingDecision | null>(null);

  const load = useCallback(async () => {
    setState('LOADING');
    setError(null);
    try {
      setRows(await receivingBankApi(tenant).slipQueue());
      setState('IDLE');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'โหลดคิวตรวจสลิปไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  function openDecision(id: string, decision: ManualDecision): void {
    setError(null);
    setMessage(null);
    setPending({
      id,
      decision,
      reasonCode: defaultReasonFor(decision),
      note: '',
    });
    if (!stepUp.isVerified) setStepUpOpen(true);
  }

  async function override(decisionInput: PendingDecision): Promise<void> {
    if (!stepUp.isVerified) {
      setStepUpOpen(true);
      return;
    }
    if (!validateReasonCode(decisionInput.reasonCode)) {
      setError('กรุณาเลือก Reason Code ตาม Schema ก่อน Submit');
      return;
    }
    if (decisionInput.decision === 'REJECTED' && decisionInput.note.trim().length < 3) {
      setError('การตีกลับต้องแนบหมายเหตุสั้นๆ ประกอบ');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Phase 170: Approve/Reject requires Step-Up + reasonCode + note +
      // 6 context headers + idempotency + traceId (server returns variance).
      const mapped = decisionInput.decision === 'REJECTED' ? 'REJECT' : 'APPROVE';
      const res = await createAdminApi({ tenantId: tenant, actorId: 'admin' }).decideSlip(
        decisionInput.id,
        {
          decision: mapped,
          reasonCode: decisionInput.reasonCode,
          note: decisionInput.note.trim() || undefined,
        },
        {
          idempotencyKey: newAdminIdempotencyKey(),
          stepUpVerified: true,
          reasonCode: decisionInput.reasonCode,
          traceId: newAdminTraceId(),
        },
      );
      if (!res.ok) throw new Error(res.error ?? `override failed (${res.status})`);
      const variance = res.data?.variance;
      setMessage(
        `บันทึกผลตรวจ manual แล้ว: ${decisionInput.decision}${
          variance !== undefined ? ` · Server variance: ${JSON.stringify(variance)}` : ''
        }`,
      );
      setPending(null);
      await load();
      setState('SUCCESS');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'บันทึกผลไม่สำเร็จ');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  async function reverify(): Promise<void> {
    setBusy(true);
    try {
      const summary = await receivingBankApi(tenant).reverify();
      setMessage(
        `Re-verify: ${summary.processed} รายการ · ผ่าน ${summary.verified} · ไม่ตรง ${summary.mismatch} · รอ retry ${summary.retry}`,
      );
      await load();
      setState('SUCCESS');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Re-verify ไม่สำเร็จ');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'LIFF_INIT') return <p role="status">กำลังเริ่มต้นคอนโซลตรวจสลิป…</p>;

  return (
    <section className="flex flex-col gap-4" aria-busy={state === 'LOADING'}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">ตรวจสลิป & Grace Audit Queue</h1>
          <p className="text-sm text-slate-500">เทียบ QR / OCR / บัญชี Whitelist · HR-06 overpaid / shortfall</p>
        </div>
        <button type="button" disabled={busy} onClick={() => void reverify()} className="rounded-lg border px-4 py-2 text-sm">
          ตรวจซ้ำกับ API ภายนอก
        </button>
      </header>

      {state === 'LOADING' && <p role="status">กำลังโหลดคิว…</p>}
      {state === 'SUCCESS' && message && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-800">
          {message}
        </p>
      )}
      {state === 'ERROR' && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">
          {error ?? 'เกิดข้อผิดพลาด'}{' '}
          <button type="button" className="underline" onClick={() => void load()}>
            ลองใหม่
          </button>
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">Order {row.orderId}</p>
                <p className="text-xs text-slate-500">
                  {row.reason} · พยายาม {row.attempts} ครั้ง · {new Date(row.createdAt).toLocaleString('th-TH')}
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-800">{row.status}</span>
            </div>
            {row.verification && (
              <dl className="mt-2 grid grid-cols-2 gap-1 text-sm md:grid-cols-4">
                <dt className="text-slate-500">คะแนน</dt>
                <dd>{row.verification.scoreTotal}/100</dd>
                <dt className="text-slate-500">ผล</dt>
                <dd>{row.verification.decision}</dd>
                <dt className="text-slate-500">ยอดที่ต้องชำระ</dt>
                <dd>{formatThb(row.verification.expectedAmount)}</dd>
                <dt className="text-slate-500">ยอดในสลิป</dt>
                <dd>{formatThb(row.verification.slipAmount)}</dd>
                <dt className="text-slate-500">ส่วนต่าง</dt>
                <dd>
                  {amountVarianceLabel(row.verification.overpaidAmount, row.verification.shortfallAmount)}
                </dd>
                <dt className="text-slate-500">Hard reject</dt>
                <dd>{row.verification.hardRejectCodes.join(', ') || '—'}</dd>
              </dl>
            )}
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <button type="button" disabled={busy} className="underline" onClick={() => openDecision(row.verification?.id ?? row.id, 'AUTO_APPROVED')}>
                อนุมัติ
              </button>
              <button type="button" disabled={busy} className="underline" onClick={() => openDecision(row.verification?.id ?? row.id, 'APPROVED_BY_GRACE')}>
                อนุมัติแบบ Grace
              </button>
              <button type="button" disabled={busy} className="underline text-rose-700" onClick={() => openDecision(row.verification?.id ?? row.id, 'REJECTED')}>
                ปฏิเสธ
              </button>
            </div>
          </li>
        ))}
        {rows.length === 0 && state !== 'LOADING' && <li className="text-slate-500">ไม่มีรายการในคิว</li>}
      </ul>
      {pending ? (
        <div className="rounded-xl border p-4" role="group" aria-label="ระบุเหตุผลการตัดสิน">
          <p className="font-semibold">
            {pending.decision === 'REJECTED' ? 'ตีกลับสลิปพร้อมเหตุผล' : 'ยืนยันอนุมัติสลิป'} · #{pending.id}
          </p>
          <label className="mt-2 block text-sm">
            Reason Code (Schema)
            <select
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              value={pending.reasonCode}
              onChange={(event) =>
                setPending((current) =>
                  current ? { ...current, reasonCode: event.target.value } : current,
                )
              }
            >
              {ADMIN_MUTATION_REASON_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-2 block text-sm">
            หมายเหตุสั้นๆ {pending.decision === 'REJECTED' ? '(บังคับ)' : '(ไม่บังคับ)'}
            <input
              type="text"
              maxLength={200}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              value={pending.note}
              onChange={(event) =>
                setPending((current) =>
                  current ? { ...current, note: event.target.value } : current,
                )
              }
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded-lg border px-4 py-2 text-sm"
              onClick={() => void override(pending)}
            >
              {busy ? 'กำลังบันทึก…' : stepUp.isVerified ? 'ยืนยันคำตัดสิน' : 'ยืนยันด้วย Step-Up'}
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg border px-4 py-2 text-sm"
              onClick={() => setPending(null)}
            >
              ยกเลิก
            </button>
          </div>
        </div>
      ) : null}
      <StepUpAuthSheet
        open={stepUpOpen}
        headerVerified={false}
        title="ยืนยัน Step-Up ก่อนอนุมัติ/ปฏิเสธสลิป"
        onVerified={() => {
          stepUp.markVerified();
          setStepUpOpen(false);
        }}
        onCancel={() => setStepUpOpen(false)}
      />
    </section>
  );
}
