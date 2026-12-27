// SSOT Phase 101 — Enriched chat send proxy (member JWT)
// Canonical: apps/frontend/app/api/v1/live/sessions/[id]/chat/send/route.ts
import { backendBaseUrl } from '../../../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const backend = backendBaseUrl();
  const body = await req.json().catch(() => null);
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'x-tenant-id': new URL(req.url).searchParams.get('tenant') ?? 'default' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/live/sessions/${encodeURIComponent((await params).id)}/chat/send`, {
      method: 'POST',
      headers: { ...(h), ...clientIpHeaders(req) },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Live service unavailable' }, { status: 503 });
  }
}
