// SSOT Phase 166 — /preview/[productId] (Sovereign Apex Preview Vault)
// Thin server entry: metadata + client island. Real backend wiring lives in PreviewVaultClient.
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PreviewVaultClient } from '../../../../components/preview/PreviewVaultClient';

export const metadata: Metadata = {
  title: 'Sovereign Apex — ทดลองอ่านก่อนซื้อ',
  description: 'ดูตัวอย่างเนื้อหาก่อนซื้อบน Sovereign Apex พร้อมลายน้ำและขีดจำกัดตามสิทธิ์ของระบบ',
};

export default function LiffPreviewPage() {
  return (
    <Suspense
      fallback={
        <main
          style={{ minHeight: '100dvh', background: '#070d1a', color: '#e8eef7' }}
          aria-busy="true"
          aria-label="กำลังโหลดหน้าตัวอย่าง"
        />
      }
    >
      <PreviewVaultClient />
    </Suspense>
  );
}
