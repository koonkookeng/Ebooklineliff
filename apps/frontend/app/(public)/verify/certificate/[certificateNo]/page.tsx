// SSOT Phase 105 Task 6 — Public certificate verify page (no auth, QR entry)
// Canonical: apps/frontend/app/(public)/verify/certificate/[certificateNo]/page.tsx
// URL /verify/certificate/:certificateNo is separate from the LIFF page at
// /verify/cert/:id (which is what buildVerifyUrl/QR codes point to).
import React from 'react';
import type { Metadata } from 'next';
import type { CertificateVerificationPayload } from '@repo/shared';
import { VerifyClient } from './verify-client';
import { backendBaseUrl } from '../../../../../lib/backend-url';

interface PageProps {
  params: Promise<{ certificateNo: string }>;
  searchParams: Promise<{ hash?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { certificateNo } = await params;
  return {
    title: `ตรวจสอบใบรับรองเลขที่ ${certificateNo} | Official Certificate Verification`,
    description: `ระบบตรวจสอบความถูกต้องของใบรับรองอิเล็กทรอนิกส์สำหรับเลขที่ ${certificateNo}`,
    openGraph: {
      title: `Official Certificate Verification - ${certificateNo}`,
      description: 'ระบบยืนยันความถูกต้องของใบรับรองการจบหลักสูตรด้วยระบบดิจิทัล',
      type: 'website',
    },
  };
}

async function fetchVerifySSR(certificateNo: string, hash?: string): Promise<CertificateVerificationPayload | null> {
  const backend = backendBaseUrl();
  const q = hash ? `?hash=${encodeURIComponent(hash)}` : '';
  try {
    const res = await fetch(
      `${backend}/api/v1/public/certificates/verify/${encodeURIComponent(certificateNo)}${q}`,
      { cache: 'no-store' },
    );
    return (await res.json().catch(() => null)) as CertificateVerificationPayload | null;
  } catch {
    return null;
  }
}

export default async function CertificateVerifyPage({ params, searchParams }: PageProps) {
  const { certificateNo } = await params;
  const { hash } = await searchParams;
  const initial = await fetchVerifySSR(certificateNo, hash);

  return (
    <main className="min-h-screen bg-[#070d1a] text-slate-100 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(900px 500px at 75% -5%, rgba(16,185,129,0.18), transparent 60%), radial-gradient(700px 420px at 10% 10%, rgba(245,196,81,0.10), transparent 55%)' }} />
      <div className="w-full max-w-4xl mx-auto relative">
        <div className="mb-6 text-center">
          <p className="text-[11px] font-bold tracking-[0.22em] uppercase text-emerald-400/90">Sovereign Verification Portal</p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">ตรวจสอบใบรับรองดิจิทัล</h1>
          <p className="mt-2 text-sm text-slate-400 max-w-2xl mx-auto">ตรวจสอบความถูกต้องของใบรับรองจากเลขที่อ้างอิงและรหัสยืนยัน เพื่อความมั่นใจของผู้เรียน องค์กร และผู้ตรวจสอบ</p>
        </div>
        <VerifyClient certificateNo={certificateNo} hash={hash} initial={initial} />
        <p className="mt-5 text-center text-[11px] text-slate-500">หน้านี้เป็นหน้าตรวจสอบสาธารณะ · ไม่ต้องเข้าสู่ระบบ · ข้อมูลแสดงเฉพาะผลการยืนยันที่จำเป็น</p>
      </div>
    </main>
  );
}
