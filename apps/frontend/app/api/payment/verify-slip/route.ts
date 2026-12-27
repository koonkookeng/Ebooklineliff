// SSOT Phase 012 BDD — Slip verify proxy (<1s atomic path)
import { backendBaseUrl } from '../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function passthrough(req: Request): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  const tenant = req.headers.get('x-tenant-id') ?? new URL(req.url).searchParams.get('tenantId');
  if (tenant) h['x-tenant-id'] = tenant;
  return h;
}

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  try {
    const body = await req.json();
    const res = await fetch(`${backend}/api/v1/payment/verify-slip`, { method: 'POST', headers: { ...(passthrough(req)), ...clientIpHeaders(req) }, body: JSON.stringify(body) });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Verification service unavailable' }, { status: 503 });
  }
}