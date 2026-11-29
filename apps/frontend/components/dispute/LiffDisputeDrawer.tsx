// SSOT Phase 113 §6.1 — LINE LIFF dispute drawer (R2 direct-upload evidence)
// Canonical: apps/frontend/components/dispute/LiffDisputeDrawer.tsx
// Wraps DisputeFilingForm with submit/upload states + the §8 presign → PUT lane.
// Zero new deps (React + existing dispute client only).
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DisputeFilingForm } from './DisputeFilingForm';
import { disputeApi } from '../../lib/dispute/dispute-client';

export interface LiffDisputeDrawerProps {
  orderId: string;
  netAmount: number;
  onSuccess: () => void;
}

type FilingBody = {
  orderId: string;
  reason: string;
  description: string;
  evidenceImageUrls: string[];
  requestedRefundAmount: number;
};

const TENANT = 'default';

/** §8 zero-egress lane: presign → direct PUT → canonical object URL. */
async function stageEvidence(blob: Blob, orderId: string): Promise<string> {
  const fileName = `dispute-${orderId}-${Date.now().toString(36)}.jpg`;
  const res = await fetch(`/api/builder/presign-upload?tenant=${encodeURIComponent(TENANT)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName, fileSize: blob.size, contentType: 'image/jpeg', kind: 'dispute-evidence' }),
  });
  if (!res.ok) throw new Error(`presign ${res.status}`);
  const { uploadUrl } = (await res.json()) as { uploadUrl: string; objectKey: string };
  if (!uploadUrl) throw new Error('presign missing uploadUrl');
  const put = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/jpeg' },
    body: blob,
  });
  if (!put.ok) throw new Error(`vault upload ${put.status}`);
  return uploadUrl.split('?')[0]!;
}

export function LiffDisputeDrawer({ orderId, netAmount, onSuccess }: LiffDisputeDrawerProps) {
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const aliveRef = useRef(true);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (successTimer.current) clearTimeout(successTimer.current);
    };
  }, []);

  const handleCompressed = useCallback(async (blob: Blob): Promise<string> => {
    setUploading(true);
    try {
      return await stageEvidence(blob, orderId);
    } finally {
      if (aliveRef.current) setUploading(false);
    }
  }, [orderId]);

  const handleSubmit = useCallback(async (body: FilingBody): Promise<void> => {
    setSubmitting(true);
    setError(null);
    try {
      await disputeApi(TENANT).fileClaim(body);
      if (!aliveRef.current) return;
      setSubmitted(true);
      successTimer.current = setTimeout(() => {
        if (aliveRef.current) onSuccess();
      }, 1500);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(err instanceof Error ? err.message : 'ส่งข้อพิพาทไม่สำเร็จ');
    } finally {
      if (aliveRef.current) setSubmitting(false);
    }
  }, [onSuccess]);

  if (submitted) {
    return (
      <div role="status">
        <h3>ยื่นคำร้องขอคืนเงินเรียบร้อยแล้ว</h3>
        <p>ระบบพักเงิน Escrow ไว้เรียบร้อยแล้ว แอดมินจะตรวจสอบภายใน 24 ชม.</p>
      </div>
    );
  }

  return (
    <div>
      <h2>ยื่นข้อพิพาท & ขอคืนเงิน (Escrow Protection)</h2>
      {(uploading || submitting) && <p role="status">กำลังบีบอัด/อัปโหลดหลักฐานและส่งข้อมูล…</p>}
      <DisputeFilingForm
        orderId={orderId}
        netAmount={netAmount}
        busy={uploading || submitting}
        error={error}
        onSubmit={handleSubmit}
        onCompressed={handleCompressed}
      />
    </div>
  );
}

export default LiffDisputeDrawer;
