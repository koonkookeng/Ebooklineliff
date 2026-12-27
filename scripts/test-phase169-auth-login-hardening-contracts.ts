// SSOT Phase 169 — Login hardening contracts (backend URL SSOT, HTTP-localhost
// cookie bridges, stale persona cleanup, backend raw-cookie auth, admin proxy).
// Run:
//   NODE_PATH=apps/frontend/node_modules node node_modules/tsx/dist/cli.mjs \
//     --tsconfig apps/backend/tsconfig.json scripts/test-phase169-auth-login-hardening-contracts.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NextRequest, NextResponse } from 'next/server';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const ENV_KEYS = ['BACKEND_URL', 'NEXT_PUBLIC_BACKEND_URL', 'NEXT_PUBLIC_API_URL'] as const;
const ENV_SNAPSHOT = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

function restoreEnv(): void {
  for (const k of ENV_KEYS) {
    if (ENV_SNAPSHOT[k] === undefined) delete process.env[k];
    else process.env[k] = ENV_SNAPSHOT[k];
  }
}

const realFetch = globalThis.fetch;
interface CapturedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}
let captured: CapturedCall[] = [];
let responder: (call: CapturedCall) => Response | Promise<Response> = () => {
  throw new Error('responder not configured');
};
function installFetchMock(): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const call: CapturedCall = {
      url,
      method: (init?.method ?? 'GET').toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : null,
    };
    captured.push(call);
    return await responder(call);
  }) as typeof fetch;
}
function restoreFetch(): void {
  globalThis.fetch = realFetch;
}
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
function setCookies(res: Response): Map<string, string> {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const list = headers.getSetCookie ? headers.getSetCookie() : [];
  return new Map(list.map((raw) => {
    const pair = raw.split(';')[0];
    const eq = pair.indexOf('=');
    return [pair.slice(0, eq), pair.slice(eq + 1)];
  }));
}
function rawSetCookies(res: Response): string[] {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  return headers.getSetCookie ? headers.getSetCookie() : [];
}

