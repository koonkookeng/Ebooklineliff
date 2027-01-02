// SSOT Phase 171 §5 — GET/PATCH /api/notifications/preferences
// Canonical: apps/frontend/app/api/notifications/preferences/route.ts
import {
  forwardNotificationRequest,
  requireMutationContextHeaders,
} from '../_shared';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  return forwardNotificationRequest(req, `/api/v1/notifications/preferences${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export async function PATCH(req: Request) {
  const missing = requireMutationContextHeaders(req);
  if (missing) return missing;
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return forwardNotificationRequest(req, `/api/v1/notifications/preferences${qs ? `?${qs}` : ''}`, {
      method: 'PATCH',
      body: {},
    });
  }
  const bodyRecord = body as Record<string, unknown>;
  delete bodyRecord.quietHoursEnabled;
  // Locked SSOT invariant: criticalSecurityBypass may never be persisted false.
  bodyRecord.criticalSecurityBypass = true;
  return forwardNotificationRequest(req, `/api/v1/notifications/preferences${qs ? `?${qs}` : ''}`, {
    method: 'PATCH',
    body: bodyRecord,
  });
}
