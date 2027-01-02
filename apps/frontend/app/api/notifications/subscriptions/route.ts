// SSOT Phase 171 §4 — POST /api/notifications/subscriptions
// Canonical: apps/frontend/app/api/notifications/subscriptions/route.ts
// - Requires all 6 Context Headers + X-Idempotency-Key; binds endpoint+keys to
//   userId + tenantId + persona + deviceId server-side.
import {
  forwardNotificationRequest,
  jsonNoStore,
  requireMutationContextHeaders,
} from '../_shared';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const missing = requireMutationContextHeaders(req);
  if (missing) return missing;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.endpoint !== 'string' || !body.endpoint.startsWith('https://')) {
    return jsonNoStore({ error: 'INVALID_SUBSCRIPTION_PAYLOAD' }, 400);
  }
  const keys = body.keys as { p256dh?: unknown; auth?: unknown } | undefined;
  if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') {
    return jsonNoStore({ error: 'INVALID_SUBSCRIPTION_KEYS' }, 400);
  }
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  return forwardNotificationRequest(
    req,
    `/api/v1/notifications/subscriptions${qs ? `?${qs}` : ''}`,
    { method: 'POST', body },
  );
}
