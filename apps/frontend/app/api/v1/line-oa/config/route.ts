// SSOT Phase 034 Task 6 — OA public config proxy (logged-out LIFF opens)
// Canonical: apps/frontend/app/api/v1/line-oa/config/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  try {
    const res = await fetch(`${backend}/api/v1/line-oa/config?${qs}`, {
      headers: { ...clientIpHeaders(req), Accept: 'application/json' },
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'OA service unavailable' }, { status: 503 });
  }
}
