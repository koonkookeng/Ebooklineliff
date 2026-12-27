// SSOT Phase 009 §6.1 — Catalog faceted-search proxy (URL-synced, ISR-friendly)
import { backendBaseUrl } from '../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const backend = backendBaseUrl();
  try {
    const res = await fetch(`${backend}/api/v1/search/catalog?${url.searchParams.toString()}`, {
      headers: { ...clientIpHeaders(req),
        'x-tenant-id': req.headers.get('x-tenant-id') ?? '',
      },
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { items: [], facets: [], totalCount: 0, hasNextPage: false, nextCursor: null },
      { status: 200 },
    );
  }
}
