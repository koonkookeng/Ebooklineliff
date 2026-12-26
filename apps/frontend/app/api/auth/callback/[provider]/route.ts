// SSOT Phase 131 §6.3 — OAuth callback (provider → backend → HttpOnly cookies)
// Canonical: apps/frontend/app/api/auth/callback/[provider]/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { resolveRoleLanding } from '@repo/shared';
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

/** Server-side diagnostics (no tokens/codes/state values). */
function logCallbackFailure(provider: string, stage: string, detail?: string): void {
  console.warn(
    `[auth/callback] failed provider=${provider} stage=${stage}${detail ? ` detail=${detail}` : ''}`,
  );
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
    logCallbackFailure(providerKey, 'unsupported_provider');
    const out = loginError(origin, 'unsupported_provider', persona);
    clearStateCookie(out, req);
    return out;
  }

  const code = req.nextUrl.searchParams.get('code') ?? '';
  const state = req.nextUrl.searchParams.get('state') ?? '';
  const providerError = req.nextUrl.searchParams.get('error');
  if (providerError) {
    logCallbackFailure(providerKey, 'provider_error', providerError);
    const out = loginError(origin, 'oauth_denied', persona);
    clearStateCookie(out, req);
    return out;
  }
  if (!code || !state) {
    logCallbackFailure(providerKey, 'missing_code_or_state');
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out, req);
    return out;
  }
  const startedState = readStateCookie(req);
  if (!startedState) {
    // State cookie is missing: browser dropped/blocked it, or the callback was
    // opened in a different browser/context than the one that started OAuth.
    logCallbackFailure(providerKey, 'state_cookie_missing');
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out, req);
    return out;
  }
  if (startedState !== state) {
    logCallbackFailure(providerKey, 'state_cookie_mismatch');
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
      // Backend maps stage failures to 401/400, persona gate to 403, rate
      // limiting to 429. Log the backend message (no secrets) for diagnosis.
      const bodyText = await res.text().catch(() => '');
      let detail = bodyText.slice(0, 300);
      try {
        const parsed = JSON.parse(bodyText) as { message?: unknown };
        if (typeof parsed.message === 'string') detail = parsed.message.slice(0, 300);
      } catch {
        // keep raw text snippet
      }
      logCallbackFailure(providerKey, 'backend_rejected', `status=${res.status} body=${detail}`);
      const code =
        res.status === 403
          ? 'forbidden'
          : res.status === 429
            ? 'rate_limited'
            : 'oauth_failed';
      const out = loginError(origin, code, persona);
      clearStateCookie(out, req);
      return out;
    }

    const session = (await res.json()) as {
      accessToken?: unknown;
      refreshToken?: unknown;
      expiresIn?: unknown;
      next?: unknown;
      user?: { role?: string | null } | null;
    };
    if (typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string') {
      logCallbackFailure(providerKey, 'invalid_session_payload');
      const out = loginError(origin, 'oauth_failed', persona);
      clearStateCookie(out, req);
      return out;
    }

    // Explicit persona login keeps its persona frontend (with last-path
    // recovery). Generic /login has no persona cookie: route by account role
    // so CLIENT / CREATOR / ADMIN land on separate frontends.
    const destination = persona
      ? resolvePostLoginDestination(req, session.next, persona)
      : resolveRoleLanding(session.user?.role, session.next);
    const out = NextResponse.redirect(new URL(destination, origin));
    applySessionCookies(out, {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: typeof session.expiresIn === 'number' ? session.expiresIn : undefined,
    }, req);
    clearStateCookie(out, req);
    clearPersonaCookie(out, req);
    return out;
  } catch (err) {
    logCallbackFailure(
      providerKey,
      'bff_exception',
      err instanceof Error ? err.message : 'unknown',
    );
    const out = loginError(origin, 'oauth_failed', persona);
    clearStateCookie(out, req);
    return out;
  }
}
