// SSOT Phase 123 Task 7 — lifecycle rules proxy (admin scope)
// Canonical: apps/frontend/app/api/v1/admin/storage/rules/route.ts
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

function getHeaders(req: Request, tenant: string): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  return h;
}

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const tenant = tenantOf(req);
  const bucket = url.searchParams.get('bucket') ?? 'omni-commerce-vault';
  try {
    const res = await fetch(
      `${backend}/api/v1/admin/storage/rules?bucketName=${encodeURIComponent(bucket)}`,
      { headers: { ...(getHeaders(req, tenant)), ...clientIpHeaders(req) } },
    );
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Lifecycle rules unavailable' }, { status: 503 });
  }
}

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const tenant = tenantOf(req);
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${backend}/api/v1/admin/storage/rules`, {
      method: 'POST',
      headers: { ...clientIpHeaders(req), ...getHeaders(req, tenant), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Lifecycle update unavailable' }, { status: 503 });
  }
}
