// SSOT Phase 131 §6.1 — Same-origin session cookie helpers for the auth BFF
// Canonical: apps/frontend/lib/auth-cookies.ts
//
// The backend is on a different origin (and port) than the browser in local dev,
// so only Next.js route handlers can set cookies the browser will send back to
// the app. All auth cookies are HttpOnly + SameSite=Lax (`__Host-` + Secure on
// HTTPS, which also enforces Path=/ and forbids Domain). Lax is required so the
// session cookie is sent on the top-level redirect after an OAuth provider
// callback; Strict makes the first post-login page request look anonymous.
import type { NextRequest, NextResponse } from 'next/server';
import { sanitizeNextPath } from '@repo/shared';
import { personaHomePath, personaRouteOwner } from './persona-routes';
import { clientIpHeaders } from './client-ip';
import { backendBaseUrl } from './backend-url';

export { backendBaseUrl };

export const SESSION_COOKIE = '__Host-next-auth.session-token';
export const REFRESH_COOKIE = '__Host-next-auth.refresh-token';
// Binds an in-flight OAuth flow to the browser that started it (login-CSRF guard).
// SameSite=Lax so the cookie survives the provider's top-level GET callback.
export const STATE_COOKIE = '__Host-webauth-state';
// Persona frontend (CLIENT/CREATOR/ADMIN) the OAuth flow started from, so the
// callback can land on that persona's home / return errors to its login page
// (the provider redirect itself cannot carry extra query params reliably).
export const PERSONA_COOKIE = '__Host-webauth-persona';
export const PERSONA_COOKIE_VALUES = ['CLIENT', 'CREATOR', 'ADMIN'] as const;
export type PersonaCookieValue = (typeof PERSONA_COOKIE_VALUES)[number];

export function normalizePersonaCookie(value: unknown): PersonaCookieValue | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase();
  return (PERSONA_COOKIE_VALUES as readonly string[]).includes(upper) ? (upper as PersonaCookieValue) : null;
}

export const ACCESS_MAX_AGE_SEC = 15 * 60;
export const REFRESH_MAX_AGE_SEC = 7 * 24 * 60 * 60;
export const STATE_MAX_AGE_SEC = 10 * 60;

const BACKEND_TIMEOUT_MS = 10_000;

function firstHeader(value: string | null): string | null {
  const first = value?.split(',')[0]?.trim();
  return first ? first : null;
}

/** Public origin as seen by the browser (ngrok/proxy aware). */
export function resolvePublicOrigin(req: NextRequest): string {
  const host =
    firstHeader(req.headers.get('x-forwarded-host')) ?? req.headers.get('host') ?? req.nextUrl.host;
  const proto =
    firstHeader(req.headers.get('x-forwarded-proto')) ?? req.nextUrl.protocol.replace(/:$/, '');
  const scheme = proto === 'https' ? 'https' : 'http';
  try {
    // `new URL` normalises and rejects injected host values before they can be
    // baked into an OAuth `redirect_uri` or a magic-link base.
    return new URL(`${scheme}://${host}`).origin;
  } catch {
    return req.nextUrl.origin;
  }
}

/**
 * Canonical app origin used to build OAuth redirect URIs.
 * `WEB_APP_URL` pins the value in production (must be registered in the
 * provider console); without it the proxy-aware request origin is used.
 */
export function publicAppOrigin(req: NextRequest): string {
  const requestOrigin = resolvePublicOrigin(req);
  // Local development: keep the OAuth redirect on the exact origin the browser
  // is using (the state cookie is origin-bound). WEB_APP_URL may still point at
  // an ngrok tunnel for LINE MINI App/webhook work, which must not hijack a
  // localhost login round-trip.
  try {
    const host = new URL(requestOrigin).hostname;
    if (host === 'localhost' || host === '127.0.0.1') return requestOrigin;
  } catch {
    // fall through to the configured origin
  }
  const configured = (process.env.WEB_APP_URL ?? process.env.NEXT_PUBLIC_WEB_APP_URL ?? '').trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through to request origin
    }
  }
  return requestOrigin;
}

export function safeNextPath(next: unknown): string {
  return sanitizeNextPath(next, '/');
}

interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: '/';
  maxAge: number;
}

function cookieOptions(maxAge: number, secure = true): CookieOptions {
  return { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge };
}

/**
 * Protocol-aware cookie naming. Browsers reject `__Host-` cookies without the
 * Secure attribute, and reject Secure cookies set from plain-http origins
 * that are not trustworthy (LAN IPs, some browsers on http://127.0.0.1) —
 * which silently broke login outside https://localhost. So: https origins
 * keep the `__Host-` names + Secure; http origins use plain names without
 * Secure. Readers always accept both names.
 */
