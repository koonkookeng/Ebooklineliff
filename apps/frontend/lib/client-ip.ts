// SSOT — forward the edge-reported client IP from BFF proxies to the backend.
// Canonical: apps/frontend/lib/client-ip.ts
// - Route handlers proxy to the backend over the Docker network. Without an
//   explicit X-Forwarded-For every request reaches the backend from the
//   frontend container IP, collapsing every user into one rate-limit bucket
//   (the global guard keys counters by client IP).
// - Prefer the first X-Forwarded-For hop (client recorded by ngrok/proxy),
//   then X-Real-IP — matching auth-cookies forwardedHeaders().
// - Zero new deps; safe with Request / NextRequest.

export interface HeaderSource {
  headers: { get(name: string): string | null };
}

export function clientIpHeaders(req: HeaderSource | null | undefined): Record<string, string> {
  if (!req?.headers) return {};
  const raw = req.headers.get('x-forwarded-for');
  const forwarded = raw?.split(',')[0]?.trim();
  const ip = forwarded || req.headers.get('x-real-ip')?.trim() || '';
  if (!ip || /[\r\n]/.test(ip)) return {};
  return { 'x-forwarded-for': ip };
}
