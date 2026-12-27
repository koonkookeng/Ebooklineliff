// SSOT Phase 103 — Assign ticket proxy (moderator JWT)
// Canonical: apps/frontend/app/api/v1/support/tickets/[id]/assign/route.ts
import { backendBaseUrl } from '../../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/support/tickets/${encodeURIComponent((await params).id)}/assign`, {
      method: 'POST',
      headers: { ...(h), ...clientIpHeaders(req) },
      body: JSON.stringify({}),
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Support service unavailable' }, { status: 503 });
  }
}