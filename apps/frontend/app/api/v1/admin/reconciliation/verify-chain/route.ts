// SSOT Phase 115 Task 7 — hash-chain verify proxy
// Canonical: apps/frontend/app/api/v1/admin/reconciliation/verify-chain/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const h: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/admin/reconciliation/verify-chain`, { headers: { ...(h), ...clientIpHeaders(req) } });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Chain verify unavailable' }, { status: 503 });
  }
}