async function main(): Promise<void> {
  // 1. Backend URL helper — empty env must never collapse, default is :3001.
  {
    const { backendBaseUrl } = await import('../apps/frontend/lib/backend-url');
    for (const k of ENV_KEYS) delete process.env[k];
    assert.equal(backendBaseUrl(), 'http://localhost:3001');
    process.env.BACKEND_URL = '   ';
    process.env.NEXT_PUBLIC_BACKEND_URL = '';
    assert.equal(backendBaseUrl(), 'http://localhost:3001');
    process.env.NEXT_PUBLIC_API_URL = 'http://localhost:4001/';
    assert.equal(backendBaseUrl(), 'http://localhost:4001');
    process.env.NEXT_PUBLIC_BACKEND_URL = 'http://localhost:4002/';
    assert.equal(backendBaseUrl(), 'http://localhost:4002');
    process.env.BACKEND_URL = 'http://backend:3000///';
    assert.equal(backendBaseUrl(), 'http://backend:3000');
    restoreEnv();
    ok('backendBaseUrl: precedence, slash trimming, blank env fallback to :3001');
  }

  // 2. Cookie helpers — dual read/clear for HTTP localhost + HTTPS migrations.
  {
    const cookies = await import('../apps/frontend/lib/auth-cookies');
    const localReq = new NextRequest('http://localhost:3000/api/x', {
      headers: { cookie: 'next-auth.refresh-token=plain-refresh; webauth-persona=CREATOR' },
    });
    assert.equal(cookies.readRefreshCookie(localReq), 'plain-refresh');
    assert.equal(cookies.personaFromCookie(localReq), 'CREATOR');
    const secureReq = new NextRequest('https://app.example/api/x', {
      headers: { cookie: '__Host-next-auth.refresh-token=host-refresh' },
    });
    assert.equal(cookies.readRefreshCookie(secureReq), 'host-refresh');

    const clearRes = NextResponse.json({ ok: true });
    cookies.clearSessionCookies(clearRes, localReq);
    const raw = rawSetCookies(clearRes);
    for (const name of [
      '__Host-next-auth.session-token',
      'next-auth.session-token',
      '__Host-next-auth.refresh-token',
      'next-auth.refresh-token',
    ]) {
      assert.ok(raw.some((c) => c.startsWith(`${name}=;`) && /max-age=0/i.test(c)), `clears ${name}`);
    }
    const personaClear = NextResponse.json({ ok: true });
    cookies.clearPersonaCookie(personaClear);
    const personaRaw = rawSetCookies(personaClear);
    assert.ok(personaRaw.some((c) => c.startsWith('webauth-persona=;')));
    assert.ok(personaRaw.some((c) => c.startsWith('__Host-webauth-persona=;')));
    ok('cookie helpers: dual refresh read + both-scheme clearing on HTTP/HTTPS');
  }

  // 3. Refresh BFF route accepts the plain localhost refresh cookie.
  {
    process.env.BACKEND_URL = 'http://localhost:3001';
    installFetchMock();
    const { POST } = await import('../apps/frontend/app/api/auth/refresh/route');
    captured = [];
    responder = (call) => {
      assert.equal(call.url, 'http://localhost:3001/api/v1/auth/web/refresh');
      assert.equal(JSON.parse(call.body ?? '{}').refreshToken, 'plain-refresh');
      return json(200, { accessToken: 'new-access', refreshToken: 'new-refresh', expiresIn: 900 });
    };
    const req = new NextRequest('http://localhost:3000/api/auth/refresh', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        cookie: 'next-auth.refresh-token=plain-refresh',
      },
    });
    const res = await POST(req);
    assert.equal(res.status, 200);
    const set = setCookies(res);
    assert.equal(set.get('next-auth.session-token'), 'new-access');
    assert.equal(set.get('next-auth.refresh-token'), 'new-refresh');
    assert.ok(!set.has('__Host-next-auth.session-token') || set.get('__Host-next-auth.session-token') === '');
    restoreFetch();
    ok('POST /api/auth/refresh reads plain localhost cookie and rotates session');
  }

  // 4. Generic /login start clears a stale persona cookie from abandoned flow.
  {
    process.env.BACKEND_URL = 'http://localhost:3001';
    installFetchMock();
    const { GET } = await import('../apps/frontend/app/api/auth/start/route');
    captured = [];
    responder = () =>
      json(200, {
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth?x=1',
        state: 'fresh-state',
      });
    const req = new NextRequest('http://localhost:3000/api/auth/start?provider=google', {
      headers: { host: 'localhost:3000', cookie: 'webauth-persona=ADMIN' },
    });
    const res = await GET(req);
    assert.equal(res.status, 307);
    const set = setCookies(res);
    assert.equal(set.get('webauth-persona'), '');
    assert.equal(set.get('webauth-state'), 'fresh-state');
    // No persona cookie -> no needless deletion header.
    const cleanRes = await GET(
      new NextRequest('http://localhost:3000/api/auth/start?provider=google', {
        headers: { host: 'localhost:3000' },
      }),
    );
    assert.equal(setCookies(cleanRes).has('webauth-persona'), false);
    restoreFetch();
    ok('generic OAuth start clears stale persona cookie and sets fresh state');
  }

  // 5. Backend raw Cookie header extraction (Fastify has no cookie parser).
  {
    const token = await import('../apps/backend/src/common/auth/session-token');
    assert.equal(
      token.extractSessionToken({ headers: { cookie: 'next-auth.session-token=plain-token' } }),
      'plain-token',
    );
    assert.equal(
      token.extractSessionToken({ headers: { cookie: '__Host-next-auth.session-token=host-token' } }),
      'host-token',
    );
    assert.equal(
      token.extractSessionToken({ headers: { authorization: 'Bearer bearer-token' } }),
      'bearer-token',
    );
    assert.equal(token.extractSessionToken({ headers: {} }), null);
    assert.equal(
      token.extractSessionToken({ headers: {}, cookies: { 'next-auth.session-token': 'map-token' } }),
      'map-token',
    );
    assert.equal(
      token.extractRefreshToken({ headers: { cookie: 'next-auth.refresh-token=plain-refresh' } }),
      'plain-refresh',
    );
    assert.equal(
      token.extractRefreshToken({ headers: { cookie: '__Host-next-auth.refresh-token=host-refresh' } }),
      'host-refresh',
    );

    const { JwtAuthGuard } = await import('../apps/backend/src/guards/jwt-auth.guard');
    const seen: string[] = [];
    const guard = new JwtAuthGuard({
      validate: async (t: string) => {
        seen.push(t);
        return { sub: 'u-1', role: 'MEMBER', tenantId: 't-1', sessionId: 's-1' };
      },
    } as never);
    const fakeReq: Record<string, unknown> = {
      headers: { cookie: 'next-auth.session-token=plain-token' },
    };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => fakeReq }),
      getArgs: () => [fakeReq, {}, undefined],
      getArgByIndex: (i: number) => [fakeReq, {}, undefined][i],
      getType: () => 'http',
      getClass: () => class Dummy {},
      getHandler: () => () => undefined,
    } as never;
    assert.equal(await guard.canActivate(ctx), true);
    assert.equal(seen[0], 'plain-token');
    assert.equal((fakeReq.user as { id: string }).id, 'u-1');
    ok('JwtAuthGuard accepts raw Cookie header plain/__Host session tokens');
  }

  // 6. Email magic link keeps localhost origin when accessed on localhost.
  {
    const src = readFileSync('apps/backend/src/modules/auth/services/email-auth.service.ts', 'utf8');
    assert.ok(src.includes('parsedRequest.hostname === \'localhost\''));
    assert.ok(src.includes('return parsedRequest.origin;'));
    ok('email magic-link base URL preserves localhost against tunnel WEB_APP_URL');
  }

  // 7. Super-admin tenants BFF proxy + page use same-origin API.
  {
    process.env.BACKEND_URL = 'http://localhost:3001';
    installFetchMock();
    const { GET, PUT } = await import(
      '../apps/frontend/app/api/v1/super-admin/tenants/[[...path]]/route'
    );
    captured = [];
    responder = () => json(200, { items: [], meta: { total: 0 } });
    const getRes = await GET(
      new NextRequest(
        'http://localhost:3000/api/v1/super-admin/tenants?page=2&limit=20',
        { headers: { host: 'localhost:3000', cookie: 'next-auth.session-token=local-session' } },
      ),
      { params: Promise.resolve({ path: [] }) },
    );
    assert.equal(getRes.status, 200);
    assert.equal(
      captured[0].url,
      'http://localhost:3001/api/v1/super-admin/tenants?page=2&limit=20',
    );
    assert.equal(captured[0].headers.get('authorization'), 'Bearer local-session');
    assert.equal(captured[0].method, 'GET');

    captured = [];
    responder = () => json(200, { ok: true });
    const putRes = await PUT(
      new NextRequest('http://localhost:3000/api/v1/super-admin/tenants/t-1/status', {
        method: 'PUT',
        headers: {
          host: 'localhost:3000',
          'content-type': 'application/json',
          authorization: 'Bearer direct-token',
        },
        body: JSON.stringify({ status: 'ACTIVE' }),
      }),
      { params: Promise.resolve({ path: ['t-1', 'status'] }) },
    );
    assert.equal(putRes.status, 200);
    assert.equal(captured[0].url, 'http://localhost:3001/api/v1/super-admin/tenants/t-1/status');
    assert.equal(captured[0].headers.get('authorization'), 'Bearer direct-token');
    assert.equal(captured[0].body, JSON.stringify({ status: 'ACTIVE' }));
    assert.equal(captured[0].method, 'PUT');

    const page = readFileSync('apps/frontend/app/(admin)/super-admin/tenants/page.tsx', 'utf8');
    assert.ok(page.includes("const TENANTS_API = '/api/v1/super-admin/tenants'"));
    assert.ok(!page.includes('NEXT_PUBLIC_BACKEND_URL'));
    assert.ok(!page.includes('http://localhost:4000'));
    restoreFetch();
    ok('super-admin tenants page + BFF proxy use same-origin API with cookie→Bearer bridge');
  }

  // 8. No hard-coded stale backend port left in frontend source/tests.
  {
    const scan = (await import('node:child_process')).execSync(
      "grep -RIn --exclude-dir=.next --exclude-dir=.next-dev --exclude-dir=node_modules --exclude=test-phase169-auth-login-hardening-contracts.ts 'localhost:4000' apps/frontend/app apps/frontend/lib scripts/test-phase*.ts || true",
      { encoding: 'utf8' },
    );
    assert.equal(scan.trim(), '', `stale backend fallback remains:\n${scan}`);
    ok('no stale localhost:4000 fallback remains in frontend or contracts');
  }

  // 9. Auth cookies use SameSite=Lax. Strict cookies are dropped by browsers
  // on the top-level redirect after a cross-site OAuth provider callback, so
  // the callback succeeds but the landing page still redirects to /login.
  {
    const cookies = await import('../apps/frontend/lib/auth-cookies');
    const httpsReq = new NextRequest('https://fade-spider-rippling.ngrok-free.dev/api/auth/callback/google', {
      headers: { host: 'fade-spider-rippling.ngrok-free.dev', 'x-forwarded-proto': 'https' },
    });
    const sessionRes = NextResponse.json({ ok: true });
    cookies.applySessionCookies(
      sessionRes,
      { accessToken: 'a.b.c', refreshToken: 'r-1', expiresIn: 900 },
      httpsReq,
    );
    for (const rawCookie of rawSetCookies(sessionRes)) {
      if (
        /^(__Host-)?next-auth\.(session|refresh)-token=/.test(rawCookie) &&
        !/max-age=0/i.test(rawCookie)
      ) {
        assert.match(rawCookie, /SameSite=lax/i, `session cookie must be Lax: ${rawCookie}`);
      }
    }
    const stateRes = NextResponse.json({ ok: true });
    cookies.applyStateCookie(stateRes, 'state-1', httpsReq);
    assert.match(
      rawSetCookies(stateRes).find((c) => c.startsWith('__Host-webauth-state=state-1')) ?? '',
      /SameSite=lax/i,
    );
    const personaRes = NextResponse.json({ ok: true });
    cookies.applyPersonaCookie(personaRes, 'ADMIN', httpsReq);
    assert.match(
      rawSetCookies(personaRes).find((c) => c.startsWith('__Host-webauth-persona=ADMIN')) ?? '',
      /SameSite=lax/i,
    );
    const localReq = new NextRequest('http://localhost:3000/api/auth/start', {
      headers: { host: 'localhost:3000' },
    });
    const localState = NextResponse.json({ ok: true });
    cookies.applyStateCookie(localState, 'state-2', localReq);
    assert.match(
      rawSetCookies(localState).find((c) => c.startsWith('webauth-state=state-2')) ?? '',
      /SameSite=lax/i,
    );

    const { execFileSync } = await import('node:child_process');
    let scan = '';
    try {
      scan = execFileSync(
        'grep',
        [
          '-RIn',
          '--exclude-dir=node_modules',
          '--exclude-dir=.next',
          '--exclude-dir=.next-dev',
          '--exclude-dir=dist',
          '--exclude-dir=.git',
          '-E',
          "SameSite=Strict|sameSite:[[:space:]]*['\"]strict['\"]",
          'apps/frontend',
          'apps/backend/src',
          'scripts/bootstrap-admin.ts',
        ],
        { encoding: 'utf8' },
      );
    } catch (err) {
      if ((err as { status?: number }).status !== 1) throw err;
    }
    assert.equal(scan.trim(), '', `SameSite=Strict auth cookie remains:\n${scan}`);
    ok('session/state/persona cookies are SameSite=Lax (survive provider redirect)');
  }

  // 10. Backend CORS allowlist normalizes configured origins and merges the
  // deployment public URLs so a stale shell CORS_ALLOWED_ORIGINS cannot lock
  // out localhost or the active tunnel.
  {
    const { isCorsOriginAllowed, normalizeOrigin, resolveCorsAllowedOrigins } = await import(
      '../apps/backend/src/infra/security/cors-origins'
    );
    assert.equal(normalizeOrigin(' https://fade-spider-rippling.ngrok-free.dev/login?x=1 '), 'https://fade-spider-rippling.ngrok-free.dev');
    assert.equal(normalizeOrigin('http://localhost:3000/'), 'http://localhost:3000');
    assert.equal(normalizeOrigin('ftp://example.com'), null);
    assert.equal(normalizeOrigin('not-a-url'), null);
    assert.equal(normalizeOrigin(undefined), null);

    const origins = resolveCorsAllowedOrigins({
      CORS_ALLOWED_ORIGINS: ' http://localhost:3000/ , https://extra.example/path ',
      FRONTEND_URL: 'https://frontend.example/',
      WEB_APP_URL: 'https://fade-spider-rippling.ngrok-free.dev',
      NEXT_PUBLIC_WEB_APP_URL: 'https://web.example/app',
    } as NodeJS.ProcessEnv);
    for (const expected of [
      'https://liff.omnichannel.com',
      'http://localhost:3000',
      'https://extra.example',
      'https://frontend.example',
      'https://fade-spider-rippling.ngrok-free.dev',
      'https://web.example',
    ]) {
      assert.ok(origins.has(expected), `CORS allowlist includes ${expected}`);
    }
    assert.equal(origins.has('not-a-url'), false);
    assert.equal(isCorsOriginAllowed(undefined, origins, true), true);
    assert.equal(isCorsOriginAllowed('https://fade-spider-rippling.ngrok-free.dev', origins, true), true);
    assert.equal(isCorsOriginAllowed('http://localhost:3456', origins, false), true);
    assert.equal(isCorsOriginAllowed('http://localhost:3456', origins, true), false);
    assert.equal(isCorsOriginAllowed('https://evil.example', origins, false), false);
    ok('CORS allowlist normalizes origins and merges FRONTEND_URL/WEB_APP_URL');
  }

  restoreEnv();
}

main()
  .then(() => {
    console.log(`\nPhase169 auth hardening contracts: ${passed} groups passed`);
  })
  .catch((err) => {
    restoreFetch();
    restoreEnv();
    console.error(err);
    process.exit(1);
  });
