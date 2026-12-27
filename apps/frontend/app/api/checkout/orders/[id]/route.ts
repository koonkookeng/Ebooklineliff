// SSOT Phase 016 — Order detail proxy (Next.js → NestJS, auth passthrough)
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const backend = backendBaseUrl();
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  const { id } = await ctx.params;
  try {
    const res = await fetch(`${backend}/api/v1/checkout/orders/${encodeURIComponent(id)}`, { headers: { ...(h), ...clientIpHeaders(req) } });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Checkout service unavailable' }, { status: 503 });
  }
}
