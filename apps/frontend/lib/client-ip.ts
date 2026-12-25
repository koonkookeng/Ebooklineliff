// SSOT — forward the edge-reported client IP from BFF proxies to the backend.
// Canonical: apps/frontend/lib/client-ip.ts
// - Route handlers proxy to the backend over the Docker network. Without an
//   explicit X-Forwarded-For every request reaches the backend from the
//   frontend container IP, collapsing every user into one rate-limit bucket
//   (the global guard keys counters by client IP).
// - Use the LAST X-Forwarded-For hop (the address appended by the edge proxy
//   that actually saw the caller); the leftmost hop is client-controlled and
//   must not be trusted for rate-limit keys. Fall back to X-Real-IP.
// - Zero new deps; safe with Request / NextRequest.

export interface HeaderSource {
  headers: { get(name: string): string | null };
}

export function clientIpHeaders(req: HeaderSource | null | undefined): Record<string, string> {
  if (!req?.headers) return {};
  const raw = req.headers.get('x-forwarded-for');
  const hops = (raw ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const forwarded = hops.at(-1);
  const ip = forwarded || req.headers.get('x-real-ip')?.trim() || '';
  if (!ip || /[\r\n]/.test(ip)) return {};
  return { 'x-forwarded-for': ip };
}