export function isSecureRequest(req: NextRequest): boolean {
  const forwarded = (req.headers.get('x-forwarded-proto') ?? '').split(',')[0]?.trim().toLowerCase();
  if (forwarded) return forwarded === 'https';
  return req.nextUrl.protocol === 'https:';
}

export const SESSION_COOKIE_PLAIN = 'next-auth.session-token';
export const REFRESH_COOKIE_PLAIN = 'next-auth.refresh-token';
export const STATE_COOKIE_PLAIN = 'webauth-state';
export const PERSONA_COOKIE_PLAIN = 'webauth-persona';
export const SESSION_COOKIE_NAMES = [SESSION_COOKIE, SESSION_COOKIE_PLAIN] as const;

export function sessionCookieNameFor(req: NextRequest): string {
  return isSecureRequest(req) ? SESSION_COOKIE : SESSION_COOKIE_PLAIN;
}
export function refreshCookieNameFor(req: NextRequest): string {
  return isSecureRequest(req) ? REFRESH_COOKIE : REFRESH_COOKIE_PLAIN;
}
export function stateCookieNameFor(req: NextRequest): string {
  return isSecureRequest(req) ? STATE_COOKIE : STATE_COOKIE_PLAIN;
}
export function personaCookieNameFor(req: NextRequest): string {
  return isSecureRequest(req) ? PERSONA_COOKIE : PERSONA_COOKIE_PLAIN;
}

/** Read a cookie by either its `__Host-` or plain name (protocol migration). */
export function readCookieDual(req: NextRequest, hostName: string, plainName: string): string | undefined {
  return req.cookies.get(hostName)?.value ?? req.cookies.get(plainName)?.value;
}
export function readSessionCookie(req: NextRequest): string | undefined {
  return readCookieDual(req, SESSION_COOKIE, SESSION_COOKIE_PLAIN);
}
export function readStateCookie(req: NextRequest): string | undefined {
  return readCookieDual(req, STATE_COOKIE, STATE_COOKIE_PLAIN);
}
export function readRefreshCookie(req: NextRequest): string | undefined {
  return readCookieDual(req, REFRESH_COOKIE, REFRESH_COOKIE_PLAIN);
}

export interface SessionCookiePayload {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
}

export function applySessionCookies(res: NextResponse, session: SessionCookiePayload, req?: NextRequest): void {
  const secure = req ? isSecureRequest(req) : true;
  const sessionName = req ? sessionCookieNameFor(req) : SESSION_COOKIE;
  const refreshName = req ? refreshCookieNameFor(req) : REFRESH_COOKIE;
  res.cookies.set(sessionName, session.accessToken, cookieOptions(session.expiresIn ?? ACCESS_MAX_AGE_SEC, secure));
  res.cookies.set(refreshName, session.refreshToken, cookieOptions(REFRESH_MAX_AGE_SEC, secure));
  // Expire the alternate naming scheme so a stale cookie left from the other
  // protocol cannot shadow the fresh session on dual-read.
  const otherSessionName = sessionName === SESSION_COOKIE ? SESSION_COOKIE_PLAIN : SESSION_COOKIE;
  const otherRefreshName = refreshName === REFRESH_COOKIE ? REFRESH_COOKIE_PLAIN : REFRESH_COOKIE;
  const otherSecure = otherSessionName === SESSION_COOKIE;
  res.cookies.set(otherSessionName, '', cookieOptions(0, otherSecure));
  res.cookies.set(otherRefreshName, '', cookieOptions(0, otherSecure));
}

/**
 * Translate the HttpOnly session cookie into a Bearer token for the backend.
 * Fastify has no Cookie parser, so a raw forwarded Cookie header is invisible to
 * `JwtAuthGuard`; BFF routes call this to bridge cookie → Authorization (F-016).
 */
export function bearerFromCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';').map((c) => c.trim());
  for (const name of SESSION_COOKIE_NAMES) {
    const found = parts.find((c) => c.startsWith(`${name}=`));
    if (found) {
      const value = decodeURIComponent(found.slice(name.length + 1));
      if (value) return `Bearer ${value}`;
    }
  }
  return null;
}

export function clearSessionCookies(res: NextResponse, _req?: NextRequest): void {
  // Always expire both naming schemes: browsers keep Secure cookies on
  // localhost and older sessions may have used the other scheme, so clearing
  // only the current one can leave a stale token behind.
  res.cookies.set(SESSION_COOKIE, '', cookieOptions(0, true));
  res.cookies.set(SESSION_COOKIE_PLAIN, '', cookieOptions(0, false));
  res.cookies.set(REFRESH_COOKIE, '', cookieOptions(0, true));
  res.cookies.set(REFRESH_COOKIE_PLAIN, '', cookieOptions(0, false));
}

function stateCookieOptions(maxAge: number, secure = true) {
  return { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge };
}

