// SSOT Phase 171 §4 — GET /api/notifications/config (public VAPID key only)
// Canonical: apps/frontend/app/api/notifications/config/route.ts
// - Returns the PUBLIC VAPID key from server env; private key never leaves server.
import { jsonNoStore } from '../_shared';

export const dynamic = 'force-dynamic';

export async function GET() {
  const vapidPublicKey = (
    process.env.VAPID_PUBLIC_KEY ??
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ??
    ''
  ).trim();
  return jsonNoStore(
    {
      vapidPublicKey,
      webPushSupported: Boolean(vapidPublicKey),
      traceId: `vapid-${Date.now().toString(36)}`,
    },
    200,
  );
}
