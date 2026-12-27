// SSOT Phase 131 §6.2 — OAuth start (same-origin entry point)
// Canonical: apps/frontend/app/api/auth/start/route.ts
// Browser navigates here (GET ?provider=line|google&persona=CLIENT|CREATOR|ADMIN);
// the BFF asks the backend for the provider authorize URL, binds state+persona
// cookies, then 307s to the provider. Errors return to that persona's login.
import { NextResponse, type NextRequest } from 'next/server';
import {
  applyPersonaCookie,
  applyStateCookie,
  clearPersonaCookie,
  clearStateCookie,
  normalizePersonaCookie,
  personaFromCookie,
  postToBackend,
  publicAppOrigin,
  resolvePublicOrigin,
  safeNextPath,
} from '../../../../lib/auth-cookies';

const PROVIDERS: Record<string, { provider: 'LINE_WEB' | 'GOOGLE'; authorizeHost: string }> = {
  line: { provider: 'LINE_WEB', authorizeHost: 'access.line.me' },
  google: { provider: 'GOOGLE', authorizeHost: 'accounts.google.com' },
};

export async function GET(req: NextRequest): Promise<NextResponse> {
  // `oauthOrigin` must match the provider-registered redirect URI; user-facing
  // error redirects stay on the origin the browser actually used.
  const oauthOrigin = publicAppOrigin(req);
  const uiOrigin = resolvePublicOrigin(req);
  const persona = normalizePersonaCookie(req.nextUrl.searchParams.get('persona'));
  const loginPath = persona ? `/login/${persona.toLowerCase()}` : '/login';
  const providerKey = (req.nextUrl.searchParams.get('provider') ?? '').toLowerCase();
  const fail = (stage: string, errorCode: string, detail?: string): NextResponse => {
    console.warn(
      `[auth/start] failed provider=${providerKey || 'unknown'} stage=${stage}${detail ? ` detail=${detail}` : ''}`,
    );
    const out = NextResponse.redirect(
      new URL(`${loginPath}?error=${encodeURIComponent(errorCode)}`, uiOrigin),
    );
    clearStateCookie(out);
    clearPersonaCookie(out);
    return out;
  };

  const config = PROVIDERS[providerKey];
  if (!config) {
    return fail('unsupported_provider', 'unsupported_provider');
  }
  const tenant =
    req.nextUrl.searchParams.get('tenant') ??
    req.headers.get('x-tenant-identifier') ??
    'default';
  const next = safeNextPath(req.nextUrl.searchParams.get('next'));
  const redirectUri = `${oauthOrigin}/api/auth/callback/${providerKey}`;

  try {
    const res = await postToBackend(req, '/auth/web/start', {
      provider: config.provider,
      tenant,
      redirectUri,
      next,
      ...(persona ? { persona } : {}),
    });
    if (!res.ok) {
      return fail('backend_rejected', 'oauth_unavailable', `status=${res.status}`);
    }
    const data = (await res.json()) as { authorizeUrl?: unknown; state?: unknown };
    if (typeof data.authorizeUrl !== 'string' || typeof data.state !== 'string' || !data.state) {
      return fail('invalid_start_payload', 'oauth_unavailable');
    }
    let authorizeUrl: URL;
    try {
      authorizeUrl = new URL(data.authorizeUrl);
    } catch {
      return fail('invalid_authorize_url', 'oauth_unavailable');
    }
    if (
      authorizeUrl.protocol !== 'https:' ||
      authorizeUrl.hostname !== config.authorizeHost
    ) {
      return fail('invalid_authorize_url', 'oauth_unavailable');
    }
    const out = NextResponse.redirect(authorizeUrl);
    applyStateCookie(out, data.state, req);
    if (persona) {
      applyPersonaCookie(out, persona, req);
    } else if (personaFromCookie(req)) {
      // A generic /login flow must not inherit a stale persona cookie from an
      // abandoned explicit-persona attempt (it would wrongly gate/route the
      // callback as CLIENT/CREATOR/ADMIN).
      clearPersonaCookie(out, req);
    }
    console.info(
      `[auth/start] redirect provider=${providerKey} persona=${persona ?? 'none'} host=${authorizeUrl.hostname}`,
    );
    return out;
  } catch (err) {
    return fail(
      'bff_exception',
      'oauth_unavailable',
      err instanceof Error ? err.message : 'unknown',
    );
  }
}
