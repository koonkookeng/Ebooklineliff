// SSOT screenshot/allpage.md p20 (/checkout/slip-upload) + Phase 166 design system.
// Canonical: apps/frontend/app/(liff)/checkout/slip-upload/page.tsx
// Thin server shell: reads order context from query params, then mounts the
// client slip-upload island. Verification/upload wiring stays in the client
// (useSlipVerification + real APIs) so this file remains hook-free.
import { SlipUploadClient } from './slip-upload-client';

interface SlipUploadPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default async function LiffSlipUploadPage({ searchParams }: SlipUploadPageProps) {
  const params = (await searchParams) ?? {};
  const orderId = first(params.orderId);
  const tenantId = first(params.tenantId) || first(params.tenant) || 'default';
  const tenantName = first(params.tenantName) || 'แพลตฟอร์ม';
  const amount = Number(first(params.amount) || '0');

  return (
    <SlipUploadClient
      orderId={orderId}
      tenantId={tenantId}
      tenantName={tenantName}
      amount={Number.isFinite(amount) ? amount : 0}
    />
  );
}
