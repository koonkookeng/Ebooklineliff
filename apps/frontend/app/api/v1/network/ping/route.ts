// SSOT Phase 069 — network ping proxy (no-store passthrough, <100 bytes).
// Canonical: apps/frontend/app/api/v1/network/ping/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const tenantId = new URL(req.url).searchParams.get('tenantId');
  try {
    const res = await fetch(
      `${backend}/api/v1/network/ping${tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : ''}`,
      { headers: clientIpHeaders(req), cache: 'no-store' },
    );
    const data = await res.json().catch(() => null);
    const out = NextResponse.json(data, { status: res.status });
    out.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    return out;
  } catch {
    return NextResponse.json({ message: 'Network service unavailable' }, { status: 503 });
  }
}
