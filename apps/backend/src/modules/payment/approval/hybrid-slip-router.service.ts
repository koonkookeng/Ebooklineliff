// SSOT Phase 153 §2/§5.2 Layer 1 -> Layer 2 hybrid routing.
// Canonical: apps/backend/src/modules/payment/approval/hybrid-slip-router.service.ts
// - Primary third-party API with a Redis-backed quota + circuit breaker
//   (CLOSED / HALF_OPEN / OPEN) and a hard timeout; ANY failure fails over to
//   the self-hosted internal engine instead of failing the buyer.
// - Pure helpers (circuitState / withTimeout / classifyPrimaryError) are
//   exported so the contract suite can pin the state machine deterministically.
import { Injectable } from '@nestjs/common';

export interface SlipRouterCachePort {
  get(key: string): Promise<string | null>;
  setex(key: string, ttlSeconds: number, value: string): Promise<void>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<void>;
  del(...keys: string[]): Promise<void>;
}

export interface PrimarySlipResult {
  transRef: string;
  amount: number;
  receivingAccount: string;
  receivingBankCode: string;
  receivingName?: string;
  slipTimestamp?: Date;
  quotaRemaining?: number;
}

export interface InternalSlipContext {
  tenantId: string;
  expectedAmount: number;
  whitelistHashes: string[];
  whitelistBankCodes: string[];
}

export interface InternalEngineEvidence {
  isSlip: boolean;
  qrPayload: string | null;
  qrValid: boolean;
  qrAmount: number | null;
  ocrAmount: number | null;
  amount: number | null;
  thaiKeywords: boolean;
  layoutMatched: boolean;
  transRef: string | null;
  imagePhash: string | null;
  elaAnomaly: boolean;
  metadataSoftware: string | null;
  receivingBankCode: string | null;
  receivingAccount: string | null;
  receivingName: string | null;
  baselineAligned: boolean;
  slipTimestamp: Date | null;
  crossSourceConsistent: boolean;
}

export interface PrimarySlipPort {
  verify(imageUrl: string): Promise<PrimarySlipResult>;
}

export interface InternalSlipPort {
  verify(imageUrl: string, context: InternalSlipContext): Promise<InternalEngineEvidence>;
}

export type SlipRouteResult =
  | { layer: 'THIRD_PARTY_API'; primary: PrimarySlipResult; evidence?: undefined; failoverReason?: undefined }
  | { layer: 'INTERNAL_ENGINE'; evidence: InternalEngineEvidence; primary?: undefined; failoverReason: string };

export type CircuitState = 'CLOSED' | 'HALF_OPEN' | 'OPEN';

export const PRIMARY_FAILURE_THRESHOLD = 3;
export const PRIMARY_OPEN_MS = 30_000;
export const PRIMARY_TIMEOUT_MS = 3_000;

export const CIRCUIT_FAILURES_KEY = 'slip:primary:failures';
export const CIRCUIT_OPEN_UNTIL_KEY = 'slip:primary:open_until';
export const PRIMARY_QUOTA_KEY = 'slip:primary:quota_remaining';

/** Closed while healthy; Open during the cool-down; Half-Open for the probe. */
export function circuitState(openUntil: number, failures: number, now: number): CircuitState {
  if (now < openUntil) return 'OPEN';
  if (failures >= PRIMARY_FAILURE_THRESHOLD) return 'HALF_OPEN';
  return 'CLOSED';
}

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(Object.assign(new Error('PRIMARY_TIMEOUT'), { code: 'TIMEOUT' }));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function classifyPrimaryError(error: unknown): 'QUOTA_EXHAUSTED' | 'PROVIDER_ERROR' | 'TIMEOUT' {
  const candidate = error as { code?: string; status?: number; message?: string } | null;
  const text = `${candidate?.code ?? ''} ${candidate?.message ?? ''}`;
  if (candidate?.status === 429 || /quota|rate.?limit|429/i.test(text)) return 'QUOTA_EXHAUSTED';
  if (candidate?.code === 'TIMEOUT') return 'TIMEOUT';
  return 'PROVIDER_ERROR';
}

@Injectable()
export class HybridSlipRouter {
  constructor(
    private readonly primary: PrimarySlipPort,
    private readonly internal: InternalSlipPort,
    private readonly cache: SlipRouterCachePort,
  ) {}

  async route(imageUrl: string, context: InternalSlipContext): Promise<SlipRouteResult> {
    const openUntil = Number((await this.cache.get(CIRCUIT_OPEN_UNTIL_KEY).catch(() => null)) ?? 0);
    const failures = Number((await this.cache.get(CIRCUIT_FAILURES_KEY).catch(() => null)) ?? 0);
    const state = circuitState(openUntil, failures, Date.now());
    if (state === 'OPEN') return this.fallback(imageUrl, context, 'CIRCUIT_OPEN');

    const quotaRaw = await this.cache.get(PRIMARY_QUOTA_KEY).catch(() => null);
    const quota = quotaRaw === null ? Number.NaN : Number(quotaRaw);
    if (Number.isFinite(quota) && quota <= 0) return this.fallback(imageUrl, context, 'QUOTA_EXHAUSTED');

    try {
      const primary = await withTimeout(this.primary.verify(imageUrl), PRIMARY_TIMEOUT_MS);
      await this.cache.del(CIRCUIT_FAILURES_KEY).catch(() => undefined);
      if (primary.quotaRemaining !== undefined) {
        await this.cache
          .setex(PRIMARY_QUOTA_KEY, 60, String(primary.quotaRemaining))
          .catch(() => undefined);
      }
      return { layer: 'THIRD_PARTY_API', primary };
    } catch (error) {
      const nextFailures = await this.cache.incr(CIRCUIT_FAILURES_KEY).catch(() => failures + 1);
      await this.cache.expire(CIRCUIT_FAILURES_KEY, 60).catch(() => undefined);
      if (nextFailures >= PRIMARY_FAILURE_THRESHOLD) {
        await this.cache
          .setex(CIRCUIT_OPEN_UNTIL_KEY, 60, String(Date.now() + PRIMARY_OPEN_MS))
          .catch(() => undefined);
      }
      const reason = classifyPrimaryError(error);
      if (reason === 'QUOTA_EXHAUSTED') {
        await this.cache.setex(PRIMARY_QUOTA_KEY, 60, '0').catch(() => undefined);
      }
      return this.fallback(imageUrl, context, reason);
    }
  }

  private async fallback(
    imageUrl: string,
    context: InternalSlipContext,
    reason: string,
  ): Promise<SlipRouteResult> {
    const evidence = await this.internal.verify(imageUrl, context);
    return { layer: 'INTERNAL_ENGINE', evidence, failoverReason: reason };
  }
}
