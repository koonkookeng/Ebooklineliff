// SSOT Phase 060 Task 2/4 — retina-chunk proxy (DPR variant passthrough).
// Canonical: apps/frontend/app/api/v1/reader/retina-chunk/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const params = new URL(req.url).searchParams;
  const query = new URLSearchParams();
  for (const k of ['productId', 'page', 'pageNumber', 'deviceDpr', 'dpr', 'cssWidth', 'width', 'cssHeight', 'height']) {
    const v = params.get(k);
    if (v !== null) query.set(k, v);
  }
  const h: Record<string, string> = {};
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/reader/retina-chunk?${query.toString()}`, { headers: { ...(h), ...clientIpHeaders(req) }, cache: 'no-store' });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Reader service unavailable' }, { status: 503 });
  }
}
