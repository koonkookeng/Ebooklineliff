// SSOT Phase 039 Task 39.5 — Reader chunk proxy (public LIFF read, edge-first)
// Canonical: apps/frontend/app/api/reader/chunk/route.ts
// - Forwards tenantId/productId/page to the NestJS edge gateway
//   (GET /api/v1/reader/edge/chunk) using BACKEND_URL via backendBaseUrl();
//   no auth round-trip so canvas renders <10ms.
// - ADR-040 compat: tenantId optional (backend Zod defaults to 'default'),
//   keeping the Phase 000 CanvasReader path working.
// - Forwards the caller's Authorization/Cookie so the backend can resolve
//   identity: the edge route grants full pages only to entitled readers and
//   caps everyone else at previewPages (F-001/C-025).
// - 404/503 pass through so the hook can enter ERROR + IndexedDB fallback.
import { backendBaseUrl } from '../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const tenantId = url.searchParams.get('tenantId');
  const productId = url.searchParams.get('productId');
  const page = url.searchParams.get('page');
  if (!productId || !page) {
    return NextResponse.json({ message: 'Missing chunk identity' }, { status: 400 });
  }
  const headers: Record<string, string> = {};
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) headers['authorization'] = auth;
  if (cookie) headers['cookie'] = cookie;
  try {
    const qs =
      `${tenantId ? `tenantId=${encodeURIComponent(tenantId)}&` : ''}` +
      `productId=${encodeURIComponent(productId)}&page=${encodeURIComponent(page)}`;
    const res = await fetch(`${backend}/api/v1/reader/edge/chunk?${qs}`, { headers: { ...headers, ...clientIpHeaders(req) } });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Edge chunk unavailable' }, { status: 503 });
  }
}
