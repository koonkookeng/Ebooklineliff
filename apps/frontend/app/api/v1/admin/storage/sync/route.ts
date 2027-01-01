// SSOT Phase 123 Task 7 — lifecycle sync proxy (admin scope)
// Canonical: apps/frontend/app/api/v1/admin/storage/sync/route.ts
// Resolves BACKEND_URL through backendBaseUrl() (Phase 169 URL SSOT).
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

// Edge middleware verifies the session/JWT and forwards its tenant claim as
// x-tenant-id. A client-controlled ?tenant= must never override that value.
function tenantOf(req: Request): string {
  const trusted = req.headers.get('x-tenant-id');
  if (trusted?.trim()) return trusted.trim();
  return new URL(req.url).searchParams.get('tenant') ?? 'default';
}

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const tenant = tenantOf(req);
  const h: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${backend}/api/v1/admin/storage/sync`, { method: 'POST', headers: { ...(h), ...clientIpHeaders(req) }, body: JSON.stringify(body) });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Lifecycle sync unavailable' }, { status: 503 });
  }
}
