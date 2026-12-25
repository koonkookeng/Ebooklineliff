// SSOT Phase 131 §6.3 — OAuth callback (provider → backend → HttpOnly cookies)
// Canonical: apps/frontend/app/api/auth/callback/[provider]/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import {
  applySessionCookies,
  clearPersonaCookie,
  clearStateCookie,
  personaFromCookie,
  postToBackend,
  publicAppOrigin,
  readStateCookie,
  resolvePostLoginDestination,
} from '../../../../../lib/auth-cookies';

const PROVIDERS: Record<string, 'LINE_WEB' | 'GOOGLE'> = {
  line: 'LINE_WEB',
  google: 'GOOGLE',
};

function loginError(origin: string, code: string, persona?: string | null): NextResponse {
  const path = persona ? `/login/${persona.toLowerCase()}?error=${encodeURIComponent(code)}` : `/login?error=${encodeURIComponent(code)}`;
  const out = NextResponse.redirect(new URL(path, origin));
  clearPersonaCookie(out);
  return out;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const origin = publicAppOrigin(req);
  const persona = personaFromCookie(req);
  const { provider: providerKeyRaw } = await context.params;
  const providerKey = (providerKeyRaw ?? '').toLowerCase();
  const provider = PROVIDERS[providerKey];
  if (!provider) {
    const out = loginError(origin, 'unsupported_provider', persona);
    clearStateCookie(out, req);
    return out;
  }

  const code = req.nextUrl.searchParams.get('code') ?? '';
  const state = req.nextUrl.searchParams.get('state') ?? '';
  const providerError = req.nextUrl.searchParams.get('error');
  if (providerError) {
    const out = loginError(origin, 'oauth_denied', persona);
    clearStateCookie(out, req);
    return out;
  }
  if (!code || !state) {
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out, req);
    return out;
  }
  const startedState = readStateCookie(req);
  if (!startedState || startedState !== state) {
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out, req);
    return out;
  }

  const redirectUri = `${origin}/api/auth/callback/${providerKey}`;

  try {
    const res = await postToBackend(req, '/auth/web/callback', {
      provider,
      code,
      state,
      redirectUri,
    });
    if (!res.ok) {
      // Backend persona gate (e.g. MEMBER account on ADMIN frontend) → 403.
      return loginError(origin, res.status === 403 ? 'forbidden' : 'oauth_failed', persona);
    }

    const session = (await res.json()) as {
      accessToken?: unknown;
      refreshToken?: unknown;
      expiresIn?: unknown;
      next?: unknown;
    };
    if (typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string') {
      return loginError(origin, 'oauth_failed', persona);
    }

    // Explicit backend next wins; otherwise persona home, or the last page
    // the user actually used (kookoobook-last-path cookie from middleware).
    const destination = resolvePostLoginDestination(req, session.next, persona);
    const out = NextResponse.redirect(new URL(destination, origin));
    applySessionCookies(out, {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: typeof session.expiresIn === 'number' ? session.expiresIn : undefined,
    }, req);
    clearStateCookie(out, req);
    clearPersonaCookie(out, req);
    return out;
  } catch {
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out, req);
    return out;
  }
}
