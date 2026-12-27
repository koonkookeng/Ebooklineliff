// SSOT Phase 058 §5.2 — scrubbing-manifest proxy (JWT passthrough, no-store).
// Canonical: apps/frontend/app/api/v1/stream/scrubbing-manifest/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

function authHeaders(req: Request): Record<string, string> {
  const h: Record<string, string> = {};
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  return h;
}

export async function GET(req: Request) {
  const backend = backendBaseUrl();
  const lessonId = new URL(req.url).searchParams.get('lessonId');
  if (!lessonId) return NextResponse.json({ message: 'Missing lesson id' }, { status: 400 });
  try {
    const res = await fetch(`${backend}/api/v1/stream/scrubbing-manifest?lessonId=${encodeURIComponent(lessonId)}`, {
      headers: { ...(authHeaders(req)), ...clientIpHeaders(req) },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Stream service unavailable' }, { status: 503 });
  }
}
