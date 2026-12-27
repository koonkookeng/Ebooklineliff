// SSOT Phase 057 §3.2 — Video sync ingest proxy (throttled POST passthrough)
// Canonical: apps/frontend/app/api/v1/sync/video/route.ts
import { backendBaseUrl } from '../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function POST(req: Request) {
  const backend = backendBaseUrl();
  try {
    const body = await req.json().catch(() => null);
    if (!body?.lessonId || typeof body?.watchedSec !== 'number') {
      return NextResponse.json({ message: 'Missing video sync identity' }, { status: 400 });
    }
    const res = await fetch(`${backend}/api/v1/sync/video`, {
      method: 'POST',
      headers: { ...clientIpHeaders(req), 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Sync service unavailable' }, { status: 503 });
  }
}
