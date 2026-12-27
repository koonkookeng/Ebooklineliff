// SSOT Phase 076 §6 — Fulfillment ledger proxy (tenant-isolated)
// Canonical: apps/frontend/app/api/v1/fulfillment/queue/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const tenant = url.searchParams.get('tenant') ?? 'default';
  const status = url.searchParams.get('status') ?? '';
  const page = url.searchParams.get('page') ?? '1';
  const limit = url.searchParams.get('limit') ?? '20';

  const headers: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) headers['authorization'] = auth;
  if (cookie) headers['cookie'] = cookie;

  try {
    const res = await fetch(
      `${backend}/api/v1/fulfillment/queue?status=${encodeURIComponent(status)}&page=${page}&limit=${limit}`,
      { headers: { ...headers, ...clientIpHeaders(req) } },
    );
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Fulfillment service unavailable' }, { status: 503 });
  }
}
