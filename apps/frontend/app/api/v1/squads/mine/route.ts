// SSOT Phase 096 — Squad mine/detail proxies
// Canonical: apps/frontend/app/api/v1/squads/mine/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function forward(req: Request): { backend: string; h: Record<string, string> } {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const h: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  return { backend, h };
}

export async function GET(req: Request) {
  const { backend, h } = forward(req);
  try {
    const res = await fetch(`${backend}/api/v1/squads/mine`, { headers: { ...(h), ...clientIpHeaders(req) }, cache: 'no-store' });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Squad service unavailable' }, { status: 503 });
  }
}
