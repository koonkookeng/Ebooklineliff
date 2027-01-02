// SSOT Phase 112 Task 7 — admin moderation review proxy (atomic overrule)
// Canonical: apps/frontend/app/api/v1/admin/moderation/review/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';
import { forwardContextHeaders } from '@/lib/context-headers';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const h: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const body = await req.json().catch(() => null);
    const res = await fetch(`${backend}/api/v1/admin/moderation/review`, { method: 'POST', headers: { ...(h), ...forwardContextHeaders(req), ...clientIpHeaders(req) }, body: JSON.stringify(body) });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Moderation review unavailable' }, { status: 503 });
  }
}
