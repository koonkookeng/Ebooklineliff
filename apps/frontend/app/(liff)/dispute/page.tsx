// SSOT Phase 113 §2/§6 — LIFF dispute center (form + escrow + timeline)
// Canonical: apps/frontend/app/(liff)/dispute/page.tsx
// - LIFF_INIT (splash) -> IDLE (form/dashboard) -> LOADING (compress/submit)
//   -> SUCCESS (timeline badge) / ERROR (banner + code + retry).
//   Drafts + snapshots survive offline via IndexedDB (§2.1).
// - Zero new deps.
'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DisputeFilingForm } from '@/components/dispute/DisputeFilingForm';
import { EscrowStatusCard } from '@/components/dispute/EscrowStatusCard';
import { disputeApi, type DisputeDetailView, type DisputeUiState, type EscrowStatusView } from '@/lib/dispute/dispute-client';

function DisputeCenterInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const orderId = params.get('orderId') ?? '';
  const netAmount = Number(params.get('netAmount') ?? 0);
  const [state, setState] = useState<DisputeUiState>('LIFF_INIT');
  const [escrow, setEscrow] = useState<EscrowStatusView | null>(null);
  const [dispute, setDispute] = useState<DisputeDetailView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const aliveRef = useRef(true);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const fresh = () => aliveRef.current && seq === loadSeq.current;
    if (!orderId) {
      if (!fresh()) return;
      setError('ไม่พบ orderId');
      setErrorCode('DISPUTE_NO_ORDER');
      setState('ERROR');
      return;
    }
    try {
      const [e, d] = await Promise.all([
        disputeApi(tenant).escrowStatus(orderId).catch(() => null),
        disputeApi(tenant).disputeByOrder(orderId).catch(() => null),
      ]);
      if (!fresh()) return;
      setEscrow(e);
      setDispute(d);
      setState('IDLE');
    } catch (err) {
      if (!fresh()) return;
      setError(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ');
      setErrorCode('DISPUTE_LOAD_FAILED');
      setState('ERROR');
    }
  }, [tenant, orderId]);

  useEffect(() => {
    aliveRef.current = true;
    void load();
    return () => {
      aliveRef.current = false;
      loadSeq.current++;
    };
  }, [load]);

  async function submit(body: { orderId: string; reason: string; description: string; evidenceImageUrls: string[]; requestedRefundAmount: number }): Promise<void> {
    const seq = loadSeq.current;
    setBusy(true);
    setState('LOADING');
    setError(null);
    setErrorCode(null);
    try {
      await disputeApi(tenant).fileClaim(body);
      if (!aliveRef.current || seq !== loadSeq.current) return;
      setState('SUCCESS');
      await load();
      if (!aliveRef.current) return;
      setState('IDLE');
    } catch (err) {
      if (!aliveRef.current || seq !== loadSeq.current) return;
      const message = err instanceof Error ? err.message : 'ส่งข้อพิพาทไม่สำเร็จ';
      setError(message);
      setErrorCode(message.includes('7 วัน') ? 'DISPUTE_WINDOW_EXPIRED' : 'DISPUTE_SUBMIT_FAILED');
      setState('ERROR');
    } finally {
      if (aliveRef.current && seq === loadSeq.current) setBusy(false);
    }
  }

  // Evidence bytes go straight to R2 via the existing presign + direct PUT
  // lane — no fabricated vault.local URL and no second uploader (Zero Redundant).
  async function stageEvidence(blob: Blob): Promise<string> {
    const fileName = `dispute-${orderId}-${Date.now().toString(36)}.jpg`;
    const presignRes = await fetch(`/api/builder/presign-upload?tenant=${encodeURIComponent(tenant)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, fileSize: blob.size, contentType: 'image/jpeg', kind: 'dispute-evidence' }),
    });
    if (!presignRes.ok) throw new Error(`presign ${presignRes.status}`);
    const { uploadUrl } = (await presignRes.json()) as { uploadUrl: string; objectKey: string };
    if (!uploadUrl) throw new Error('presign missing uploadUrl');
    const put = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      body: blob,
    });
    if (!put.ok) throw new Error(`vault upload ${put.status}`);
    // Presigned URL -> canonical object URL (signature stripped).
    return uploadUrl.split('?')[0]!;
  }

  async function cancelClaim(): Promise<void> {
    if (!dispute) return;
    setBusy(true);
    const seq = loadSeq.current;
    try {
      await disputeApi(tenant).cancelClaim(dispute.id);
      if (!aliveRef.current || seq !== loadSeq.current) return;
      await load();
    } catch (err) {
      if (!aliveRef.current || seq !== loadSeq.current) return;
      setError(err instanceof Error ? err.message : 'ยกเลิกข้อพิพาทไม่สำเร็จ');
      setErrorCode('DISPUTE_CANCEL_FAILED');
    } finally {
      if (aliveRef.current && seq === loadSeq.current) setBusy(false);
    }
  }

  if (state === 'LIFF_INIT') return <p>กำลังโหลดศูนย์ข้อพิพาท…</p>;

  return (
    <div>
      <h1>ข้อพิพาท & Escrow Protection</h1>
      {state === 'ERROR' && (
        <p role="alert">
          {error ?? 'เกิดข้อผิดพลาด'}{errorCode ? ` [${errorCode}]` : ''}{' '}
          <button type="button" onClick={() => void load()}>
            ลองใหม่
          </button>
        </p>
      )}
      {state === 'LOADING' && <p>กำลังบีบอัด/ส่งข้อมูล…</p>}
      <EscrowStatusCard escrow={escrow} dispute={dispute} />
      {!dispute && (state === 'IDLE' || state === 'ERROR') && (
        <DisputeFilingForm orderId={orderId} netAmount={netAmount} busy={busy} error={state === 'ERROR' ? error : null} onSubmit={submit} onCompressed={stageEvidence} />
      )}
      {dispute && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void cancelClaim();
          }}
        >
          <button type="submit" disabled={busy || dispute.status === 'CANCELLED_BY_BUYER'}>
            ยกเลิกข้อพิพาท (คืนสถานะพักเงิน)
          </button>
        </form>
      )}
    </div>
  );
}

export default function LiffDisputeCenterPage() {
  return (
    <Suspense fallback={<p>กำลังโหลดศูนย์ข้อพิพาท…</p>}>
      <DisputeCenterInner />
    </Suspense>
  );
}
