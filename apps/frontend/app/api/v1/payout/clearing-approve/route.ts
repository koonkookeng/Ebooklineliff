// SSOT Phase 086 Task 7 — Bulk approve proxy (admin, enforced server-side)
// Canonical: apps/frontend/app/api/v1/payout/clearing-approve/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const body = await req.json().catch(() => null);
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/payout/clearing-approve`, {
      method: 'POST',
      headers: { ...(h), ...clientIpHeaders(req) },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Payout service unavailable' }, { status: 503 });
  }
}
