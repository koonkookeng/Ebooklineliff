// BFF proxy for the Super Admin Tenants Console.
// Keeps browser requests same-origin and bridges the HttpOnly session cookie to
// a backend Bearer token (works on both HTTP localhost and HTTPS ngrok).
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { bearerFromCookie } from '../../../../../../lib/auth-cookies';
import { clientIpHeaders } from '../../../../../../lib/client-ip';
import { NextResponse, type NextRequest } from 'next/server';

async function proxy(req: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  const segments = path ?? [];
  if (segments.some((segment) => segment === '.' || segment === '..' || segment.includes('/'))) {
    return NextResponse.json({ message: 'Invalid tenant path' }, { status: 400 });
  }
  const suffix = segments.length ? `/${segments.map(encodeURIComponent).join('/')}` : '';
  const target = new URL(req.url);
  const backendUrl = `${backendBaseUrl()}/api/v1/super-admin/tenants${suffix}${target.search}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  const authorization = req.headers.get('authorization') ?? bearerFromCookie(req.headers.get('cookie'));
  if (authorization) headers.authorization = authorization;
  const tenant = req.headers.get('x-tenant-id');
  if (tenant) headers['x-tenant-id'] = tenant;
  const contentType = req.headers.get('content-type');
  if (contentType) headers['content-type'] = contentType;

  const init: RequestInit = {
    method: req.method,
    headers: { ...headers, ...clientIpHeaders(req) },
    cache: 'no-store',
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = await req.text();
  }

  try {
    const res = await fetch(backendUrl, init);
    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: { 'content-type': res.headers.get('content-type') ?? 'application/json' },
    });
  } catch {
    return NextResponse.json({ message: 'Tenant service unavailable' }, { status: 503 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
