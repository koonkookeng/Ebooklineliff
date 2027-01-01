// SSOT Phase 167 D18 — PWA telemetry beacon sink (BFF)
// Canonical: apps/frontend/app/api/telemetry/pwa/route.ts
// - Public sendBeacon endpoint (bypassed by middleware).
// - Validates every event against PwaTelemetryEventSchema; append-only, never
//   fails the caller UI (invalid payloads return 400 with no side effects).
// - Zero PII: payload schema only allows event metadata + primitive data.
import { NextResponse } from 'next/server';
import { PwaTelemetryEventSchema } from '@repo/shared';

const MAX_BYTES = 16 * 1024;

export async function POST(req: Request): Promise<NextResponse> {
  let raw = '';
  try {
    raw = await req.text();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }
  if (!raw || raw.length > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: 'payload_too_large' }, { status: 413 });
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }
  const parsed = PwaTelemetryEventSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'invalid_event' }, { status: 400 });
  }
  return NextResponse.json(
    { ok: true, accepted: parsed.data.event },
    { status: 202, headers: { 'cache-control': 'no-store' } },
  );
}
