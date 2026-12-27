// SSOT Phase 105 — Public verification proxy (NO auth forward — public page)
// Canonical: apps/frontend/app/api/v1/certificates/public/verify/[certificateNo]/route.ts
import { backendBaseUrl } from '../../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';

export async function GET(req: Request, { params }: { params: Promise<{ certificateNo: string }> }) {
  const backend = backendBaseUrl();
  const hash = new URL(req.url).searchParams.get('hash');
  const q = hash ? `?hash=${encodeURIComponent(hash)}` : '';
  // Forward client identity so the backend rate-limits per visitor, not per Next server.
  const headers: Record<string, string> = { Accept: 'application/json' };
  const forwardedFor = req.headers.get('x-forwarded-for');
  const userAgent = req.headers.get('user-agent');
  if (forwardedFor) headers['x-forwarded-for'] = forwardedFor;
  if (userAgent) headers['user-agent'] = userAgent;
  try {
    const res = await fetch(
      `${backend}/api/v1/public/certificates/verify/${encodeURIComponent((await params).certificateNo)}${q}`,
      { headers },
    );
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Verification service unavailable' }, { status: 503 });
  }
}
