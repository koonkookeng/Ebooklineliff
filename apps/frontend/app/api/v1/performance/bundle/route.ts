// SSOT Phase 029 Task 3 — Bundle guard status proxy (public CI badge read)
// Canonical: apps/frontend/app/api/v1/performance/bundle/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  try {
    const res = await fetch(`${backend}/api/v1/performance/bundle`, {
      method: 'GET',
      headers: { ...clientIpHeaders(req), Accept: 'application/json' },
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Performance service unavailable' }, { status: 503 });
  }
}
