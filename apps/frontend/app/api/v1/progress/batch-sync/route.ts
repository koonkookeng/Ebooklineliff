// SSOT Phase 064 §5.2 — progress batch-sync proxy (JWT passthrough).
// Canonical: apps/frontend/app/api/v1/progress/batch-sync/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  const body = await req.json().catch(() => null);
  const h: Record<string, string> = { 'content-type': 'application/json' };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  const device = req.headers.get('x-device-id');
  if (auth) h['authorization'] = auth;
  if (cookie) h['cookie'] = cookie;
  if (device) h['x-device-id'] = device;
  try {
    const res = await fetch(`${backend}/api/v1/progress/batch-sync`, {
      method: 'POST',
      headers: { ...(h), ...clientIpHeaders(req) },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ success: false, syncedEbookIds: [], syncedLessonIds: [], conflictsResolved: 0, serverTimestamp: new Date().toISOString() }, { status: 202 });
  }
}