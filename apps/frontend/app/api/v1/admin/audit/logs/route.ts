// SSOT Phase 118 — audit console read proxies (logs/verify)
// Canonical: apps/frontend/app/api/v1/admin/audit/logs/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function getHeaders(req: Request): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/json' };
  // Only the edge/JWT-derived header is trusted. The ?tenant= query is
  // client-controlled and must never override the authenticated tenant.
  const tenant = req.headers.get('x-tenant-id');
  if (tenant) h['x-tenant-id'] = tenant;
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  return h;
}

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const forward = new URLSearchParams();
  for (const k of ['actorId', 'actionCategory', 'integrityStatus', 'page', 'limit']) {
    const v = url.searchParams.get(k);
    if (v) forward.set(k, v);
  }
  try {
    const res = await fetch(`${backend}/api/v1/admin/audit/logs?${forward.toString()}`, { headers: { ...(getHeaders(req)), ...clientIpHeaders(req) } });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Audit logs unavailable' }, { status: 503 });
  }
}
