// SSOT Phase 000 (multi-tenant branding) + Phase 005 §6.1 (Next.js 15 auth middleware) + Phase 021 (dynamic tenant LIFF ID)
// Canonical: apps/frontend/middleware.ts (legacy src/frontend/middleware.ts)
// - Tenant branding (CSS vars) preserved from Phase 000: subdomain/?tenant= -> headers + cookie (<10ms).
// - Auth: __Host-next-auth.session-token cookie or Bearer header verified (HS256, WebCrypto, edge-safe,
//   no new deps); verified claims forwarded as x-user-id / x-user-role / x-tenant-id.
// - Public bypass: /_next, /api/public, /login. /api/* without token -> 401; pages -> redirect /login.
// - Phase 021: Dynamic LIFF ID per tenant (x-liff-id header for LIFF SDK init)
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { buildEdgeCspHeader, mintEdgeNonce } from './lib/security/csp-header';
// Phase 071 §6.1: canonical tenant resolution (query > subdomain > custom >
// default) — edge-safe zero-dep parity with @repo/shared tenant-contract.
import { resolveTenantIdentifier } from './lib/tenant/tenant-resolver';
import {
  personaForRole,
  personaHeaderValue,
  personaLoginPath,
  personaRouteOwner,
  roleAllowedForPersona,
} from './lib/persona-routes';
import { resolveCrossPersonaInspection } from './domain/admin-hq/cross-persona-inspection';

const TENANTS: Record<string, { primary: string; logo: string; font: string; brand: string; liffId: string }> = {
  default: { primary: '#16a34a', logo: '/logo.svg', font: 'Prompt, sans-serif', brand: 'Ebook LIFF', liffId: process.env.NEXT_PUBLIC_DEFAULT_LIFF_ID ?? 'default-liff-id' },
};

const SESSION_COOKIE = '__Host-next-auth.session-token';
// Plain (non-Secure) twin used on http origins where browsers reject
// Secure/__Host- cookies; BFF sets exactly one of the two by protocol.
const SESSION_COOKIE_PLAIN = 'next-auth.session-token';
const LAST_PATH_COOKIE = 'kookoobook-last-path';

function b64urlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes as Uint8Array<ArrayBuffer>;
}

interface JwtClaims {
  sub?: string;
  role?: string;
  tenantId?: string;
  exp?: number;
}

async function verifyHs256(token: string, secret: string): Promise<JwtClaims | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      b64urlToBytes(sig),
      new TextEncoder().encode(`${header}.${body}`),
    );
    if (!ok) return null;
    const claims = JSON.parse(new TextDecoder().decode(b64urlToBytes(body))) as JwtClaims;
    if (typeof claims.exp === 'number' && claims.exp * 1000 < Date.now()) return null;
    if (!claims.sub) return null;
    return claims;
  } catch {
    return null;
  }
}

function applyTenantBranding(res: NextResponse, tenant: string): void {
  const theme = TENANTS[tenant] ?? TENANTS.default;
  res.headers.set('x-tenant', tenant);
  // Phase 071 §6.1 step 3: canonical identifier for the internal pipeline
  // (backend TenantGuard + TenantHeaderInterceptor consume X-Tenant-ID).
  res.headers.set('x-tenant-identifier', tenant);
  // Phase 072 §6.1 compat: slug header for company-theme resolution.
  res.headers.set('x-tenant-slug', tenant);
  res.headers.set('x-primary-color', theme.primary);
  res.headers.set('x-brand-name', theme.brand);
  res.headers.set('x-liff-id', theme.liffId);
  res.cookies.set('tenant-theme', JSON.stringify(theme), { path: '/', maxAge: 3600 });
}

