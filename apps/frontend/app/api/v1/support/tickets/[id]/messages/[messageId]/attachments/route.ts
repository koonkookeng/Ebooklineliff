// SSOT Phase 103 Task 5 — Ticket attachment presigned-upload proxy (member JWT → R2 zero-egress)
// Canonical: apps/frontend/app/api/v1/support/tickets/[id]/messages/[messageId]/attachments/route.ts
import { backendBaseUrl } from '../../../../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; messageId: string }> },
) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const body = await req.json().catch(() => null);
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(
      `${backend}/api/v1/support/tickets/${encodeURIComponent((await params).id)}/messages/${encodeURIComponent((await params).messageId)}/attachments`,
      { method: 'POST', headers: { ...(h), ...clientIpHeaders(req) }, body: JSON.stringify(body) },
    );
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Support service unavailable' }, { status: 503 });
  }
}
