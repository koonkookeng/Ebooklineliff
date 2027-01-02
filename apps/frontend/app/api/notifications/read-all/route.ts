// SSOT Phase 171 — POST /api/notifications/read-all (idempotent bulk mark-read)
// Canonical: apps/frontend/app/api/notifications/read-all/route.ts
import {
  forwardNotificationRequest,
  requireMutationContextHeaders,
} from '../_shared';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const missing = requireMutationContextHeaders(req);
  if (missing) return missing;
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  const body = await req.json().catch(() => ({}));
  return forwardNotificationRequest(
    req,
    `/api/v1/notifications/read-all${qs ? `?${qs}` : ''}`,
    { method: 'POST', body },
  );
}
