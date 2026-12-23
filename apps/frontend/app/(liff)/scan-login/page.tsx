// SSOT Phase 166 + screenshot/5_scanlogin/5_scanlogin.md + allpage.md หน้า 5/92
// Canonical: apps/frontend/app/(liff)/scan-login/page.tsx
// Thin server shell: reads the deep link (?qrToken= &e= &tenant=) and the
// request headers, then mounts the client flow. Camera/state logic lives in
// ScanLoginFlow so this file stays free of hooks and browser APIs.
import { headers } from 'next/headers';
import { ScanLoginFlow } from '../../../components/auth/ScanLoginFlow';

interface ScanLoginPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function ScanLoginPage({ searchParams }: ScanLoginPageProps) {
  const params = (await searchParams) ?? {};
  const headerStore = await headers();

  const qrToken = first(params.qrToken) ?? '';
  const envelope = first(params.e);
  const tenant = first(params.tenant) ?? headerStore.get('x-tenant') ?? 'default';
  const liffId =
    headerStore.get('x-liff-id') ??
    process.env.NEXT_PUBLIC_DEFAULT_LIFF_ID ??
    process.env.NEXT_PUBLIC_LIFF_ID ??
    process.env.NEXT_PUBLIC_LINE_LIFF_ID ??
    '';

  // Forwarded IP is only ever rendered masked by the client (maskIp).
  const forwardedFor = headerStore.get('x-forwarded-for');
  const clientIp = forwardedFor ? forwardedFor.split(',')[0]?.trim() ?? null : headerStore.get('x-real-ip');
  const primaryColor = headerStore.get('x-primary-color') ?? '#10b981';

  return (
    <ScanLoginFlow
      qrToken={qrToken}
      envelope={envelope}
      tenant={tenant}
      liffId={liffId}
      clientIp={clientIp}
      primaryColor={primaryColor}
    />
  );
}
