// SSOT Phase 084 BDD-2 — Magic-link recover proxy (public: token is the auth)
// Canonical: apps/frontend/app/api/v1/abandoned-cart/recover/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const body = await req.json().catch(() => null);
  try {
    const res = await fetch(`${backend}/api/v1/abandoned-cart/recover`, {
      method: 'POST',
      headers: { ...clientIpHeaders(req), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ success: false, message: 'Recovery service unavailable', cartSession: null }, { status: 503 });
  }
}
