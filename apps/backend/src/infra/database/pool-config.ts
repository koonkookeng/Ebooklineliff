// SSOT Phase 002 §5 / Phase 135 §11.9 — Prisma connection-pool configuration
// Canonical: apps/backend/src/infra/database/pool-config.ts
// - DATABASE_POOL_MAX was documented but never applied to the Prisma client.
//   Prisma reads `connection_limit` from the datasource URL, so the pool size
//   is injected there (existing query params preserved, invalid values ignored).
// - DATABASE_POOL_MIN has no Prisma relational equivalent; it stays a compose
//   sizing hint (documented, not silently misapplied).
// - Zero new deps.

/** Append `connection_limit` to a Postgres URL when a positive integer is set. */
export function pooledDatabaseUrl(
  url: string | undefined,
  poolMax: string | number | undefined,
): string | undefined {
  if (!url) return undefined;
  const max = typeof poolMax === 'number' ? poolMax : Number.parseInt(poolMax ?? '', 10);
  if (!Number.isFinite(max) || !Number.isInteger(max) || max <= 0) return url;
  // Never override an explicitly configured connection_limit.
  if (/[?&]connection_limit=/.test(url)) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}connection_limit=${max}`;
}
