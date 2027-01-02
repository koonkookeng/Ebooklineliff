// SSOT Phase 172 — E2E auth helper for gate specs.
// Signs short-lived HS256 test JWTs using the same secret the frontend
// middleware reads (env or local .env files, dev fallback). Only used by
// tests/pwa so protected routes can be exercised without a real LINE login.
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { APIRequestContext, BrowserContext, Page, Response } from '@playwright/test';

const DEV_FALLBACK_SECRET = 'secret-key-144-xz-dev-only-change-me';

function resolveJwtSecret(): string {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) return process.env.JWT_SECRET.trim();
  for (const candidate of [
    resolve(process.cwd(), 'apps/frontend/.env.local'),
    resolve(process.cwd(), '.env'),
  ]) {
    if (!existsSync(candidate)) continue;
    const text = readFileSync(candidate, 'utf8');
    const match = text.match(/^\s*JWT_SECRET\s*=\s*["']?([^"'\r\n]+)["']?/m);
    if (match?.[1]) return match[1].trim();
  }
  return DEV_FALLBACK_SECRET;
}

function base64url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

export function signTestJwt(role = 'MEMBER', tenantId = 'default', sub = 'e2e-user'): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({
      sub,
      role,
      tenantId,
      iat: now,
      exp: now + 60 * 60,
    }),
  );
  const signature = createHmac('sha256', resolveJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

export function authHeaders(role = 'MEMBER', tenantId = 'default'): Record<string, string> {
  return { Authorization: `Bearer ${signTestJwt(role, tenantId)}` };
}

/** Install the plain HTTP session cookie accepted by middleware in dev. */
export async function addAuthCookie(
  context: BrowserContext,
  role = 'SUPER_ADMIN',
  tenantId = 'default',
): Promise<void> {
  const baseUrl = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
  const origin = new URL(baseUrl).origin;
  await context.addCookies([
    {
      name: 'next-auth.session-token',
      value: signTestJwt(role, tenantId),
      url: origin,
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    },
  ]);
}

export const CONTEXT_HEADER_NAMES = [
  'X-Persona-Type',
  'X-2FA-Verified',
  'X-Locale',
  'X-Currency',
  'X-Country',
  'X-Idempotency-Key',
] as const;

export function fullContextHeaders(
  overrides: Partial<Record<(typeof CONTEXT_HEADER_NAMES)[number], string>> = {},
): Record<string, string> {
  return {
    'X-Persona-Type': 'BUYER',
    'X-2FA-Verified': 'true',
    'X-Locale': 'th-TH',
    'X-Currency': 'THB',
    'X-Country': 'TH',
    'X-Idempotency-Key': 'gate-test-idem-1',
    ...overrides,
  };
}

const TRANSIENT_NAV_ERROR =
  /ERR_NETWORK_CHANGED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_ABORTED|ERR_FAILED|Target page, context or browser has been closed/i;

const TRANSIENT_REQUEST_ERROR =
  /socket hang up|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EPIPE|other side closed|Target page, context or browser has been closed/i;

/**
 * Retry a network-bound call on transient socket resets. Next's dev server
 * occasionally closes keep-alive sockets while recompiling routes under load.
 */
export async function withNetworkRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!TRANSIENT_REQUEST_ERROR.test(String(error))) throw error;
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 250 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function fetchText(request: APIRequestContext, path: string): Promise<string> {
  return withNetworkRetry(async () => {
    const res = await request.get(path);
    if (!res.ok()) throw new Error(`GET ${path} failed with ${res.status()}`);
    return res.text();
  });
}

/**
 * Navigate with a small retry budget for transient dev-server/network blips
 * (Next dev route compilation can reset an in-flight request under load).
 */
export async function gotoWithRetry(
  page: Page,
  url: string,
  options: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle' | 'commit'; timeout?: number } = {},
): Promise<Response | null> {
  const init = {
    waitUntil: options.waitUntil ?? 'domcontentloaded',
    timeout: options.timeout ?? 120000,
  } as const;
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await page.goto(url, init);
    } catch (error) {
      lastError = error;
      if (!TRANSIENT_NAV_ERROR.test(String(error))) throw error;
      await page.waitForTimeout(300 * (attempt + 1));
    }
  }
  throw lastError;
}
