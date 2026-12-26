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
  resolvePublicOrigin,
} from '../../../../../lib/auth-cookies';

const PROVIDERS: Record<string, 'LINE_WEB' | 'GOOGLE'> = {
  line: 'LINE_WEB',
  google: 'GOOGLE',
};

function loginError(uiOrigin: string, code: string, persona?: string | null): NextResponse {
  const path = persona
    ? `/login/${persona.toLowerCase()}?error=${encodeURIComponent(code)}`
    : `/login?error=${encodeURIComponent(code)}`;
  return NextResponse.redirect(new URL(path, uiOrigin));
}

/** Server-side diagnostics (no tokens/codes/state values). */
function logCallbackFailure(provider: string, stage: string, detail?: string): void {
  console.warn(
    `[auth/callback] failed provider=${provider} stage=${stage}${detail ? ` detail=${detail}` : ''}`,
  );
}

function logCallbackSuccess(
  provider: string,
  persona: string | null,
  destination: string,
): void {
  // Safe: provider/persona/destination only. Never log codes, state or tokens.
  console.info(
    `[auth/callback] success provider=${provider} persona=${persona ?? 'none'} destination=${destination}`,
  );
}

function isSafeRelativeDestination(destination: string): boolean {
  return destination.startsWith('/') && !destination.startsWith('//') && !destination.includes('\\');
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  // Redirects must land on the origin the browser is actually using; the
  // provider `redirect_uri` must match the configured OAuth origin from start.
  const uiOrigin = resolvePublicOrigin(req);
  const oauthOrigin = publicAppOrigin(req);
  const persona = personaFromCookie(req);
  const { provider: providerKeyRaw } = await context.params;
  const providerKey = (providerKeyRaw ?? '').toLowerCase();
  const provider = PROVIDERS[providerKey];

  const reject = (stage: string, code: string, detail?: string): NextResponse => {
    logCallbackFailure(providerKey, stage, detail);
    const out = loginError(uiOrigin, code, persona);
    clearStateCookie(out);
    clearPersonaCookie(out);
    return out;
  };

  if (!provider) {
    return reject('unsupported_provider', 'unsupported_provider');
  }

  const code = req.nextUrl.searchParams.get('code') ?? '';
  const state = req.nextUrl.searchParams.get('state') ?? '';
  const providerError = req.nextUrl.searchParams.get('error');
  if (providerError) {
    return reject('provider_error', 'oauth_denied', providerError);
  }
  if (!code || !state) {
    return reject('missing_code_or_state', 'oauth_failed');
  }
  const startedState = readStateCookie(req);
  if (!startedState) {
    // State cookie is missing: browser dropped/blocked it, or the callback was
    // opened in a different browser/context than the one that started OAuth.
    return reject('state_cookie_missing', 'oauth_failed');
  }
  if (startedState !== state) {
    return reject('state_cookie_mismatch', 'oauth_failed');
  }

  const redirectUri = `${oauthOrigin}/api/auth/callback/${providerKey}`;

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
      const errorCode =
        res.status === 403
          ? 'forbidden'
          : res.status === 429
            ? 'rate_limited'
            : 'oauth_failed';
      return reject(
        'backend_rejected',
        errorCode,
        `status=${res.status} body=${detail}`,
      );
    }

    const session = (await res.json()) as {
      accessToken?: unknown;
      refreshToken?: unknown;
      expiresIn?: unknown;
      next?: unknown;
      user?: { role?: string | null } | null;
    };
    if (typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string') {
      return reject('invalid_session_payload', 'oauth_failed');
    }

    // Explicit persona login keeps its persona frontend (with last-path
    // recovery). Generic /login has no persona cookie: route by account role
    // so CLIENT / CREATOR / ADMIN land on separate frontends.
    const destination = persona
      ? resolvePostLoginDestination(req, session.next, persona)
      : resolveRoleLanding(session.user?.role, session.next);
    if (!isSafeRelativeDestination(destination)) {
      return reject('unsafe_destination', 'oauth_failed');
    }

    const out = NextResponse.redirect(new URL(destination, uiOrigin));
    applySessionCookies(
      out,
      {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        expiresIn: typeof session.expiresIn === 'number' ? session.expiresIn : undefined,
      },
      req,
    );
    clearStateCookie(out);
    clearPersonaCookie(out);
    logCallbackSuccess(providerKey, persona, destination);
    return out;
  } catch (err) {
    return reject(
      'bff_exception',
      'oauth_failed',
      err instanceof Error ? err.message : 'unknown',
    );
  }
}