// Phase 172 Gate 3 / Phase 170 §1: financial, oversight and notification
// responses (including auth redirects / 401s) must never be cached.
const NO_STORE_PREFIXES = [
  '/admin',
  '/finance',
  '/financial-clearinghouse',
  '/users',
  '/hr-dashboard',
  '/moderation',
  '/super-admin',
  '/sandbox',
  '/fulfillment/batch-print',
  '/notifications',
  '/dashboard/audit-logs',
  '/dashboard/storage-management',
  '/checkout',
  '/wallet',
  '/receipt',
  '/receipts',
  '/seller/finance',
  '/seller/payout',
  '/payout-center',
  '/api/v1/admin',
  '/api/v1/finance',
  '/api/v1/clearing',
  '/api/v1/kyc',
  '/api/v1/ledger',
  '/api/v1/slip',
  '/api/v1/pdpa',
  '/api/v1/payout',
  '/api/v1/payment',
  '/api/v1/creator/payout',
  '/api/v1/affiliate/payout',
  '/api/v1/merchant/payout',
  '/api/notifications',
  '/api/checkout',
  '/api/wallet',
  '/api/receipts',
  '/api/payment',
] as const;

function needsNoStore(pathname: string): boolean {
  return NO_STORE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function applyNoStoreIfNeeded(res: NextResponse, pathname: string): NextResponse {
  if (!needsNoStore(pathname)) return res;
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.headers.set('Pragma', 'no-cache');
  res.headers.set('Expires', '0');
  return res;
}

// SSOT Phase 028 §6.1 — strict CSP on every edge response (first millisecond,
// before HTML render). Directives byte-mirror buildCspHeader() (@repo/shared);
// parity enforced by scripts/test-phase028-contracts.ts.
function applyCsp(
  res: NextResponse,
  nonce: string,
  isDev: boolean,
  allowInsecure = false,
  liffFramed = true,
  pathname: string = '',
): NextResponse {
  res.headers.set('Content-Security-Policy', buildEdgeCspHeader({ nonce, isDev, allowInsecure, liffFramed }));
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('X-CSP-Nonce', nonce);
  return applyNoStoreIfNeeded(res, pathname);
}

/**
 * Next.js only nonces its own script tags when the per-request CSP is visible
 * on the REQUEST headers (it parses `'nonce-...'` out of Content-Security-Policy).
 * Setting CSP on the response alone leaves every Next chunk blocked by
 * `strict-dynamic`, so the page renders the SSR fallback and never hydrates.
 */
function pageRequestHeaders(
  req: NextRequest,
  nonce: string,
  isDev: boolean,
  allowInsecure: boolean,
  liffFramed: boolean,
): Headers {
  const headers = new Headers(req.headers);
  headers.set('x-csp-nonce', nonce);
  headers.set('Content-Security-Policy', buildEdgeCspHeader({ nonce, isDev, allowInsecure, liffFramed }));
  return headers;
}

export async function middleware(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  const param = req.nextUrl.searchParams.get('tenant');
  // Phase 071 §6.1: subdomain / custom-domain / LIFF-query resolution
  // (query `?tenant=` overrides subdomain; unknown hosts route as
  // `custom:<host>` for backend verification instead of silent hub merge).
  // DEVIATION (documented): no `/_tenants/<id>` rewrite — that route tree
  // does not exist and a rewrite would 404 every tenant request. Isolation
  // travels via x-tenant-identifier / x-tenant-id headers (Zero Redundant).
  const tenantHint = resolveTenantIdentifier({
    hostname: host,
    queryTenant: param,
    baseDomain: process.env.NEXT_PUBLIC_BASE_DOMAIN || 'omnichannel.com',
  });
  const { pathname } = req.nextUrl;
  // Persona frontends: legacy/alias entry points resolve to their canonical pages.
  const LEGACY_ALIASES: Record<string, string> = {
    '/store': '/storefront',
    '/my-library': '/library',
    '/dashboard': '/admin',
  };
  if (LEGACY_ALIASES[pathname]) {
    return NextResponse.redirect(new URL(LEGACY_ALIASES[pathname], req.url), 308);
  }
  // Phase 163 §9: only a LINE-framed request may be framed by LINE. A normal
  // browser (or a web-only workspace) gets `frame-ancestors 'self'`.
  const liffFramed = /Line\/|LIFF\//i.test(req.headers.get('user-agent') ?? '');
  // Phase 028 §6.1: per-request nonce + strict CSP (dev keeps unsafe-eval for HMR).
  const nonce = mintEdgeNonce();
  const isDev = process.env.NODE_ENV === 'development';
  // Plain-HTTP deployments (local `http://localhost:3000`) must not emit
  // `upgrade-insecure-requests`, otherwise same-origin navigations are
  // rewritten to https:// and fail with ERR_SSL_PROTOCOL_ERROR. Trust the
  // proxy's x-forwarded-proto when present (TLS terminates upstream).
  const forwardedProto = (req.headers.get('x-forwarded-proto') ?? '').split(',')[0]?.trim().toLowerCase();
  const isHttps = forwardedProto ? forwardedProto === 'https' : req.nextUrl.protocol === 'https:';
  const allowInsecure = !isHttps;

  // Phase 025 §6.1: permanent mini-app scheme resolver (public link entry).
  // /r/:shortCode and /resolve bypass auth (resolution itself is public; the
  // entitlement gatekeeper + requiresAuth enforce access after dispatch).
  // Non-LINE mobile browsers get a native LINE handoff (line://app/<liffId>);
  // LINE in-app + desktop fall through to the LIFF resolver route with tenant.
  if (pathname.startsWith('/r/') || pathname === '/resolve' || pathname.startsWith('/resolve/')) {
    const res = NextResponse.next({
      request: { headers: pageRequestHeaders(req, nonce, isDev, allowInsecure, liffFramed) },
    });
    applyTenantBranding(res, tenantHint);
    if (pathname.startsWith('/r/')) {
      const shortCode = pathname.split('/')[2] ?? '';
      const ua = req.headers.get('user-agent') ?? '';
      const isLineApp = /Line/i.test(ua);
      const isMobile = /iPhone|iPad|iPod|Android/i.test(ua);
      if (!isLineApp && isMobile && shortCode) {
        const theme = TENANTS[tenantHint] ?? TENANTS.default;
        const nativeScheme = `line://app/${theme.liffId}?liff.state=${encodeURIComponent(`/resolve?code=${shortCode}`)}`;
        // Explicit 302 (not NextResponse.redirect): custom `line://` schemes
        // bypass framework URL validation; mobile OS honors Location directly.
        const redirect = new NextResponse(null, {
          status: 302,
          headers: { Location: nativeScheme, 'Cache-Control': 'no-store' },
        });
        applyTenantBranding(redirect, tenantHint);
        return applyCsp(redirect, nonce, isDev, allowInsecure, liffFramed, pathname);
      }
      const rewriteUrl = req.nextUrl.clone();
      rewriteUrl.pathname = '/resolve';
      if (shortCode) rewriteUrl.searchParams.set('code', shortCode);
      rewriteUrl.searchParams.set('tenant', tenantHint);
      const rewritten = NextResponse.rewrite(rewriteUrl, {
        request: { headers: pageRequestHeaders(req, nonce, isDev, allowInsecure, liffFramed) },
      });
      applyTenantBranding(rewritten, tenantHint);
      return applyCsp(rewritten, nonce, isDev, allowInsecure, liffFramed, pathname);
    }
    return applyCsp(res, nonce, isDev, allowInsecure, liffFramed, pathname);
  }

  // Static files served from `public/` (covers, banners, icons, fonts, service
  // workers) carry no session. API responses are excluded so JSON/XML routes
  // still go through auth.
  const isPublicAsset =
    !pathname.startsWith('/api/') &&
    /\.(?:svg|png|jpe?g|webp|gif|ico|css|js|map|woff2?|ttf|otf)$/i.test(pathname);

  // Public routes bypass (branding only) — Phase 010: storefront home, PDP and
  // catalog discovery stay public (BDD: user opens LIFF storefront unauthenticated).
  if (
    // During an incident users may be unable to sign in at all: the
    // maintenance page and its readiness feed must stay reachable.
    pathname === '/maintenance' ||
    pathname.startsWith('/maintenance/') ||
    // Phase 167: offline fallback + installable manifest + telemetry beacons
    // must stay reachable without a session (PWA install/offline flows).
    pathname === '/offline' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/api/telemetry/pwa' ||
    pathname === '/storefront' ||
    pathname === '/signup' ||
    pathname.startsWith('/signup/') ||
    isPublicAsset ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/public') ||
    // Phase 131: hybrid web identity BFF (start/callback/email/refresh/me).
    // The BFF owns `__Host-` cookies and forwards to the backend explicitly;
    // an unauthenticated visitor must be able to reach the sign-in endpoints.
    pathname === '/api/auth' ||
    pathname.startsWith('/api/auth/') ||
    // Phase 021: first-time LIFF handshake must reach the BFF unauthenticated
    // (the ID token itself is the credential).
    pathname === '/api/v1/auth/liff/verify' ||
    pathname.startsWith('/api/v1/auth/liff/') ||
    // LINE Messaging API webhook: LINE has no session; the proxy forwards the
    // raw body and X-Line-Signature to the backend guard for verification.
    pathname.startsWith('/api/webhooks/line') ||
    pathname.startsWith('/auth/qr/') ||
    pathname === '/scan-login' ||
    pathname.startsWith('/scan-login/') ||
    pathname === '/auth' ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/api/v1/resolver/') ||
    // Phase 026: viral preview is public (recipients may be logged out).
    pathname === '/api/v1/social-share/preview' ||
    // Phase 028: CSP violation beacons carry no auth (sendBeacon from any page).
    pathname === '/api/security/csp-report' ||
    // Phase 029: RUM beacons carry no auth (sendBeacon from any page).
    pathname === '/api/v1/performance/telemetry' ||
    // Phase 030: public branding fetch (logged-out LIFF opens need the theme).
    pathname === '/api/v1/tenant/theme' ||
    // Phase 072: public company theme (colors + logo, no PII).
    pathname === '/api/v1/tenant/company-theme' ||
    // Phase 130: public readiness probe + health.
    pathname === '/api/v1/infra/golive' ||
    pathname === '/api/v1/infra/health' ||
    // Probe endpoint: load balancers hit this unauthenticated.
    pathname === '/api/health' ||
    // Phase 069: connectivity ping (public on the backend, no PII). The
    // NetworkStatusBanner calls it before/without a session; gating it made
    // a healthy connection look offline (401 → "no internet").
    pathname === '/api/v1/network/ping' ||
    // GraphQL endpoint (qr-login init needs it anonymously).
    pathname === '/api/graphql' ||
    // Phase 033: cold-start version check carries no auth (versions only).
    pathname === '/api/v1/version/check' ||
    // Phase 034: OA public config for logged-out LIFF opens (no secrets).
    pathname === '/api/v1/line-oa/config' ||
    // Phase 037: public TOC/curriculum for logged-out PDP/discovery.
    pathname.startsWith('/api/v1/catalog/structure/') ||
    // Phase 105: public certificate QR verification (recruiters hold no account).
    pathname.startsWith('/api/v1/certificates/public/') ||
    pathname.startsWith('/verify/') ||
    pathname.startsWith('/api/search') ||
    pathname.startsWith('/api/storefront') ||
    pathname === '/login' ||
    pathname.startsWith('/login/') ||
    // QR login (desktop) must be reachable without a session.
    pathname === '/auth/qr-login' ||
    pathname.startsWith('/auth/qr-login/') ||
    pathname === '/web/auth/qr-login' ||
    pathname.startsWith('/web/auth/qr-login/') ||
    pathname === '/' ||
    pathname.startsWith('/pdp/') ||
    pathname.startsWith('/catalog')
  ) {
    const res = NextResponse.next({
      request: { headers: pageRequestHeaders(req, nonce, isDev, allowInsecure, liffFramed) },
    });
    applyTenantBranding(res, tenantHint);
    return applyCsp(res, nonce, isDev, allowInsecure, liffFramed, pathname);
  }

  const token =
    req.cookies.get(SESSION_COOKIE)?.value ??
    req.cookies.get(SESSION_COOKIE_PLAIN)?.value ??
    req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) {
    if (pathname.startsWith('/api/')) {
      return applyCsp(NextResponse.json({ error: 'Unauthorized Access' }, { status: 401 }), nonce, isDev, allowInsecure, liffFramed, pathname);
    }
    const loginUrl = new URL('/login', req.url);
    if (req.method === 'GET' && pathname !== '/login') {
      loginUrl.searchParams.set('next', `${pathname}${req.nextUrl.search}`);
    }
    return applyCsp(NextResponse.redirect(loginUrl), nonce, isDev, allowInsecure, liffFramed, pathname);
  }

  const isProd = process.env.NODE_ENV === 'production';
  const secret = process.env.JWT_SECRET;
  // Never verify sessions with a publicly-known literal in production:
  // without a configured secret every request fails closed (401 / login).
  if (!secret && isProd) {
    if (pathname.startsWith('/api/')) {
      return applyCsp(NextResponse.json({ error: 'Unauthorized Access' }, { status: 401 }), nonce, isDev, allowInsecure, liffFramed, pathname);
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('error', 'session_expired');
    return applyCsp(NextResponse.redirect(loginUrl), nonce, isDev, allowInsecure, liffFramed, pathname);
  }
  const claims = await verifyHs256(token, secret ?? 'secret-key-144-xz-dev-only-change-me');
  if (!claims?.sub) {
    if (pathname.startsWith('/api/')) {
      return applyCsp(NextResponse.json({ error: 'Unauthorized Access' }, { status: 401 }), nonce, isDev, allowInsecure, liffFramed, pathname);
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('error', 'session_expired');
    if (req.method === 'GET' && pathname !== '/login') {
      loginUrl.searchParams.set('next', `${pathname}${req.nextUrl.search}`);
    }
    return applyCsp(NextResponse.redirect(loginUrl), nonce, isDev, allowInsecure, liffFramed, pathname);
  }

  // Persona RBAC/ABAC gate: the role in the verified JWT must own this
  // frontend. Admins govern every route; creators may also browse the client
  // frontend. A mismatch is redirected to that persona's own login.
  // Persona ownership gates PAGE routes only. API routes (e.g. the shared
  // `/api/notifications/*` BFF) enforce their own auth/role/context-header
  // rules per endpoint; redirecting an admin API call to a persona login page
  // would turn a JSON 400/401 into a 307 HTML response.
  const routeOwner = pathname.startsWith('/api/') ? null : personaRouteOwner(pathname);
  const sessionPersona = personaForRole(claims.role);
  if (routeOwner && !roleAllowedForPersona(claims.role, routeOwner)) {
    const loginUrl = new URL(personaLoginPath(routeOwner), req.url);
    loginUrl.searchParams.set('error', sessionPersona ? 'forbidden' : 'session_expired');
    if (req.method === 'GET') loginUrl.searchParams.set('next', `${pathname}${req.nextUrl.search}`);
    return applyCsp(NextResponse.redirect(loginUrl), nonce, isDev, allowInsecure, liffFramed, pathname);
  }

  // Phase 170 §5 D20 — admin cross-persona inspection: Read-Only by default,
  // Step-Up Override for sensitive finance/PDPA paths. Deny unknown roles.
  const crossPersona =
    sessionPersona === 'ADMIN' && routeOwner !== null && routeOwner !== 'ADMIN'
      ? resolveCrossPersonaInspection(claims.role, pathname)
      : null;
  if (crossPersona && !crossPersona.allowed) {
    const loginUrl = new URL(personaLoginPath(routeOwner ?? 'ADMIN'), req.url);
    loginUrl.searchParams.set('error', 'forbidden');
    if (req.method === 'GET') loginUrl.searchParams.set('next', `${pathname}${req.nextUrl.search}`);
    return applyCsp(NextResponse.redirect(loginUrl), nonce, isDev, allowInsecure, liffFramed, pathname);
  }

  const effectivePersona = routeOwner ?? sessionPersona ?? 'CLIENT';
  const headers = new Headers(req.headers);
  headers.set('x-user-id', claims.sub);
  if (claims.role) headers.set('x-user-role', claims.role);
  headers.set('x-tenant-id', claims.tenantId ?? tenantHint);
  headers.set('x-tenant-identifier', tenantHint);
  headers.set('x-csp-nonce', nonce);
  // 6 mandatory context headers for server components / BFF forwarding.
  // Admin HQ (and admin cross-persona inspection) identifies as ADMIN_HQ.
  // API routes must NOT get fabricated defaults: the BFF enforces that the
  // client actually supplied all six headers on every mutation (400
  // MISSING_CONTEXT_HEADERS). Pages/SSR still receive safe defaults.
  const isAdminRequest = routeOwner === 'ADMIN' || sessionPersona === 'ADMIN';
  const isApiRequest = pathname.startsWith('/api/');
  if (!isApiRequest) {
    headers.set(
      'x-persona-type',
      isAdminRequest ? 'ADMIN_HQ' : personaHeaderValue(effectivePersona),
    );
  }
  if (!headers.get('x-trace-id')) {
    try {
      headers.set('x-trace-id', `edge-${crypto.randomUUID()}`);
    } catch {
      headers.set('x-trace-id', `edge-${Date.now().toString(36)}`);
    }
  }
  if (!isApiRequest) {
    if (!headers.get('x-2fa-verified')) headers.set('x-2fa-verified', 'false');
    if (!headers.get('x-locale')) headers.set('x-locale', 'th-TH');
    if (!headers.get('x-currency')) headers.set('x-currency', 'THB');
    if (!headers.get('x-country')) headers.set('x-country', 'TH');
    if (!headers.get('x-idempotency-key')) {
      try {
        headers.set('x-idempotency-key', `idem-${crypto.randomUUID()}`);
      } catch {
        headers.set('x-idempotency-key', `idem-${Date.now().toString(36)}`);
      }
    }
  }
  if (crossPersona?.allowed && crossPersona.mode) {
    headers.set('x-admin-inspection-mode', crossPersona.mode);
    if (crossPersona.group) headers.set('x-admin-inspection-group', crossPersona.group);
  }
  // See pageRequestHeaders(): Next needs the nonce on the request CSP too.
  headers.set('Content-Security-Policy', buildEdgeCspHeader({ nonce, isDev, allowInsecure, liffFramed }));

  const res = NextResponse.next({ request: { headers } });
  applyTenantBranding(res, claims.tenantId ?? tenantHint);
  res.headers.set('x-trace-id', headers.get('x-trace-id') ?? '');
  if (isAdminRequest) {
    res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  }
  // Remember the last authenticated page so post-login flows can return the
  // user to where they actually work (fallback: persona home).
  if (
    req.method === 'GET' &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/login') &&
    !pathname.startsWith('/signup') &&
    !pathname.startsWith('/auth') &&
    !pathname.startsWith('/_next')
  ) {
    res.cookies.set(LAST_PATH_COOKIE, pathname, {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
  }
  return applyCsp(res, nonce, isDev, allowInsecure, liffFramed, pathname);
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
