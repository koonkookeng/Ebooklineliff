// SSOT Phase 168 — Web OAuth BFF (start + callback) integration contracts.
// Drives the real Next.js route handlers with a mocked backend fetch so every
// success/error path (LINE, Google, personas, cookies, redirects) is verified.
// Run:
//   NODE_PATH=apps/frontend/node_modules node node_modules/tsx/dist/cli.mjs \
//     --tsconfig apps/backend/tsconfig.json scripts/test-phase168-oauth-bff-contracts.ts
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { GET as startGET } from '../apps/frontend/app/api/auth/start/route';
import { GET as callbackGET } from '../apps/frontend/app/api/auth/callback/[provider]/route';

const NGINX_ORIGIN = 'https://fade-spider-rippling.ngrok-free.dev';
const PREV_WEB_APP_URL = process.env.WEB_APP_URL;
const PREV_BACKEND_URL = process.env.BACKEND_URL;
process.env.BACKEND_URL = 'http://localhost:3001';

interface CapturedCall {
  url: string;
  body: Record<string, unknown> | null;
  headers: Headers;
}

let captured: CapturedCall[] = [];
let backendResponder: (call: CapturedCall) => Promise<Response> | Response = () => {
  throw new Error('backendResponder not configured');
};
const realFetch = globalThis.fetch;

async function installFetchMock(): Promise<void> {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    let body: Record<string, unknown> | null = null;
    if (typeof init?.body === 'string') {
      try {
        body = JSON.parse(init.body) as Record<string, unknown>;
      } catch {
        body = null;
      }
    }
    const call: CapturedCall = {
      url,
      body,
      headers: new Headers(init?.headers),
    };
    captured.push(call);
    return await backendResponder(call);
  }) as typeof fetch;
}

function restoreFetch(): void {
  globalThis.fetch = realFetch;
}

