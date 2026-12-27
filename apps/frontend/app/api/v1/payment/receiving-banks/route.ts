// SSOT Phase 153 §2.3/§6 — LIFF checkout receiving-bank proxy.
// Canonical: apps/frontend/app/api/v1/payment/receiving-banks/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request): Promise<NextResponse> {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const headers: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) headers['authorization'] = auth;
  if (cookie) headers['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/payment/receiving-banks`, { headers: { ...headers, ...clientIpHeaders(req) } });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Payment service unavailable' }, { status: 503 });
  }
}
