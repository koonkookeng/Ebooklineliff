// SSOT Phase 093 — Adaptive next-question proxy (member JWT)
// Canonical: apps/frontend/app/api/v1/adaptive/next/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const lessonId = url.searchParams.get('lessonId') ?? '';
  const tenant = url.searchParams.get('tenant') ?? 'default';
  const h: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  try {
    const res = await fetch(`${backend}/api/v1/adaptive/next?lessonId=${encodeURIComponent(lessonId)}`, {
      headers: { ...(h), ...clientIpHeaders(req) },
      cache: 'no-store',
    });
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Adaptive testing unavailable' }, { status: 503 });
  }
}
