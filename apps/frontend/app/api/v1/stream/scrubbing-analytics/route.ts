// SSOT Phase 058 §7.1 — scrubbing-analytics proxy (202 beacon, JWT passthrough).
// Canonical: apps/frontend/app/api/v1/stream/scrubbing-analytics/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const body = await req.json().catch(() => null);
  const h: Record<string, string> = { 'content-type': 'application/json' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/stream/scrubbing-analytics`, {
      method: 'POST',
      headers: { ...(h), ...clientIpHeaders(req) },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({ recorded: res.ok }));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ recorded: false }, { status: 202 });
  }
}
