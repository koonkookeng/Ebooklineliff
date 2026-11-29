// SSOT Phase 122 Task 2 §5.1 — Redis idempotency store (SET NX PX <3ms)
// Canonical: apps/backend/src/modules/resilience/stores/redis-idempotency.store.ts
// (legacy src/backend/modules/resilience/stores/redis-idempotency.store.ts)
// - Record lane (24h TTL) + lock lane (10s PX) over a structural Redis port
//   (RedisClusterService satisfies it; tests inject an in-memory fake).
//   Lock acquire uses SET key LOCKED PX <ms> NX and resolves 'OK'.
// - SHA-256 body hashing lives here (single implementation; the
//   interceptor delegates). Response bodies are sealed with the project's
//   FieldEncryptionService (AES-256-GCM) before storage; a record that cannot
//   be authenticated is never replayed (fail-closed). Cache faults still
//   degrade to a miss; writes are best-effort. Zero new deps.
import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { FieldEncryptionService, type EncryptedData } from '../../../common/crypto/field-encryption.service';
import {
  IDEMPOTENCY_DATA_TTL_SEC,
  IDEMPOTENCY_LOCK_TTL_MS,
  IdempotencyRecordSchema,
  idempotencyDataKey,
  idempotencyLockKey,
  type IdempotencyRecord,
} from '@repo/shared';

/** Minimal Redis surface the store needs (structural; no hard import). */
export interface IdempotencyRedisPort {
  get(key: string): Promise<string | null>;
  set(key: string, value: string | Buffer, ...args: Array<string | number>): Promise<unknown>;
  setnx(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
}

/** A cached record that cannot be authenticated is never replayed. */
export class IdempotencyDecryptionError extends Error {
  constructor(message = 'Idempotency record failed integrity verification') {
    super(message);
    this.name = 'IdempotencyDecryptionError';
  }
}

function isEncryptedEnvelope(value: unknown): value is EncryptedData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v['ciphertext'] === 'string' &&
    typeof v['iv'] === 'string' &&
    typeof v['authTag'] === 'string' &&
    typeof v['keyVersion'] === 'number'
  );
}

@Injectable()
export class RedisIdempotencyStore {
  private readonly crypto: FieldEncryptionService;

  constructor(redis: IdempotencyRedisPort, crypto?: FieldEncryptionService) {
    this.redis = redis;
    this.crypto = crypto ?? new FieldEncryptionService();
  }

  private readonly redis: IdempotencyRedisPort;

  /** Stable SHA-256 hex of a request body, folded with JWT/tenant scope. */
  static bodyHash(body: unknown, scope = ''): string {
    const hash = createHash('sha256').update(JSON.stringify(body ?? {}));
    if (scope) hash.update('\u0000principal\u0000').update(scope);
    return hash.digest('hex');
  }

  /**
   * Bind the client key to the authenticated principal so one tenant/user
   * cannot replay another's cached response. Unauthenticated requests keep
   * the raw key (no identity to fold in). Always <= 128 chars (SSOT schema).
   */
  static scopedKey(key: string, scope: string): string {
    if (!scope) return key;
    const suffix = createHash('sha256').update(scope).digest('hex').slice(0, 16);
    return `${key.slice(0, 128 - suffix.length - 1)}:${suffix}`;
  }

  /**
   * Cached record for a key (null on miss / corrupt / Redis fault).
   * A present-but-unauthentic envelope throws IdempotencyDecryptionError so
   * the interceptor rejects instead of replaying tampered/plaintext bytes.
   */
  async getRecord(key: string): Promise<IdempotencyRecord | null> {
    let raw: string | null;
    try {
      raw = await this.redis.get(idempotencyDataKey(key));
    } catch {
      return null;
    }
    if (!raw) return null;
    let candidate: unknown;
    try {
      candidate = JSON.parse(raw);
    } catch {
      return null; // corrupt cache row → miss (existing fail-open read)
    }
    const parsed = IdempotencyRecordSchema.safeParse(candidate);
    if (!parsed.success) return null;
    const envelope = parsed.data.responseBody;
    if (!isEncryptedEnvelope(envelope)) {
      throw new IdempotencyDecryptionError('Unencrypted idempotency record rejected');
    }
    let plain: string;
    try {
      plain = this.crypto.decrypt(envelope);
    } catch {
      throw new IdempotencyDecryptionError('Idempotency record authentication failed');
    }
    try {
      return { ...parsed.data, responseBody: JSON.parse(plain) as unknown };
    } catch {
      throw new IdempotencyDecryptionError('Decrypted idempotency record is not JSON');
    }
  }

  /** Cache a handler result (24h TTL; AES-256-GCM sealed; best-effort). */
  async putRecord(record: IdempotencyRecord, ttlSec = IDEMPOTENCY_DATA_TTL_SEC): Promise<void> {
    try {
      const plain = JSON.stringify(record.responseBody ?? null) ?? 'null';
      const envelope: EncryptedData = this.crypto.encrypt(plain);
      const sealed: IdempotencyRecord = { ...record, responseBody: envelope };
      await this.redis.set(idempotencyDataKey(record.key), JSON.stringify(sealed), 'EX', ttlSec);
    } catch {
      // Cache writes never break request handling.
    }
  }

  /**
   * Acquire the distributed lock (BDD-1 <3ms edge budget; true = owner).
   * Uses SET NX PX; falls back to setnx (second precision) when the
   * variadic form is unavailable.
   */
  async acquireLock(key: string, ttlMs = IDEMPOTENCY_LOCK_TTL_MS): Promise<boolean> {
    try {
      const res = await this.redis.set(idempotencyLockKey(key), 'LOCKED', 'PX', ttlMs, 'NX');
      if (res === 'OK') return true;
      if (res === null || res === undefined) {
        return this.redis.setnx(idempotencyLockKey(key), 'LOCKED', Math.max(1, Math.ceil(ttlMs / 1000)));
      }
      return false;
    } catch {
      return false;
    }
  }

  /** Release the distributed lock (best-effort). */
  async releaseLock(key: string): Promise<void> {
    try {
      await this.redis.del(idempotencyLockKey(key));
    } catch {
      // Lock TTL bounds the blast radius; release is best-effort.
    }
  }
}