export function applyStateCookie(res: NextResponse, state: string, req?: NextRequest): void {
  const secure = req ? isSecureRequest(req) : true;
  const name = req ? stateCookieNameFor(req) : STATE_COOKIE;
  res.cookies.set(name, state, stateCookieOptions(STATE_MAX_AGE_SEC, secure));
  const other = name === STATE_COOKIE ? STATE_COOKIE_PLAIN : STATE_COOKIE;
  res.cookies.set(other, '', stateCookieOptions(0, other === STATE_COOKIE));
}

export function clearStateCookie(res: NextResponse, _req?: NextRequest): void {
  res.cookies.set(STATE_COOKIE, '', stateCookieOptions(0, true));
  res.cookies.set(STATE_COOKIE_PLAIN, '', stateCookieOptions(0, false));
}

export function applyPersonaCookie(res: NextResponse, persona: PersonaCookieValue, req?: NextRequest): void {
  const secure = req ? isSecureRequest(req) : true;
  const name = req ? personaCookieNameFor(req) : PERSONA_COOKIE;
  res.cookies.set(name, persona, stateCookieOptions(STATE_MAX_AGE_SEC, secure));
  const other = name === PERSONA_COOKIE ? PERSONA_COOKIE_PLAIN : PERSONA_COOKIE;
  res.cookies.set(other, '', stateCookieOptions(0, other === PERSONA_COOKIE));
}

export function clearPersonaCookie(res: NextResponse, _req?: NextRequest): void {
  res.cookies.set(PERSONA_COOKIE, '', stateCookieOptions(0, true));
  res.cookies.set(PERSONA_COOKIE_PLAIN, '', stateCookieOptions(0, false));
}

export function personaFromCookie(req: NextRequest): PersonaCookieValue | null {
  return normalizePersonaCookie(readCookieDual(req, PERSONA_COOKIE, PERSONA_COOKIE_PLAIN));
}

/** Last authenticated page visited (set by middleware) for post-login return. */
export const LAST_PATH_COOKIE = 'kookoobook-last-path';

export function readLastPath(req: NextRequest): string | null {
  const raw = req.cookies.get(LAST_PATH_COOKIE)?.value;
  if (!raw) return null;
  let decoded = raw;
  try { decoded = decodeURIComponent(raw); } catch { /* keep raw */ }
  if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.includes('\\')) return null;
  if (/^(\/login|\/signup|\/auth|\/scan-login|\/consent|\/maintenance|\/api\/)/.test(decoded)) return null;
  return decoded;
}

/**
 * Post-login destination: explicit backend `next` wins; otherwise fall back
 * to the last page the user actually used (redux of persona home).
 */
export function resolvePostLoginDestination(
  req: NextRequest,
  backendNext: unknown,
  persona: PersonaCookieValue | null,
): string {
  const candidate = safeNextPath(backendNext);
  const home = persona ? personaHomePath(persona) : null;
  // Persona separation: a destination owned by another frontend (e.g.
  // /admin carried into a Creator sign-in) is never honored — fall back to
  // this persona's home. Last-page return likewise stays within the persona
  // (admins use the Admin HQ frontend after an Admin sign-in, not a Creator
  // page they happened to visit).
  const candidateOwner = persona ? personaRouteOwner(candidate) : null;
  const candidateUsable =
    candidate !== '/' &&
    (!persona || candidateOwner === null || candidateOwner === persona);
  if (candidateUsable && candidate !== home) return candidate;
  const last = readLastPath(req);
  if (last && persona) {
    const owner = personaRouteOwner(last);
    if (owner === persona || owner === null) return last;
  } else if (last && candidate === '/') {
    return last;
  }
  return candidateUsable ? candidate : (home ?? '/');
}

/** Forwards client metadata so backend rate limiting and audit logs see the real IP. */
export function forwardedHeaders(req: NextRequest): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'User-Agent': req.headers.get('user-agent') ?? 'web-auth-bff',
    ...clientIpHeaders(req),
    ...(req.headers.get('x-forwarded-proto')
      ? { 'X-Forwarded-Proto': firstHeader(req.headers.get('x-forwarded-proto')) ?? 'https' }
      : {}),
  };
}

export async function postToBackend(
  req: NextRequest,
  path: string,
  body: unknown,
  extraHeaders?: Record<string, string>,
): Promise<Response> {
  return fetch(`${backendBaseUrl()}/api/v1${path}`, {
    method: 'POST',
    headers: { ...forwardedHeaders(req), ...(extraHeaders ?? {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
  });
}

export async function getFromBackend(
  req: NextRequest,
  path: string,
  accessToken: string,
): Promise<Response> {
  return fetch(`${backendBaseUrl()}/api/v1${path}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json', ...clientIpHeaders(req) },
    cache: 'no-store',
    signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
  });
}
