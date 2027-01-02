// SSOT Phase 171 — POST /api/notifications/[id]/read (idempotent mark-read)
// Canonical: apps/frontend/app/api/notifications/[id]/read/route.ts
import {
  forwardNotificationRequest,
  requireMutationContextHeaders,
} from '../../_shared';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const missing = requireMutationContextHeaders(req);
  if (missing) return missing;
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const qs = url.searchParams.toString();
  const body = await req.json().catch(() => ({}));
  return forwardNotificationRequest(
    req,
    `/api/v1/notifications/${encodeURIComponent(id)}/read${qs ? `?${qs}` : ''}`,
    { method: 'POST', body },
  );
}
