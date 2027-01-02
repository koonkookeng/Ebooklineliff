// SSOT Phase 171 — Notification BFF forwarding helpers (6 headers + no-store)
// Canonical: apps/frontend/app/api/notifications/_shared.ts
import { NextResponse } from 'next/server';
import { backendBaseUrl } from '../../../lib/backend-url';
import { clientIpHeaders } from '@/lib/client-ip';

export const NOTIFICATION_CONTEXT_HEADERS = [
  'X-Persona-Type',
  'X-2FA-Verified',
  'X-Locale',
  'X-Currency',
  'X-Country',
  'X-Idempotency-Key',
] as const;

export function extractContextHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const name of NOTIFICATION_CONTEXT_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers[name] = value;
  }
  return headers;
}

export function missingContextHeaders(req: Request): string[] {
  return NOTIFICATION_CONTEXT_HEADERS.filter((name) => {
    const value = req.headers.get(name);
    return !value || !value.trim();
  });
}

export function jsonNoStore(body: unknown, status = 200, traceId?: string | null): NextResponse {
  const headers: Record<string, string> = {
    'Cache-Control': 'no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
  };
  if (traceId) headers['X-Trace-Id'] = traceId;
  return NextResponse.json(body, { status, headers });
}

export function requireMutationContextHeaders(req: Request): NextResponse | null {
  const missing = missingContextHeaders(req);
  if (missing.length === 0) return null;
  return jsonNoStore(
    {
      error: 'MISSING_CONTEXT_HEADERS',
      message: 'ต้องแนบ 6 Context Headers ครบทุก Mutation',
      missing,
    },
    400,
  );
}

export async function forwardNotificationRequest(
  req: Request,
  path: string,
  init: { method: string; body?: unknown },
): Promise<NextResponse> {
  const backend = backendBaseUrl();
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  const traceId =
    req.headers.get('x-trace-id') ??
    `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'x-trace-id': traceId,
    ...extractContextHeaders(req),
    ...clientIpHeaders(req),
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) headers.authorization = auth;
  if (cookie) headers.cookie = cookie;
  try {
    const res = await fetch(`${backend}${path}`, {
      method: init.method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    const upstreamTrace = res.headers.get('x-trace-id') ?? traceId;
    const payload =
      data && typeof data === 'object'
        ? { ...(data as Record<string, unknown>), traceId: upstreamTrace }
        : data;
    return jsonNoStore(payload, res.status, upstreamTrace);
  } catch {
    return jsonNoStore(
      { error: 'NOTIFICATION_SERVICE_UNAVAILABLE', message: 'Notification service unavailable', traceId },
      503,
      traceId,
    );
  }
}
