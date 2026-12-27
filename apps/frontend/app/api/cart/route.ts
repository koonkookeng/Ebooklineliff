// SSOT Phase 011 §6 — Cart read proxy (auth + tenant passthrough)
import { backendBaseUrl } from '../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function passthrough(req: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) headers['authorization'] = auth;
  if (cookie) headers['cookie'] = cookie;
  const tenant = req.headers.get('x-tenant-id') ?? new URL(req.url).searchParams.get('tenantId');
  if (tenant) headers['x-tenant-id'] = tenant;
  return headers;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const backend = backendBaseUrl();
  try {
    const res = await fetch(
      `${backend}/api/v1/cart?${url.searchParams.toString()}`,
      { headers: { ...(passthrough(req)), ...clientIpHeaders(req) } },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Cart service unavailable' }, { status: 503 });
  }
}
