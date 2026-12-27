// SSOT Phase 019 §6 — Receipt detail proxy (auth passthrough)
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request, ctx: { params: Promise<{ orderId: string }> }) {
  const backend = backendBaseUrl();
  try {
    const { orderId } = await ctx.params;
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    const auth = req.headers.get('authorization');
    const cookie = req.headers.get('cookie');
    if (auth) h['authorization'] = auth;
    if (cookie) h['cookie'] = cookie;
    const res = await fetch(`${backend}/api/receipts/order/${encodeURIComponent(orderId)}`, { headers: { ...(h), ...clientIpHeaders(req) } });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Receipt service unavailable' }, { status: 503 });
  }
}
