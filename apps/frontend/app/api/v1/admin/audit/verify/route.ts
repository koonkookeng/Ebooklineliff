// SSOT Phase 118 — audit chain verify proxy
// Canonical: apps/frontend/app/api/v1/admin/audit/verify/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const take = url.searchParams.get('take') ?? '1000';
  // ?tenant= is client-controlled; only the edge/JWT header is forwarded.
  const tenant = req.headers.get('x-tenant-id');
  const h: Record<string, string> = { Accept: 'application/json' };
  if (tenant) h['x-tenant-id'] = tenant;
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/admin/audit/verify?take=${encodeURIComponent(take)}`, { headers: { ...(h), ...clientIpHeaders(req) } });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Chain verify unavailable' }, { status: 503 });
  }
}
