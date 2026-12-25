// SSOT Phase 131 §6.3 — OAuth callback (provider → backend → HttpOnly cookies)
// Canonical: apps/frontend/app/api/auth/callback/[provider]/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import {
  STATE_COOKIE,
  applySessionCookies,
  clearPersonaCookie,
  clearStateCookie,
  personaFromCookie,
  postToBackend,
  publicAppOrigin,
  safeNextPath,
} from '../../../../../lib/auth-cookies';
import { personaHomePath } from '../../../../../lib/personas';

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
    clearStateCookie(out);
    return out;
  }

  const code = req.nextUrl.searchParams.get('code') ?? '';
  const state = req.nextUrl.searchParams.get('state') ?? '';
  const providerError = req.nextUrl.searchParams.get('error');
  if (providerError) {
    const out = loginError(origin, 'oauth_denied', persona);
    clearStateCookie(out);
    return out;
  }
  if (!code || !state) {
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out);
    return out;
  }
  const startedState = req.cookies.get(STATE_COOKIE)?.value;
  if (!startedState || startedState !== state) {
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out);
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

    const rawNext = safeNextPath(session.next);
    const destination =
      rawNext === '/' && persona ? personaHomePath(persona) : rawNext;
    const out = NextResponse.redirect(new URL(destination, origin));
    applySessionCookies(out, {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: typeof session.expiresIn === 'number' ? session.expiresIn : undefined,
    });
    clearStateCookie(out);
    clearPersonaCookie(out);
    return out;
  } catch {
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out);
    return out;
  }
}
