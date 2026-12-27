// SSOT Phase 116 — executive BI cohort proxy
// Canonical: apps/frontend/app/api/v1/admin/bi/cohort/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const tenant = url.searchParams.get('tenant') ?? 'default';
  const months = url.searchParams.get('months') ?? '6';
  const h: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/admin/analytics/cohort?months=${encodeURIComponent(months)}`, { headers: { ...(h), ...clientIpHeaders(req) } });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Cohort matrix unavailable' }, { status: 503 });
  }
}
