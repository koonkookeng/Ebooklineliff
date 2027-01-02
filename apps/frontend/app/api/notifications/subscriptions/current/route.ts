// SSOT Phase 171 §4 — DELETE /api/notifications/subscriptions/current
// Canonical: apps/frontend/app/api/notifications/subscriptions/current/route.ts
// - Logout / tenant-switch cleanup endpoint (idempotent + 6 context headers).
import {
  forwardNotificationRequest,
  requireMutationContextHeaders,
} from '../../_shared';

export const dynamic = 'force-dynamic';

export async function DELETE(req: Request) {
  const missing = requireMutationContextHeaders(req);
  if (missing) return missing;
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  return forwardNotificationRequest(
    req,
    `/api/v1/notifications/subscriptions/current${qs ? `?${qs}` : ''}`,
    { method: 'DELETE' },
  );
}
