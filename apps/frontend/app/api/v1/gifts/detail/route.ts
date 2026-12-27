// SSOT Phase 089 — Gift detail + mine proxies
// Canonical: apps/frontend/app/api/v1/gifts/detail/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const code = new URL(req.url).searchParams.get('code') ?? '';
  try {
    const res = await fetch(`${backend}/api/v1/gifts/detail?code=${encodeURIComponent(code)}`, {
      headers: { ...clientIpHeaders(req), Accept: 'application/json' },
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Gift service unavailable' }, { status: 503 });
  }
}
