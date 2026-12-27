// Shared cookie/token extraction for Fastify/Nest requests.
// Fastify does not parse the Cookie header without @fastify/cookie, so guards
// and resolvers must read the raw header (or a pre-parsed req.cookies map) and
// accept both the HTTPS `__Host-` cookie and its plain-HTTP twin.
export const SESSION_COOKIE_NAMES = [
  '__Host-next-auth.session-token',
  'next-auth.session-token',
  '__Host-session-token',
  'session-token',
] as const;

export const REFRESH_COOKIE_NAMES = [
  '__Host-next-auth.refresh-token',
  'next-auth.refresh-token',
] as const;

export interface RequestLike {
  headers?: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
}

function headerValue(req: RequestLike, name: string): string | undefined {
  const value = req.headers?.[name] ?? req.headers?.[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parseCookieHeader(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    if (!name) continue;
    const value = part.slice(eq + 1).trim();
    if (!(name in out)) {
      try {
        out[name] = decodeURIComponent(value);
      } catch {
        out[name] = value;
      }
    }
  }
  return out;
}

export function readCookieValue(
  req: RequestLike | undefined,
  names: readonly string[],
): string | undefined {
  if (!req) return undefined;
  // Always parse the raw header even when req.cookies exists: middlewares may
  // initialize it to an empty object before any parser populates it.
  const parsed = {
    ...parseCookieHeader(headerValue(req, 'cookie')),
    ...(req.cookies ?? {}),
  };
  for (const name of names) {
    const value = parsed[name];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return undefined;
}

export function extractSessionToken(req: RequestLike | undefined): string | null {
  if (!req) return null;
  const auth = headerValue(req, 'authorization');
  if (typeof auth === 'string' && auth.startsWith('Bearer ') && auth.length > 12) {
    return auth.slice('Bearer '.length);
  }
  return readCookieValue(req, SESSION_COOKIE_NAMES) ?? null;
}

export function extractRefreshToken(req: RequestLike | undefined): string | null {
  return readCookieValue(req, REFRESH_COOKIE_NAMES) ?? null;
}
