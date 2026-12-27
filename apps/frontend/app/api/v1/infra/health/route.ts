// SSOT Phase 127 §2 — DR health proxy (fail-open passthrough)
// Canonical: apps/frontend/app/api/v1/infra/health/route.ts
// (Phase 029 performance-proxy precedent; backend owns the redacted verdict.)
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  try {
    const res = await fetch(`${backend}/api/v1/infra/health`, {
      method: 'GET',
      headers: { ...clientIpHeaders(req), Accept: 'application/json' },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ reachable: false }, { status: 503 });
  }
}
