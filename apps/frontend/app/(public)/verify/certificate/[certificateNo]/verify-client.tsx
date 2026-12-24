// SSOT Phase 105 Task 7 — Verify client island (5-state, retry, PDF busy)
// Canonical: apps/frontend/app/(public)/verify/certificate/[certificateNo]/verify-client.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import type { CertificateVerificationPayload } from '@repo/shared';
import { useCertificateVerification } from '../../../../../hooks/useCertificateVerification';
import { CertificateVerifyView } from '../../../../../components/certificate/CertificateVerifyView';

export function VerifyClient({
  certificateNo,
  hash,
  initial,
}: {
  certificateNo: string;
  hash?: string;
  initial: CertificateVerificationPayload | null;
}) {
  const { status, payload, error, busy, retry } = useCertificateVerification(certificateNo, hash, initial);

  if (status === 'LIFF_INIT') {
    return (
      <div
        className="rounded-2xl border border-slate-700/60 bg-slate-900/85 p-6 sm:p-8 space-y-4 animate-pulse shadow-[0_20px_60px_rgba(2,6,23,0.45)]"
        aria-busy="true"
        aria-label="กำลังตรวจสอบใบรับรอง"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="h-5 w-40 bg-slate-800 rounded" />
          <div className="h-7 w-24 bg-emerald-900/40 rounded-full border border-emerald-500/20" />
        </div>
        <div className="h-40 bg-slate-800/90 rounded-xl border border-slate-700/50" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="h-14 bg-slate-800/80 rounded-lg" />
          <div className="h-14 bg-slate-800/80 rounded-lg" />
        </div>
        <div className="h-4 w-1/2 bg-slate-800 rounded" />
        <p className="text-xs text-slate-500">กำลังตรวจสอบความถูกต้องของใบรับรองจากเซิร์ฟเวอร์…</p>
      </div>
    );
  }

  if (status === 'ERROR' && !payload) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-8 text-center shadow-[0_20px_60px_rgba(2,6,23,0.45)]" role="alert">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-rose-400/30 bg-rose-500/10 text-rose-300">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" d="M12 7v5m0 4h.01" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-white">ไม่สามารถตรวจสอบใบรับรองได้</h2>
        <p className="mt-2 text-sm text-rose-200/90">{error ?? 'เกิดข้อผิดพลาดชั่วคราว กรุณาลองใหม่อีกครั้ง'}</p>
        <p className="mt-2 text-xs text-slate-400">เลขที่อ้างอิง: <span className="font-mono text-slate-300">{certificateNo}</span></p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors"
          >
            ลองตรวจสอบอีกครั้ง
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-slate-600 bg-slate-900/60 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors"
          >
            กลับหน้าหลัก
          </Link>
        </div>
      </div>
    );
  }

  if (status === 'LOADING' && !payload) {
    return (
      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/85 p-6 sm:p-8 space-y-4" aria-busy="true">
        <div className="flex items-center gap-3 text-emerald-300">
          <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
            <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="text-sm font-medium">กำลังตรวจสอบใบรับรอง…</span>
        </div>
        <div className="h-24 bg-slate-800/70 rounded-xl animate-pulse" />
        <div className="h-4 w-2/3 bg-slate-800/70 rounded animate-pulse" />
      </div>
    );
  }

  return <CertificateVerifyView payload={payload} certificateNo={certificateNo} pdfBusy={busy} />;
}
