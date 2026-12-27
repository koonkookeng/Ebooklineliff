// SSOT Phase 010 §6 — Storefront feed proxy (tenant passthrough, cached 5 min upstream)
import { backendBaseUrl } from '../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { forwardContextHeaders } from '../../../../lib/context-headers';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const tenantId = url.searchParams.get('tenantId') ?? req.headers.get('x-tenant-id') ?? '';
  const backend = backendBaseUrl();
  try {
    const res = await fetch(`${backend}/api/v1/storefront/feed?tenantId=${encodeURIComponent(tenantId)}`, {
      headers: { ...clientIpHeaders(req), 'x-tenant-id': tenantId, ...forwardContextHeaders(req) },
      cache: 'no-store',
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      {
        banners: [],
        categories: [],
        featuredProducts: [],
        bestsellerProducts: [],
        newReleases: [],
        sections: [],
      },
      { status: 200 },
    );
  }
}
