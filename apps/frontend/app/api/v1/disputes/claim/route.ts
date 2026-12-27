// SSOT Phase 113 Task 6 — dispute buyer-lane proxies
// Canonical: apps/frontend/app/api/v1/disputes/claim/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function authHeaders(req: Request, tenant: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  return h;
}

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  try {
    const body = await req.json().catch(() => null);
    const res = await fetch(`${backend}/api/v1/disputes/claim`, { method: 'POST', headers: { ...(authHeaders(req, tenant)), ...clientIpHeaders(req) }, body: JSON.stringify(body) });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Dispute claim unavailable' }, { status: 503 });
  }
}
