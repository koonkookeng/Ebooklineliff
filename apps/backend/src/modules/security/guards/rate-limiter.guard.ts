// SSOT Phase 127 §3.1/§8.1 — Redis edge rate-limiting guard (OWASP A07 brute-force)
// Canonical: apps/backend/src/modules/security/guards/rate-limiter.guard.ts
// (legacy src/backend/modules/security/guards/rate-limiter.guard.ts)
// - Fixed-window counter per SecurityRateLimitRule: over-limit => 429 with
//   retryAfterSec; attacker IPs already on the 24h block list => 403.
// - Fail-open on Redis outage (availability first; 050/122 precedent).
// - Pure evaluateRateLimit exported for contract tests.
// - Zero new deps.
import { CanActivate, ExecutionContext, ForbiddenException, HttpException, HttpStatus, Injectable, Optional } from '@nestjs/common';
import {
  ATTACKER_BLOCK_TTL_SEC,
  attackerBlockKey,
  securityRateLimitKey,
  type SecurityRateLimitRule,
} from '@repo/shared';

export interface RateLimitRedisPort {
  get(key: string): Promise<string | null>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<void>;
}

export function evaluateRateLimit(
  requestCount: number,
  rule: SecurityRateLimitRule,
): { allowed: boolean; retryAfterSec: number } {
  if (requestCount <= rule.maxRequestsPerMinute) return { allowed: true, retryAfterSec: 0 };
  return { allowed: false, retryAfterSec: rule.blockDurationSeconds };
}

/**
 * Health surfaces must never be throttled: kubelet probes (startup every 2s,
 * readiness 10s, liveness 20s) share the node IP counter and would otherwise
 * be 429'd into a crash-loop / traffic cutoff. They are unauthenticated,
 * read-only and cheap. `/network/ping` is the client connectivity probe: if
 * it were throttled the UI would report "offline" on a healthy connection.
 */
const RATE_LIMIT_EXEMPT_PREFIXES = ['/healthz', '/health', '/network/ping'] as const;

/**
 * Runtime global HTTP budget (per real client IP, forwarded by the BFF).
 * Isolated `RateLimiterGuard` construction keeps the 30/min contract default,
 * but the composed SPA fans out many BFF reads per page load (storefront feed,
 * trust, theme, cart, auth handshake, telemetry/polling), so the wired default
 * is 300/min/IP. Brute-force endpoints still have their stricter per-bucket
 * limits (AuthRateLimitService, GraphQL 100/min). Tunable via env.
 */
export const GLOBAL_RATE_LIMIT_DEFAULT_PER_MINUTE = 300;
const RATE_LIMIT_WINDOW_SEC = 60;

export function globalRateLimitRule(
  env: Record<string, string | undefined> = process.env,
): SecurityRateLimitRule {
  const parsed = Number.parseInt(env['RATE_LIMIT_GLOBAL_MAX_PER_MINUTE'] ?? '', 10);
  const maxRequestsPerMinute =
    Number.isFinite(parsed) && parsed > 0 ? parsed : GLOBAL_RATE_LIMIT_DEFAULT_PER_MINUTE;
  return {
    endpointPattern: 'global',
    maxRequestsPerMinute,
    blockDurationSeconds: RATE_LIMIT_WINDOW_SEC,
  };
}

export function isRateLimitExemptPath(pathname: string | undefined | null): boolean {
  if (!pathname) return false;
  const path = (pathname.split('?')[0] || '').replace(/^\/api\/v\d+/, '');
  return RATE_LIMIT_EXEMPT_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

@Injectable()
export class RateLimiterGuard implements CanActivate {
  constructor(
    private readonly redis: RateLimitRedisPort,
    @Optional() private readonly rule: SecurityRateLimitRule = {
      endpointPattern: 'global',
      maxRequestsPerMinute: 30,
      blockDurationSeconds: 60,
    },
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    interface LimitedRequest {
      ip?: string;
      route?: { path?: string };
      url?: string;
      headers?: Record<string, string | undefined>;
    }
    // A GraphQL execution context has no HTTP request at switchToHttp():
    // it lives in the context argument (#2 of root,args,context,info).
    // Without this fallback every guarded resolver crashed with
    // "Cannot read properties of undefined (reading 'headers')".
    const req =
      (context.switchToHttp().getRequest() as LimitedRequest | undefined) ??
      (context.getArgByIndex(2) as { req?: LimitedRequest } | undefined)?.req ??
      {};
    const clientIp =
      req.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
    // Health probes bypass both the block-list and the counter (see helper).
    if (isRateLimitExemptPath(req.route?.path ?? req.url)) return true;
    try {
      const blocked = await this.redis.get(attackerBlockKey(clientIp));
      if (blocked) {
        throw new ForbiddenException('IP temporarily blocked (security policy).');
      }
      const count = await this.redis.incr(securityRateLimitKey(this.rule.endpointPattern, clientIp));
      if (count === 1) await this.redis.expire(securityRateLimitKey(this.rule.endpointPattern, clientIp), 60);
      const verdict = evaluateRateLimit(count, this.rule);
      if (verdict.allowed) return true;
      await this.redis.expire(securityRateLimitKey(this.rule.endpointPattern, clientIp), 60).catch(() => undefined);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Rate limit exceeded. Slow down and retry.',
          retryAfterSec: verdict.retryAfterSec,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    } catch (err) {
      if (err instanceof HttpException) throw err;
      return true; // fail-open: never hard-down the shop on cache outage
    }
  }
}

/** Compat alias for the scaffold stub name (no behavior change). */
export const RateLimiterGuardGuard = RateLimiterGuard;

export { ATTACKER_BLOCK_TTL_SEC };
