// SSOT Phase 078 BDD-3 — Quiz delete proxy (auth passthrough)
// Canonical: apps/frontend/app/api/v1/studio/quiz/[quizId]/route.ts
import { backendBaseUrl } from '../../../../../../lib/backend-url';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/client-ip';

export async function DELETE(req: Request, ctx: { params: Promise<{ quizId: string }> }) {
  const backend = backendBaseUrl();
  const tenant = new URL(req.url).searchParams.get('tenant') ?? 'default';
  const headers: Record<string, string> = { Accept: 'application/json', 'x-tenant-id': tenant };
  const auth = req.headers.get('authorization');
  const cookie = req.headers.get('cookie');
  if (auth) headers['authorization'] = auth;
  if (cookie) headers['cookie'] = cookie;
  try {
    const res = await fetch(
      `${backend}/api/v1/studio/quiz/${encodeURIComponent((await ctx.params).quizId)}`,
      { method: 'DELETE', headers: { ...headers, ...clientIpHeaders(req) } },
    );
    return NextResponse.json(await res.json().catch(() => null), { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Studio service unavailable' }, { status: 503 });
  }
}
