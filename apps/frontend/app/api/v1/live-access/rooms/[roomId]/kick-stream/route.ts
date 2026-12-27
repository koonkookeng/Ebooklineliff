// SSOT Phase 100 BDD-2 — Kick SSE proxy (passthrough, <2s delivery)
// Canonical: apps/frontend/app/api/v1/live-access/rooms/[roomId]/kick-stream/route.ts
import { backendBaseUrl } from '../../../../../../../lib/backend-url';
import { clientIpHeaders } from '@/lib/client-ip';
export async function GET(req: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const backend = backendBaseUrl();
  const url = new URL(req.url);
  const userId = url.searchParams.get('userId') ?? '';
  const h: Record<string, string> = { Accept: 'text/event-stream' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  const upstream = await fetch(
    `${backend}/api/v1/live-access/rooms/${encodeURIComponent((await params).roomId)}/kick-stream?userId=${encodeURIComponent(userId)}`,
    { headers: { ...(h), ...clientIpHeaders(req) } },
  );
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
