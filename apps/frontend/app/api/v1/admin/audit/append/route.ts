// SSOT Phase 118 — audit append proxy (admin actions; in-txn preferred)
// Canonical: apps/frontend/app/api/v1/admin/audit/append/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';
import { forwardContextHeaders } from '@/lib/context-headers';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  // ?tenant= is client-controlled; only the edge/JWT header is forwarded.
  const tenant = req.headers.get('x-tenant-id');
  const h: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (tenant) h['x-tenant-id'] = tenant;
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const body = await req.json().catch(() => null);
    const res = await fetch(`${backend}/api/v1/admin/audit/append`, { method: 'POST', headers: { ...(h), ...forwardContextHeaders(req), ...clientIpHeaders(req) }, body: JSON.stringify(body) });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Audit append unavailable' }, { status: 503 });
  }
}
