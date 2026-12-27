// SSOT Phase 094 — Copilot job status proxy
// Canonical: apps/frontend/app/api/v1/copilot/job/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const jobId = url.searchParams.get('jobId') ?? '';
  const tenant = url.searchParams.get('tenant') ?? 'default';
  const h: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/copilot/job?jobId=${encodeURIComponent(jobId)}`, {
      headers: { ...(h), ...clientIpHeaders(req) },
      cache: 'no-store',
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Co-pilot unavailable' }, { status: 503 });
  }
}
