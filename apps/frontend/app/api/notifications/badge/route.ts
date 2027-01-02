// SSOT Phase 171 — GET /api/notifications/badge (server-authoritative unread)
// Canonical: apps/frontend/app/api/notifications/badge/route.ts
import { forwardNotificationRequest } from '../_shared';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  return forwardNotificationRequest(req, `/api/v1/notifications/badge${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}
