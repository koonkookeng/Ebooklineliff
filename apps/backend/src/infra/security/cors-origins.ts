// SSOT — Browser CORS allowlist for the HTTP API (Fastify @fastify/cors).
// Canonical: apps/backend/src/infra/security/cors-origins.ts
//
// The allowlist is always the static R2/LIFF baseline plus:
//   1. explicit CORS_ALLOWED_ORIGINS entries (comma-separated), and
//   2. the deployment's configured public web origins (FRONTEND_URL,
//      WEB_APP_URL, NEXT_PUBLIC_WEB_APP_URL), so a stale shell-level
//      CORS_ALLOWED_ORIGINS cannot lock out localhost or the active tunnel.
// Every entry is normalized to its URL origin; malformed entries are ignored
// instead of reflecting arbitrary input.
import { R2_CORS_RULES } from './cloudflare-cors.config';

const LOCAL_DEV_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function normalizeOrigin(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

function appendOrigin(target: Set<string>, value: string | undefined): void {
  const origin = normalizeOrigin(value);
  if (origin) target.add(origin);
}

export function resolveCorsAllowedOrigins(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const allowed = new Set<string>();
  for (const origin of R2_CORS_RULES[0].AllowedOrigins) appendOrigin(allowed, origin);
  for (const entry of (env['CORS_ALLOWED_ORIGINS'] ?? '').split(',')) {
    appendOrigin(allowed, entry);
  }
  appendOrigin(allowed, env['FRONTEND_URL']);
  appendOrigin(allowed, env['WEB_APP_URL']);
  appendOrigin(allowed, env['NEXT_PUBLIC_WEB_APP_URL']);
  return allowed;
}

export function isCorsOriginAllowed(
  origin: string | undefined,
  allowed: ReadonlySet<string>,
  isProduction: boolean,
): boolean {
  // Requests without Origin (server-to-server, webhooks, health) stay allowed.
  if (!origin) return true;
  if (allowed.has(origin)) return true;
  return !isProduction && LOCAL_DEV_ORIGIN_RE.test(origin);
}
