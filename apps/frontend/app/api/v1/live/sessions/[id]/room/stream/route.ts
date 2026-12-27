// SSOT Phase 101 — Room SSE proxy (token handshake, passthrough)
// Canonical: apps/frontend/app/api/v1/live/sessions/[id]/room/stream/route.ts
import { backendBaseUrl } from '../../../../../../../../lib/backend-url';
import { clientIpHeaders } from '@/lib/client-ip';
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const backend = backendBaseUrl();
  const token = new URL(req.url).searchParams.get('token') ?? '';
  const h: Record<string, string> = { Accept: 'text/event-stream' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  const upstream = await fetch(
    `${backend}/api/v1/live/sessions/${encodeURIComponent((await params).id)}/room/stream?token=${encodeURIComponent(token)}`,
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