function setEnvWebAppUrl(value: string | undefined): void {
  if (value === undefined) delete process.env.WEB_APP_URL;
  else process.env.WEB_APP_URL = value;
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function makeRequest(
  url: string,
  opts: { cookies?: Record<string, string>; headers?: Record<string, string> } = {},
): NextRequest {
  const headers = new Headers(opts.headers);
  if (!headers.has('host')) headers.set('host', new URL(url).host);
  const cookiePairs = Object.entries(opts.cookies ?? {}).map(([k, v]) => `${k}=${v}`);
  if (cookiePairs.length > 0) headers.set('cookie', cookiePairs.join('; '));
  return new NextRequest(url, { headers });
}

interface ParsedCookie {
  name: string;
  value: string;
  raw: string;
  maxAgeZero: boolean;
  secure: boolean;
  httpOnly: boolean;
  sameSite: string | null;
}

function parseSetCookies(res: Response): ParsedCookie[] {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const rawList = headers.getSetCookie ? headers.getSetCookie() : [];
  return rawList.map((raw) => {
    const [pair, ...attrs] = raw.split(';').map((part) => part.trim());
    const eq = pair.indexOf('=');
    const name = eq === -1 ? pair : pair.slice(0, eq);
    const value = eq === -1 ? '' : pair.slice(eq + 1);
    return {
      name,
      value,
      raw,
      maxAgeZero: attrs.some((a) => /^max-age=0$/i.test(a)),
      secure: attrs.some((a) => /^secure$/i.test(a)),
      httpOnly: attrs.some((a) => /^httponly$/i.test(a)),
      sameSite: attrs.find((a) => /^samesite=/i.test(a))?.split('=')[1] ?? null,
    };
  });
}

function cookieMap(res: Response): Map<string, ParsedCookie> {
  return new Map(parseSetCookies(res).map((c) => [c.name, c]));
}

function redirectLocation(res: Response): URL {
  const location = res.headers.get('location');
  assert.ok(location, 'redirect response must include a Location header');
  return new URL(location);
}

let passed = 0;
function ok(label: string): void {
  passed += 1;
  console.log(`  ✓ ${label}`);
}

const logs: { warn: string[]; info: string[] } = { warn: [], info: [] };
const origWarn = console.warn;
const origInfo = console.info;
console.warn = (...args: unknown[]) => logs.warn.push(args.map(String).join(' '));
console.info = (...args: unknown[]) => logs.info.push(args.map(String).join(' '));

function resetLogs(): void {
  logs.warn.length = 0;
  logs.info.length = 0;
}

async function main(): Promise<void> {
  await installFetchMock();

  // ---------------------------------------------------------------------
  // 1. /api/auth/start — provider authorize URL + state/persona cookies
  // ---------------------------------------------------------------------
  {
    setEnvWebAppUrl(NGINX_ORIGIN);
    captured = [];
    resetLogs();
    backendResponder = (call) => {
      assert.equal(call.url, 'http://localhost:3001/api/v1/auth/web/start');
      return jsonResponse(200, {
        authorizeUrl: 'https://access.line.me/oauth2/v2.1/authorize?client_id=2013431388&state=state-1',
        state: 'state-1',
      });
    };
    const res = await startGET(
      makeRequest(
        `${NGINX_ORIGIN}/api/auth/start?provider=line&persona=CLIENT&tenant=default&next=%2Fstorefront`,
      ),
    );
    assert.equal(res.status, 307);
    const maybeLocation = res.headers.get('location');
    assert.ok(maybeLocation?.startsWith('https://access.line.me/oauth2/v2.1/authorize'));
    assert.equal(captured.length, 1);
    assert.equal(captured[0].body?.['provider'], 'LINE_WEB');
    assert.equal(captured[0].body?.['persona'], 'CLIENT');
    assert.equal(captured[0].body?.['tenant'], 'default');
    assert.equal(captured[0].body?.['next'], '/storefront');
    assert.equal(captured[0].body?.['redirectUri'], `${NGINX_ORIGIN}/api/auth/callback/line`);
    const cookies = cookieMap(res);
    assert.equal(cookies.get('__Host-webauth-state')?.value, 'state-1');
    assert.equal(cookies.get('__Host-webauth-state')?.secure, true);
    assert.equal(cookies.get('__Host-webauth-state')?.httpOnly, true);
    assert.equal(cookies.get('__Host-webauth-state')?.sameSite, 'lax');
    assert.equal(cookies.get('__Host-webauth-persona')?.value, 'CLIENT');
    assert.ok(logs.info.some((l) => l.includes('[auth/start] redirect provider=line persona=CLIENT')));
    ok('LINE start builds authorize redirect + binds state/persona cookies (https/__Host-)');

    // Generic /login omits persona entirely; next is sanitized.
    captured = [];
    backendResponder = () =>
      jsonResponse(200, {
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth?x=1',
        state: 'state-g',
      });
    const googleRes = await startGET(
      makeRequest(
        `${NGINX_ORIGIN}/api/auth/start?provider=google&tenant=default&next=//evil.example`,
      ),
    );
    assert.equal(googleRes.status, 307);
    assert.equal(captured[0].body?.['provider'], 'GOOGLE');
    assert.equal(captured[0].body?.['persona'], undefined);
    assert.equal(captured[0].body?.['next'], '/');
    assert.equal(captured[0].body?.['redirectUri'], `${NGINX_ORIGIN}/api/auth/callback/google`);
    assert.equal(cookieMap(googleRes).has('__Host-webauth-persona'), false);
    ok('Google start omits persona on generic /login and sanitizes unsafe next');

    // Localhost keeps loopback redirect URI and plain (non-Secure) cookies even
    // while WEB_APP_URL points at the public tunnel.
    captured = [];
    backendResponder = () =>
      jsonResponse(200, {
        authorizeUrl: 'https://access.line.me/oauth2/v2.1/authorize?x=2',
        state: 'state-local',
      });
    const localRes = await startGET(
      makeRequest('http://localhost:3000/api/auth/start?provider=line&persona=CREATOR'),
    );
    assert.equal(captured[0].body?.['redirectUri'], 'http://localhost:3000/api/auth/callback/line');
    const localCookies = cookieMap(localRes);
    assert.equal(localCookies.get('webauth-state')?.value, 'state-local');
    assert.equal(localCookies.get('webauth-state')?.secure, false);
    assert.equal(localCookies.get('webauth-persona')?.value, 'CREATOR');
    ok('Start on localhost uses loopback redirectUri + plain cookies (tunnel not hijacking)');

    // Proxy headers keep the public origin for redirects/redirectUri.
    captured = [];
    backendResponder = () =>
      jsonResponse(200, {
        authorizeUrl: 'https://access.line.me/oauth2/v2.1/authorize?x=3',
        state: 'state-proxy',
      });
    const proxyRes = await startGET(
      makeRequest('http://localhost:3000/api/auth/start?provider=line', {
        headers: { 'x-forwarded-host': 'fade-spider-rippling.ngrok-free.dev', 'x-forwarded-proto': 'https' },
      }),
    );
    assert.equal(captured[0].body?.['redirectUri'], `${NGINX_ORIGIN}/api/auth/callback/line`);
    assert.equal(cookieMap(proxyRes).get('__Host-webauth-state')?.value, 'state-proxy');
    ok('Start trusts proxy headers for public origin + secure cookies');

    // Backend rejecting a different authorize host must fail closed.
    captured = [];
    resetLogs();
    backendResponder = () =>
      jsonResponse(200, {
        authorizeUrl: 'https://evil.example/oauth2/authorize',
        state: 'state-evil',
      });
    const evilRes = await startGET(
      makeRequest(`${NGINX_ORIGIN}/api/auth/start?provider=line&persona=ADMIN&next=%2Fadmin`),
    );
    assert.equal(evilRes.status, 307);
    assert.equal(redirectLocation(evilRes).pathname, '/login/admin');
    assert.equal(redirectLocation(evilRes).searchParams.get('error'), 'oauth_unavailable');
    const evilCookies = cookieMap(evilRes);
    assert.equal(evilCookies.get('__Host-webauth-state')?.maxAgeZero, true);
    assert.equal(evilCookies.get('__Host-webauth-persona')?.maxAgeZero, true);
    assert.ok(logs.warn.some((l) => l.includes('stage=invalid_authorize_url')));
    ok('Start rejects non-provider authorize hosts and clears state/persona cookies');

    // Backend failure maps to oauth_unavailable on the persona login page.
    captured = [];
    resetLogs();
    backendResponder = () => jsonResponse(503, { message: 'provider down' });
    const downRes = await startGET(
      makeRequest(`${NGINX_ORIGIN}/api/auth/start?provider=google&persona=CREATOR`),
    );
    assert.equal(redirectLocation(downRes).pathname, '/login/creator');
    assert.equal(redirectLocation(downRes).searchParams.get('error'), 'oauth_unavailable');
    assert.ok(logs.warn.some((l) => l.includes('stage=backend_rejected')));
    ok('Start maps backend failure to oauth_unavailable and logs stage');

    // Unknown provider fails before contacting backend.
    captured = [];
    resetLogs();
    const unknownRes = await startGET(
      makeRequest(`${NGINX_ORIGIN}/api/auth/start?provider=yahoo`),
    );
    assert.equal(redirectLocation(unknownRes).pathname, '/login');
    assert.equal(redirectLocation(unknownRes).searchParams.get('error'), 'unsupported_provider');
    assert.equal(captured.length, 0);
    assert.ok(logs.warn.some((l) => l.includes('stage=unsupported_provider')));
    ok('Start rejects unknown provider without calling backend');
  }

  // ---------------------------------------------------------------------
  // 2. /api/auth/callback — success paths (LINE + Google, personas, roles)
  // ---------------------------------------------------------------------
  {
    setEnvWebAppUrl(NGINX_ORIGIN);
    captured = [];
    resetLogs();
    backendResponder = (call) => {
      assert.equal(call.url, 'http://localhost:3001/api/v1/auth/web/callback');
      return jsonResponse(200, {
        accessToken: 'access-token-secret-value',
        refreshToken: 'refresh-token-secret-value',
        expiresIn: 900,
        next: '/storefront',
        user: { id: 'u-1', role: 'MEMBER' },
      });
    };
    const res = await callbackGET(
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?code=auth-code&state=state-1`, {
        cookies: {
          '__Host-webauth-state': 'state-1',
          '__Host-webauth-persona': 'CLIENT',
        },
      }),
      { params: Promise.resolve({ provider: 'line' }) },
    );
    assert.equal(res.status, 307);
    assert.equal(redirectLocation(res).href, `${NGINX_ORIGIN}/storefront`);
    assert.equal(captured[0].body?.['provider'], 'LINE_WEB');
    assert.equal(captured[0].body?.['code'], 'auth-code');
    assert.equal(captured[0].body?.['state'], 'state-1');
    assert.equal(captured[0].body?.['redirectUri'], `${NGINX_ORIGIN}/api/auth/callback/line`);
    const cookies = cookieMap(res);
    assert.equal(cookies.get('__Host-next-auth.session-token')?.value, 'access-token-secret-value');
    assert.equal(cookies.get('__Host-next-auth.session-token')?.httpOnly, true);
    assert.equal(cookies.get('__Host-next-auth.session-token')?.secure, true);
    assert.equal(cookies.get('__Host-next-auth.session-token')?.sameSite, 'strict');
    assert.equal(cookies.get('__Host-next-auth.refresh-token')?.value, 'refresh-token-secret-value');
    assert.equal(cookies.get('__Host-webauth-state')?.maxAgeZero, true);
    assert.equal(cookies.get('__Host-webauth-persona')?.maxAgeZero, true);
    assert.ok(
      logs.info.some((l) =>
        l.includes('[auth/callback] success provider=line persona=CLIENT destination=/storefront'),
      ),
    );
    const allLogs = [...logs.warn, ...logs.info].join('\n');
    assert.ok(!allLogs.includes('access-token-secret-value'), 'access token never logged');
    assert.ok(!allLogs.includes('refresh-token-secret-value'), 'refresh token never logged');
    assert.ok(!allLogs.includes('auth-code'), 'authorization code never logged');
    assert.ok(!allLogs.includes('state-1'), 'state value never logged');
    ok('LINE callback stores HttpOnly session cookies, clears flow cookies, redirects to persona home');

    // Generic /login callback routes by role when no persona cookie is present.
    for (const [role, destination] of [
      ['MEMBER', '/storefront'],
      ['SELLER', '/merchant'],
      ['INSTRUCTOR', '/merchant'],
      ['SUPER_ADMIN', '/admin'],
      ['FINANCE_ADMIN', '/admin'],
    ] as const) {
      captured = [];
      backendResponder = () =>
        jsonResponse(200, {
          accessToken: 'a',
          refreshToken: 'r',
          expiresIn: 900,
          next: '/',
          user: { id: 'u', role },
        });
      const r = await callbackGET(
        makeRequest(`${NGINX_ORIGIN}/api/auth/callback/google?code=c&state=s`, {
          cookies: { '__Host-webauth-state': 's' },
        }),
        { params: Promise.resolve({ provider: 'google' }) },
      );
      assert.equal(captured[0].body?.['provider'], 'GOOGLE');
      assert.equal(redirectLocation(r).href, `${NGINX_ORIGIN}${destination}`);
      assert.equal(cookieMap(r).has('__Host-next-auth.session-token'), true);
    }
    ok('Generic callback routes MEMBER/SELLER/INSTRUCTOR/ADMIN roles to separate frontends');

    // Explicit persona callback must not honor a cross-persona deep link.
    backendResponder = () =>
      jsonResponse(200, {
        accessToken: 'a',
        refreshToken: 'r',
        expiresIn: 900,
        next: '/admin',
        user: { id: 'u', role: 'SUPER_ADMIN' },
      });
    const crossRes = await callbackGET(
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?code=c&state=s`, {
        cookies: {
          '__Host-webauth-state': 's',
          '__Host-webauth-persona': 'CLIENT',
        },
      }),
      { params: Promise.resolve({ provider: 'line' }) },
    );
    assert.equal(redirectLocation(crossRes).href, `${NGINX_ORIGIN}/storefront`);
    ok('Explicit PERSONA callback ignores cross-persona next and lands on its own home');

    // Reverse proxy request headers: redirects stay on the browser's public
    // origin even when Next sees an internal localhost URL.
    backendResponder = () =>
      jsonResponse(200, {
        accessToken: 'a',
        refreshToken: 'r',
        expiresIn: 900,
        next: '/storefront',
        user: { id: 'u', role: 'MEMBER' },
      });
    const proxied = await callbackGET(
      makeRequest('http://localhost:3000/api/auth/callback/line?code=c&state=s', {
        headers: {
          'x-forwarded-host': 'fade-spider-rippling.ngrok-free.dev',
          'x-forwarded-proto': 'https',
        },
        cookies: {
          '__Host-webauth-state': 's',
          '__Host-webauth-persona': 'CLIENT',
        },
      }),
      { params: Promise.resolve({ provider: 'line' }) },
    );
    assert.equal(redirectLocation(proxied).href, `${NGINX_ORIGIN}/storefront`);
    assert.equal(cookieMap(proxied).get('__Host-next-auth.session-token')?.secure, true);
    ok('Proxied callback redirects + sets secure cookies on the public origin');
  }

  // ---------------------------------------------------------------------
  // 3. /api/auth/callback — every failure path clears cookies + logs stage
  // ---------------------------------------------------------------------
  {
    setEnvWebAppUrl(NGINX_ORIGIN);
    const expectFailure = async (
      label: string,
      request: NextRequest,
      provider: string,
      expectedPath: string,
      expectedError: string,
      expectedStage: string,
      expectedBackendCalls = 0,
    ): Promise<Response> => {
      captured = [];
      resetLogs();
      const before = captured.length;
      const res = await callbackGET(request, { params: Promise.resolve({ provider }) });
      assert.equal(res.status, 307, label);
      const loc = redirectLocation(res);
      assert.equal(loc.origin, NGINX_ORIGIN, `${label}: redirect stays on request origin`);
      assert.equal(loc.pathname, expectedPath, label);
      assert.equal(loc.searchParams.get('error'), expectedError, label);
      const cookies = cookieMap(res);
      const stateCleared =
        cookies.get('__Host-webauth-state')?.maxAgeZero === true ||
        cookies.get('webauth-state')?.maxAgeZero === true;
      const personaCleared =
        cookies.get('__Host-webauth-persona')?.maxAgeZero === true ||
        cookies.get('webauth-persona')?.maxAgeZero === true;
      assert.equal(stateCleared, true, `${label}: state cookie cleared`);
      assert.equal(personaCleared, true, `${label}: persona cookie cleared`);
      assert.ok(!cookies.has('__Host-next-auth.session-token'), `${label}: no session cookie`);
      assert.ok(
        logs.warn.some((l) => l.includes(`stage=${expectedStage}`)),
        `${label}: logs stage=${expectedStage} (got ${logs.warn.join(' | ')})`,
      );
      assert.equal(captured.length - before, expectedBackendCalls, `${label}: backend calls`);
      return res;
    };

    await expectFailure(
      'unsupported provider',
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?code=c&state=s`, {
        headers: {},
      }),
      'twitch',
      '/login',
      'unsupported_provider',
      'unsupported_provider',
    );

    await expectFailure(
      'provider error with persona',
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?error=access_denied`, {
        cookies: { '__Host-webauth-persona': 'ADMIN' },
      }),
      'line',
      '/login/admin',
      'oauth_denied',
      'provider_error',
    );

    await expectFailure(
      'missing code/state',
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line`, {
        cookies: {
          '__Host-webauth-state': 's',
          '__Host-webauth-persona': 'CLIENT',
        },
      }),
      'line',
      '/login/client',
      'oauth_failed',
      'missing_code_or_state',
    );

    await expectFailure(
      'state cookie missing',
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?code=c&state=s`, {
        cookies: { '__Host-webauth-persona': 'CREATOR' },
      }),
      'line',
      '/login/creator',
      'oauth_failed',
      'state_cookie_missing',
    );

    await expectFailure(
      'state cookie mismatch',
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?code=c&state=s2`, {
        cookies: {
          '__Host-webauth-state': 's1',
          '__Host-webauth-persona': 'CLIENT',
        },
      }),
      'line',
      '/login/client',
      'oauth_failed',
      'state_cookie_mismatch',
    );

    for (const [status, expectedError] of [
      [400, 'oauth_failed'],
      [401, 'oauth_failed'],
      [403, 'forbidden'],
      [429, 'rate_limited'],
      [500, 'oauth_failed'],
    ] as const) {
      backendResponder = () => jsonResponse(status, { message: `backend-${status}` });
      await expectFailure(
        `backend ${status}`,
        makeRequest(`${NGINX_ORIGIN}/api/auth/callback/google?code=c&state=s`, {
          cookies: {
            '__Host-webauth-state': 's',
            '__Host-webauth-persona': 'CLIENT',
          },
        }),
        'google',
        '/login/client',
        expectedError,
        'backend_rejected',
        1,
      );
    }

    backendResponder = () => jsonResponse(200, { accessToken: 123, refreshToken: null });
    await expectFailure(
      'invalid session payload',
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?code=c&state=s`, {
        cookies: { '__Host-webauth-state': 's' },
      }),
      'line',
      '/login',
      'oauth_failed',
      'invalid_session_payload',
      1,
    );

    backendResponder = () => {
      throw new Error('socket hang up');
    };
    await expectFailure(
      'backend exception',
      makeRequest(`${NGINX_ORIGIN}/api/auth/callback/line?code=c&state=s`, {
        cookies: {
          '__Host-webauth-state': 's',
          '__Host-webauth-persona': 'CLIENT',
        },
      }),
      'line',
      '/login/client',
      'oauth_failed',
      'bff_exception',
      1,
    );
    ok('Callback failure matrix: provider/state/backend/rate-limit/exception paths clear cookies + log stages');
  }

  // ---------------------------------------------------------------------
  // 4. Localhost callback keeps plain cookies + localhost redirect
  // ---------------------------------------------------------------------
  {
    setEnvWebAppUrl(NGINX_ORIGIN);
    captured = [];
    backendResponder = () =>
      jsonResponse(200, {
        accessToken: 'local-access',
        refreshToken: 'local-refresh',
        expiresIn: 900,
        next: '/storefront',
        user: { id: 'u', role: 'MEMBER' },
      });
    const res = await callbackGET(
      makeRequest('http://localhost:3000/api/auth/callback/line?code=c&state=s', {
        cookies: { 'webauth-state': 's', 'webauth-persona': 'CLIENT' },
      }),
      { params: Promise.resolve({ provider: 'line' }) },
    );
    assert.equal(captured[0].body?.['redirectUri'], 'http://localhost:3000/api/auth/callback/line');
    assert.equal(redirectLocation(res).href, 'http://localhost:3000/storefront');
    const cookies = cookieMap(res);
    assert.equal(cookies.get('next-auth.session-token')?.value, 'local-access');
    assert.equal(cookies.get('next-auth.session-token')?.secure, false);
    assert.equal(cookies.get('webauth-state')?.maxAgeZero, true);
    assert.equal(cookies.get('webauth-persona')?.maxAgeZero, true);
    ok('Localhost callback keeps plain cookies + localhost redirect URI');
  }

  console.log(`\nPhase168-oauth-bff contracts: ${passed} groups passed`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    restoreFetch();
    setEnvWebAppUrl(PREV_WEB_APP_URL);
    if (PREV_BACKEND_URL === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = PREV_BACKEND_URL;
    console.warn = origWarn;
    console.info = origInfo;
  });
