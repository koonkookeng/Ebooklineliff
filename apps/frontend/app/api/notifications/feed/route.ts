// SSOT Phase 171 — GET /api/notifications/feed (cursor pagination, NetworkOnly)
// Canonical: apps/frontend/app/api/notifications/feed/route.ts
import { extractContextHeaders, forwardNotificationRequest, jsonNoStore } from '../_shared';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  const headers = extractContextHeaders(req);
  void headers;
  return forwardNotificationRequest(req, `/api/v1/notifications/feed${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export function POST() {
  return jsonNoStore({ error: 'METHOD_NOT_ALLOWED' }, 405);
}
