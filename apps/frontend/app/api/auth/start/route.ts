// SSOT Phase 131 §6.2 — OAuth start (same-origin entry point)
// Canonical: apps/frontend/app/api/auth/start/route.ts
// Browser navigates here (GET ?provider=line|google&persona=CLIENT|CREATOR|ADMIN);
// the BFF asks the backend for the provider authorize URL, binds state+persona
// cookies, then 307s to the provider. Errors return to that persona's login.
import { NextResponse, type NextRequest } from 'next/server';
import {
  applyPersonaCookie,
  applyStateCookie,
  normalizePersonaCookie,
  postToBackend,
  publicAppOrigin,
  safeNextPath,
} from '../../../../lib/auth-cookies';

const PROVIDERS: Record<string, 'LINE_WEB' | 'GOOGLE'> = {
  line: 'LINE_WEB',
  google: 'GOOGLE',
};

export async function GET(req: NextRequest): Promise<NextResponse> {
  const origin = publicAppOrigin(req);
  const persona = normalizePersonaCookie(req.nextUrl.searchParams.get('persona'));
  const loginPath = persona ? `/login/${persona.toLowerCase()}` : '/login';
  const fail = (code: string) =>
    NextResponse.redirect(new URL(`${loginPath}?error=${code}`, origin));
  const providerKey = (req.nextUrl.searchParams.get('provider') ?? '').toLowerCase();
  const provider = PROVIDERS[providerKey];
  if (!provider) {
    return fail('unsupported_provider');
  }
  const tenant =
    req.nextUrl.searchParams.get('tenant') ??
    req.headers.get('x-tenant-identifier') ??
    'default';
  const next = safeNextPath(req.nextUrl.searchParams.get('next'));
  const redirectUri = `${origin}/api/auth/callback/${providerKey}`;

  try {
    const res = await postToBackend(req, '/auth/web/start', {
      provider,
      tenant,
      redirectUri,
      next,
      ...(persona ? { persona } : {}),
    });
    if (!res.ok) {
      return fail('oauth_unavailable');
    }
    const data = (await res.json()) as { authorizeUrl?: unknown; state?: unknown };
    if (typeof data.authorizeUrl !== 'string' || typeof data.state !== 'string') {
      return fail('oauth_unavailable');
    }
    const authorizeUrl = new URL(data.authorizeUrl);
    if (authorizeUrl.protocol !== 'https:') {
      return fail('oauth_unavailable');
    }
    const out = NextResponse.redirect(authorizeUrl);
    applyStateCookie(out, data.state, req);
    if (persona) applyPersonaCookie(out, persona, req);
    return out;
  } catch {
    return fail('oauth_unavailable');
  }
}
