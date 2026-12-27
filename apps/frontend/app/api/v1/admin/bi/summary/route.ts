// SSOT Phase 116 — executive BI read proxies (summary/cohort/breakdown)
// Canonical: apps/frontend/app/api/v1/admin/bi/summary/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function getHeaders(req: Request, tenant: string): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  return h;
}

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const tenant = url.searchParams.get('tenant') ?? 'default';
  const timeRange = url.searchParams.get('timeRange') ?? 'LAST_30_DAYS';
  try {
    const res = await fetch(
      `${backend}/api/v1/admin/analytics/summary?timeRange=${encodeURIComponent(timeRange)}`,
      { headers: { ...(getHeaders(req, tenant)), ...clientIpHeaders(req) } },
    );
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'BI summary unavailable' }, { status: 503 });
  }
}
