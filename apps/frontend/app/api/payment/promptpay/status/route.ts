// SSOT Phase 013 §6 — QR status proxy (lazy expiry read)
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  const orderId = new URL(req.url).searchParams.get('orderId') ?? '';
  try {
    const res = await fetch(`${backend}/api/v1/payment/promptpay/status?orderId=${encodeURIComponent(orderId)}`, { headers: { ...(h), ...clientIpHeaders(req) } });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'QR service unavailable' }, { status: 503 });
  }
}
