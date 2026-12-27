// SSOT Phase 017 §6 — One-click buy proxy (double-click guarded client-side)
import { backendBaseUrl } from '../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  try {
    const body = await req.json();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    const auth = req.headers.get('authorization');
    const cookie = req.headers.get('cookie');
    if (auth) h['authorization'] = auth;
    if (cookie) h['cookie'] = cookie;
    const res = await fetch(`${backend}/api/v1/wallet/one-click-buy`, { method: 'POST', headers: { ...(h), ...clientIpHeaders(req) }, body: JSON.stringify(body) });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Wallet service unavailable' }, { status: 503 });
  }
}
