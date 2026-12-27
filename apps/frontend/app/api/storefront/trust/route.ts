// SSOT screenshot/0_home/home.md — Public storefront trust proxy.
// Canonical: apps/frontend/app/api/storefront/trust/route.ts
import { backendBaseUrl } from '../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { forwardContextHeaders } from '../../../../lib/context-headers';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const tenantId = url.searchParams.get('tenantId') ?? url.searchParams.get('tenant') ?? req.headers.get('x-tenant-id') ?? 'default';
  const backend = backendBaseUrl();
  try {
    const res = await fetch(
      `${backend}/api/v1/storefront/trust?tenantId=${encodeURIComponent(tenantId)}`,
      {
        headers: { ...clientIpHeaders(req),
          Accept: 'application/json',
          'x-tenant-id': tenantId,
          ...forwardContextHeaders(req),
        },
        cache: 'no-store',
      },
    );
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: 'Trust service unavailable' }, { status: 503 });
  }
}
