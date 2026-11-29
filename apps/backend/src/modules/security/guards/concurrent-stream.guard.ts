// SSOT Phase 119 Task 4 §5.2 — concurrent stream guard (edge takeover)
// Canonical: apps/backend/src/modules/security/guards/concurrent-stream.guard.ts
// (legacy src/backend/modules/security/guards/concurrent-stream.guard.ts)
// - Adapts the spec §5.2 guard to an atomic Redis Lua CAS (single EVAL via
//   evalLua — no hgetall→hset race): stale other-holder (≥10s) → silent
//   takeover; live other-holder (failed CAS) → evict + audit + deny with
//   CONCURRENT_STREAM_DENIED (<150ms budget); empty → register.
//   Fail-open to registration on Redis outage (availability wins; the DB
//   session row stays the durable guard).
// - Zero new deps.
import { CanActivate, ExecutionContext, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { EVICTION_SLA_MS, STREAM_HASH_TTL_SEC, STREAM_STALE_MS, activeStreamKey } from '@repo/shared';
import { PrismaService } from '../../../infra/database/prisma.service';
import { RedisClusterService } from '../../../infra/redis/redis-cluster.service';

// Atomic claim of the active-stream pointer (single EVAL: no hgetall→hset
// interleave). Returns { claimed(1/0), previousDeviceId, previousSessionToken }.
// A live other holder (fresh heartbeat) refuses the claim -> caller runs the
// evict path; a stale holder or empty slot is overwritten atomically.
const CLAIM_ACTIVE_STREAM_LUA = `
local key = KEYS[1]
local token = ARGV[1]
local now = tonumber(ARGV[4]) or 0
local staleMs = tonumber(ARGV[7]) or 0
local force = ARGV[9] == '1'
local existing = redis.call('HGET', key, 'sessionToken')
local prevDevice = redis.call('HGET', key, 'deviceId') or ''
if not force and existing and existing ~= token then
  local lastBeat = tonumber(redis.call('HGET', key, 'lastHeartbeatTime') or '0') or 0
  if (now - lastBeat) < staleMs then
    return {0, prevDevice, existing}
  end
end
redis.call('HSET', key,
  'sessionToken', ARGV[1],
  'fingerprintHash', ARGV[2],
  'lessonId', ARGV[3],
  'lastHeartbeatTime', ARGV[4],
  'ip', ARGV[5])
if ARGV[6] ~= '' then
  redis.call('HSET', key, 'deviceId', ARGV[6])
end
redis.call('EXPIRE', key, tonumber(ARGV[8]))
return {1, prevDevice, existing or ''}
`;

type LooseReq = Record<string, unknown>;

@Injectable()
export class ConcurrentStreamGuard implements CanActivate {
  private readonly logger = new Logger(ConcurrentStreamGuard.name);

  constructor(
    private readonly redis: RedisClusterService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const startedAt = Date.now();
    const req = context.switchToHttp().getRequest<LooseReq>();
    const user = (req['user'] as { id?: string } | undefined) ?? {};
    const body = (req['body'] ?? {}) as { lessonId?: string; fingerprintHash?: string; sessionToken?: string };
    const { lessonId, fingerprintHash, sessionToken } = body;
    if (!user.id || !fingerprintHash || !sessionToken) {
      throw new UnauthorizedException('Security Context Missing');
    }
    const key = activeStreamKey(user.id);
    const ip = ((req['ip'] as string | undefined) ?? '0.0.0.0');
    let claimed = true;
    let activeDeviceId: string | null = null;
    let previousToken: string | null = null;
    const cas = this.redis as unknown as { evalLua?: (...a: unknown[]) => Promise<unknown> };
    if (typeof cas.evalLua !== 'function') {
      // Redis without EVAL support (older clusters / in-memory test doubles):
      // fall back to the hgetall/hset pointer path. Production Redis has
      // evalLua and always takes the atomic CAS branch below.
      try {
        const existing = await this.redis.hgetall(key);
        if (existing && existing['sessionToken'] && existing['sessionToken'] !== sessionToken) {
          const lastBeat = Number(existing['lastHeartbeatTime'] ?? 0);
          if (Date.now() - lastBeat < STREAM_STALE_MS) {
            claimed = false;
            activeDeviceId = existing['deviceId'] ?? null;
            previousToken = existing['sessionToken'];
          }
        }
        if (claimed) {
          await this.redis.hset(key, {
            sessionToken,
            fingerprintHash,
            lessonId: lessonId ?? '',
            lastHeartbeatTime: String(Date.now()),
            ip,
          });
          await this.redis.expire(key, STREAM_HASH_TTL_SEC);
        }
      } catch (err) {
        this.logger.warn(`Concurrent guard fallback fail-open for ${user.id}: ${(err as Error).message}`);
        claimed = true;
      }
      if (!claimed) {
        const db = this.prisma as unknown as {
          securityAuditLog: { create(a: unknown): Promise<unknown> };
          activeSession: { updateMany(a: unknown): Promise<unknown> };
        };
        await db.securityAuditLog.create({
          data: {
            userId: user.id,
            action: 'CONCURRENT_STREAM',
            eventType: 'CONCURRENT_STREAM_DETECTED',
            fingerprintHash,
            ipAddress: ip,
            granted: false,
            metadata: { attemptedLessonId: lessonId ?? null, activeDeviceId },
          },
        }).catch(() => undefined);
        await db.activeSession.updateMany({
          where: { userId: user.id, sessionToken: previousToken ?? '' },
          data: { sessionStatus: 'EVICTED_CONCURRENT' },
        }).catch(() => undefined);
        throw new UnauthorizedException({
          errorCode: 'CONCURRENT_STREAM_DENIED',
          message: 'บัญชีนี้กำลังรับชมวิดีโออยู่บนอุปกรณ์อื่น',
          activeDeviceId,
        });
      }
      return true;
    }
    try {
      const raw = (await this.redis.evalLua(CLAIM_ACTIVE_STREAM_LUA, [key], [
        sessionToken,
        fingerprintHash,
        lessonId ?? '',
        String(Date.now()),
        ip,
        '', // guard has no device binding context; heartbeat supplies deviceId
        String(STREAM_STALE_MS),
        String(STREAM_HASH_TTL_SEC),
        '0', // no force
      ])) as unknown[];
      claimed = Number(raw?.[0]) === 1;
      activeDeviceId = (raw?.[1] as string) || null;
      previousToken = (raw?.[2] as string) || null;
    } catch (err) {
      // Fail-open to registration on Redis outage (availability wins; the DB
      // session row stays the durable guard).
      this.logger.warn(`Concurrent guard fail-open for ${user.id}: ${(err as Error).message}`);
      claimed = true;
    }
    if (!claimed) {
      // Failed CAS == live other holder -> evict + audit + deny (§5.2 path).
      const db = this.prisma as unknown as {
        securityAuditLog: { create(a: unknown): Promise<unknown> };
        activeSession: { updateMany(a: unknown): Promise<unknown> };
      };
      await db.securityAuditLog.create({
        data: {
          userId: user.id,
          action: 'CONCURRENT_STREAM',
          eventType: 'CONCURRENT_STREAM_DETECTED',
          fingerprintHash,
          ipAddress: ip,
          granted: false,
          metadata: { attemptedLessonId: lessonId ?? null, activeDeviceId },
        },
      }).catch(() => undefined);
      await db.activeSession.updateMany({
        where: { userId: user.id, sessionToken: previousToken ?? '' },
        data: { sessionStatus: 'EVICTED_CONCURRENT' },
      }).catch(() => undefined);
      throw new UnauthorizedException({
        errorCode: 'CONCURRENT_STREAM_DENIED',
        message: 'บัญชีนี้กำลังรับชมวิดีโออยู่บนอุปกรณ์อื่น',
        activeDeviceId,
      });
    }
    const elapsedMs = Date.now() - startedAt;
    if (elapsedMs > EVICTION_SLA_MS) {
      this.logger.warn(`Concurrent guard SLA breach for ${user.id}: ${elapsedMs}ms`);
    }
    return true;
  }
}
