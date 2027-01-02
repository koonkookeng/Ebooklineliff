// SSOT Phase 153 §2.1/§6 — Admin finance proxy (receiving banks + slip queue).
// Canonical: apps/frontend/app/api/v1/admin/finance/[...path]/route.ts
// Single passthrough keeps auth/cookie/tenant headers intact; no secrets leak.
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';
import { forwardContextHeaders } from '@/lib/context-headers';

const BACKEND = backendBaseUrl();

async function forward(
  req: Request,
  ctx: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await ctx.params;
  const url = new URL(req.url);
  const tenant = url.searchParams.get('tenant') ?? req.headers.get('x-tenant-id') ?? 'DEFAULT';
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'x-tenant-id': tenant,
    ...forwardContextHeaders(req),
    ...clientIpHeaders(req),
  };
  for (const name of ['authorization', 'cookie', 'content-type']) {
    const value = req.headers.get(name);
    if (value) headers[name] = value;
  }
  const target = `${BACKEND}/api/v1/admin/finance/${path.map(encodeURIComponent).join('/')}${url.search}`;
  try {
    const init: RequestInit = { method: req.method, headers };
    if (req.method !== 'GET' && req.method !== 'HEAD') init.body = await req.text();
    const res = await fetch(target, init);
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { 'content-type': res.headers.get('content-type') ?? 'application/json' },
    });
  } catch {
    return NextResponse.json({ message: 'Finance service unavailable' }, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PATCH };
