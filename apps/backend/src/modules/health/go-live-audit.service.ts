// SSOT Phase 130 §5.2/§11 — go-live audit service (9-gate final clearance)
// Canonical: apps/backend/src/modules/health/go-live-audit.service.ts
// (legacy src/backend/modules/health/*)
// - RISK_CALL: no @nestjs/terminus (not installed) — readiness is two
//   timed port pings (Prisma $queryRaw SELECT 1 + Redis GET) with a
//   redacted envelope (no hosts, DSNs, or secrets — Gate 4). The 001
//   liveness lane stays untouched; this file owns readiness + audit.
// - buildGoLiveReport() is fail-closed: Zod rejects anything but a
//   100-or-nothing pass. Ports-based (tsx-importable). Zero new deps.
import { Injectable, Optional } from '@nestjs/common';
import {
  GoLiveAuditReportSchema,
  gatekeepersPass,
  overallScoreFor,
  type GoLiveAuditReport,
  type ProductionHealthStatus,
} from '@repo/shared';

export interface ReadinessDbPort {
  queryRaw(args: unknown): Promise<unknown>;
}

export interface ReadinessEdgePort {
  get(key: string): Promise<string | null>;
  /** Optional on minimal ports (RedisClusterService implements both). */
  setex?(key: string, ttlSeconds: number, value: string): Promise<void>;
  del?(...keys: string[]): Promise<void>;
}

/** Payment upstream health port — injected by callers that already own a client. */
export interface ReadinessPaymentPort {
  probe(): Promise<boolean>;
}

/** Object-storage (R2) health port — injected by callers that own the vault. */
export interface ReadinessStoragePort {
  probe(): Promise<boolean>;
}

const CIRCUIT_KEY = 'golive:circuit-open';
const CIRCUIT_TTL_SEC = 300;
const PAYMENT_PROBE_TIMEOUT_MS = 1500;

/**
 * Default probe: GET the configured payment/EasySlip health URL. When no URL
 * is configured there is no signal to probe, so the gate stays honest-but-
 * permissive (never a false MAINTENANCE). A caller with a real client can
 * inject ReadinessPaymentPort to override this.
 */
function defaultPaymentProbe(): ReadinessPaymentPort {
  const raw = process.env.PAYMENT_UPSTREAM_HEALTH_URL ?? process.env.EASYSLIP_API_URL ?? '';
  const url = raw
    .replace(/\/api\/v1\/verify\/?$/, '')
    .replace(/\/v1\/verify\/?$/, '')
    .replace(/\/$/, '');
  return {
    async probe(): Promise<boolean> {
      if (!url) return true;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), PAYMENT_PROBE_TIMEOUT_MS);
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        return res.ok;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export interface ReadinessCheck {
  status: ProductionHealthStatus;
  database: { up: boolean; elapsedMs: number };
  redis: { up: boolean; elapsedMs: number };
  r2: { up: boolean; elapsedMs: number };
  elapsedMs: number;
  checkedAt: string;
}

export interface GateEvidence {
  schemaSync: boolean;
  typeSafety: boolean;
  liffRamCheck: boolean;
  zeroEgressCheck: boolean;
  slipVerifyLatencyMs: number;
  securityPenTestPassed: boolean;
}

async function timed<T>(fn: () => Promise<T>): Promise<{ up: boolean; elapsedMs: number }> {
  const started = Date.now();
  try {
    await fn();
    return { up: true, elapsedMs: Date.now() - started };
  } catch {
    return { up: false, elapsedMs: Date.now() - started };
  }
}

@Injectable()
export class GoLiveAuditService {
  constructor(
    private readonly db: ReadinessDbPort,
    private readonly edge: ReadinessEdgePort,
    @Optional() private readonly payment: ReadinessPaymentPort = defaultPaymentProbe(),
    @Optional() private readonly storage?: ReadinessStoragePort,
  ) {}

  /** Kubernetes readiness probe shape (redacted, fast). */
  async readiness(): Promise<ReadinessCheck> {
    const started = Date.now();
    const [database, redis, paymentUp, r2] = await Promise.all([
      timed(() => this.db.queryRaw('SELECT 1')),
      timed(() => this.edge.get('golive:readiness:probe')),
      this.payment.probe().catch(() => false),
      this.storage
        ? timed(async () => {
            if (!(await this.storage!.probe())) throw new Error('R2_UNAVAILABLE');
          })
        : Promise.resolve({ up: true, elapsedMs: 0 }),
    ]);
    // The circuit is sticky in the edge cache: an upstream outage trips it,
    // and only a healthy payment probe clears it. The UI gate maps
    // MAINTENANCE -> CIRCUIT_OPEN, so the next poll can no longer flip an
    // open circuit straight back to LIVE_IDLE.
    let previousCircuit = false;
    try {
      previousCircuit = (await this.edge.get(CIRCUIT_KEY)) === '1';
    } catch {
      previousCircuit = false;
    }
    const circuitOpen = !paymentUp || previousCircuit;
    try {
      if (circuitOpen) await this.edge.setex?.(CIRCUIT_KEY, CIRCUIT_TTL_SEC, '1');
      else await this.edge.del?.(CIRCUIT_KEY);
    } catch {
      // Edge write faults never mask the probe verdict.
    }
    // DB outage is unrecoverable (CRITICAL_FAILURE); a payment/upstream
    // outage means maintenance (circuit open); a Redis-only outage still
    // serves cached reads and an R2 outage still serves the edge cache
    // (DEGRADED). Never report HEALTHY on a failed ping.
    const status: ProductionHealthStatus = !database.up
      ? 'CRITICAL_FAILURE'
      : circuitOpen
        ? 'MAINTENANCE'
        : redis.up && r2.up
          ? 'HEALTHY'
          : 'DEGRADED';
    return {
      status,
      database,
      redis,
      r2,
      elapsedMs: Date.now() - started,
      checkedAt: new Date().toISOString(),
    };
  }

  /** Fail-closed 9-gate report (§11 — 100-or-nothing). */
  buildGoLiveReport(deploymentId: string, gates: GateEvidence): GoLiveAuditReport {
    const pass = gatekeepersPass(gates);
    const parsed = GoLiveAuditReportSchema.safeParse({
      deploymentId,
      timestamp: new Date().toISOString(),
      environment: 'production',
      gatekeeperStatus: gates,
      overallScore: overallScoreFor(pass),
    });
    if (!parsed.success) {
      throw new Error(`Go-live audit REJECTED: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
    }
    return parsed.data;
  }
}
