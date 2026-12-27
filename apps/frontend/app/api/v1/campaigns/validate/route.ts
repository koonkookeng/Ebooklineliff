// SSOT Phase 117 Task 6 — coupon validate proxy (edge shield server-side)
// Canonical: apps/frontend/app/api/v1/campaigns/validate/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

async function forward(req: Request, path: string) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const h: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  const body = await req.json().catch(() => null);
  const res = await fetch(`${backend}${path}`, { method: 'POST', headers: { ...(h), ...clientIpHeaders(req) }, body: JSON.stringify(body) });
  return NextResponse.json(await res.json().catch(() => null), { status: res.status });
}

export async function POST(req: Request) {
  try {
    return await forward(req, '/api/v1/campaigns/validate');
  } catch {
    return NextResponse.json({ message: 'Coupon validation unavailable' }, { status: 503 });
  }
}
