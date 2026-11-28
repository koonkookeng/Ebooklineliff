// SSOT Phase 048 §6.1 — LIFF public certificate verification route
// Canonical: apps/frontend/app/(liff)/verify/cert/[id]/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type CertState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface CertData {
  isValid: boolean;
  certificateNo?: string;
  recipientName?: string;
  courseTitle?: string;
  issuedAt?: string;
  digitalSignatureHash?: string;
  message?: string;
}

async function fetchCertData(id: string): Promise<CertData | null> {
  try {
    const res = await fetch(`/api/certificate/verify?certNo=${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as CertData;
  } catch {
    return null;
  }
}

export function CertificateVerifyPage({ id }: { id: string }) {
  const [state, setState] = useState<CertState>('LIFF_INIT');
  const [data, setData] = useState<CertData | null>(null);

  const load = useCallback(async () => {
    setState('LOADING');
    const result = await fetchCertData(id);
    setData(result);
    setState(result ? 'SUCCESS' : 'ERROR');
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === 'LIFF_INIT' || state === 'LOADING') {
    return <main className="p-6" aria-busy="true">กำลังตรวจสอบใบรับรอง…</main>;
  }

  if (state === 'ERROR' || !data) {
    return (
      <main className="p-6 text-center" role="alert">
        <p className="text-sm text-gray-700">ตรวจสอบใบรับรองไม่สำเร็จ</p>
        <button type="button" onClick={() => void load()} className="mt-3 rounded-full border px-4 py-1.5 text-sm">
          ลองใหม่
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md space-y-3 p-5" data-ui-state={state}>
      <h1 className="text-lg font-bold">ใบรับรอง {data.certificateNo ?? id}</h1>
      <p className="text-sm" aria-live="polite">
        {data.isValid ? '✅ ใบรับรองถูกต้อง' : '❌ ไม่พบใบรับรองนี้'}
      </p>
      {data.recipientName && <p className="text-sm">ชื่อ: {data.recipientName}</p>}
      {data.courseTitle && <p className="text-sm">หลักสูตร: {data.courseTitle}</p>}
      {data.issuedAt && <p className="text-xs text-gray-500">ออกเมื่อ: {data.issuedAt}</p>}
      {data.digitalSignatureHash && (
        <p className="break-all font-mono text-xs text-gray-500">ลายเซ็น: {data.digitalSignatureHash}</p>
      )}
    </main>
  );
}

export default function LiffVerifyCertPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  if (!id) return <main className="p-6">ไม่พบรหัสใบรับรอง</main>;
  return <CertificateVerifyPage id={id} />;
}
