// SSOT Phase 085 — KYC submission + status proxies (self scope)
// Canonical: apps/frontend/app/api/v1/kyc/submit/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function passthrough(req: Request, tenant: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  return h;
}

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const body = await req.json().catch(() => null);
  try {
    const res = await fetch(`${backend}/api/v1/kyc/submit`, {
      method: 'POST',
      headers: { ...(passthrough(req, tenant)), ...clientIpHeaders(req) },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'KYC service unavailable' }, { status: 503 });
  }
}
