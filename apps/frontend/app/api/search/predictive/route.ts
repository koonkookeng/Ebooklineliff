// SSOT Phase 009 §6.1 — LIFF predictive proxy (tenant header passthrough, R2 zero-egress images)
import { backendBaseUrl } from '../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get('q') ?? '';
  const limit = url.searchParams.get('limit') ?? '5';
  const backend = backendBaseUrl();
  try {
    const forwarded: Record<string, string> = {};
    for (const name of ['x-persona-type', 'x-2fa-verified', 'x-locale', 'x-currency', 'x-country', 'x-idempotency-key']) {
      const value = req.headers.get(name);
      if (value) forwarded[name] = value;
    }
    const res = await fetch(
      `${backend}/api/v1/search/predictive?q=${encodeURIComponent(q)}&limit=${encodeURIComponent(limit)}`,
      {
        headers: { ...clientIpHeaders(req),
          'x-tenant-id': req.headers.get('x-tenant-id') ?? '',
          ...forwarded,
        },
        cache: 'no-store',
      },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
