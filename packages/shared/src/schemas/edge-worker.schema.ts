// SSOT Phase 132 §3.1 — edge API proxy contract (Cloudflare Worker -> NestJS origin)
// Canonical: packages/shared/src/schemas/edge-worker.schema.ts
// - The backend Worker is the edge entry in front of the containerised
//   NestJS/Fastify API (Workers cannot host the full Node runtime). This
//   contract owns: the worker env shape, health/readiness payloads, the
//   error envelope, origin failover parsing, header hygiene (RFC 7230
//   hop-by-hop stripping + edge-owned forwarding headers) and budget keys.
// - Pure helpers only; the Worker implementation lives in
//   apps/backend/src/edge/cloudflare-workers/api-edge-proxy.ts.
// - Zero new deps (zod only).
import { z } from 'zod';
import { RegionZoneEnum, type RegionZone } from './edge-infrastructure.schema';

/** Edge-minted correlation header (echoed on every response). */
export const EDGE_REQUEST_ID_HEADER = 'x-request-id';
/** Region the worker is serving from (mirrors wrangler EDGE_REGION). */
export const EDGE_REGION_HEADER = 'x-edge-region';
/** BDD-1: per-attempt upstream ceiling (500ms trip -> reroute, 125 precedent). */
export const EDGE_PROXY_ATTEMPT_TIMEOUT_MS = 800;
/** Total failover budget across every origin in the walk. */
export const EDGE_PROXY_TOTAL_BUDGET_MS = 2000;
/** Health payload freshness (Workers cache discipline). */
export const EDGE_HEALTH_CACHE_SEC = 5;
/** Upper bound for an accepted inbound request id. */
export const EDGE_REQUEST_ID_MAX = 128;

/** Minimal worker binding surface (vars only; secrets stay in the dashboard). */
export const EdgeWorkerEnvSchema = z.object({
  APP_NAME: z.string().min(1).default('ebook-liff-backend'),
  EDGE_REGION: RegionZoneEnum.default('ASIA_SOUTHEAST_SINGAPORE'),
  API_ORIGIN: z.string().url().optional(),
  EDGE_REPLICA_ORIGINS: z.string().default(''),
});
export type EdgeWorkerEnv = z.infer<typeof EdgeWorkerEnvSchema>;

export const EdgeHealthPayloadSchema = z.object({
  ok: z.boolean(),
  service: z.string().min(1),
  region: RegionZoneEnum,
  originConfigured: z.boolean(),
  replicaCount: z.number().int().nonnegative(),
  timestamp: z.string().datetime(),
});
export type EdgeHealthPayload = z.infer<typeof EdgeHealthPayloadSchema>;

export const EdgeErrorCodeEnum = z.enum([
  'EDGE_ORIGIN_UNCONFIGURED',
  'EDGE_UPSTREAM_UNAVAILABLE',
  'EDGE_UPSTREAM_TIMEOUT',
]);
export type EdgeErrorCode = z.infer<typeof EdgeErrorCodeEnum>;

export const EdgeErrorPayloadSchema = z.object({
  error: EdgeErrorCodeEnum,
  message: z.string().min(1),
  requestId: z.string().min(1).max(EDGE_REQUEST_ID_MAX),
  region: RegionZoneEnum,
});
export type EdgeErrorPayload = z.infer<typeof EdgeErrorPayloadSchema>;

/** RFC 7230 §6.1 connection-specific headers never forwarded either way. */
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

/** Headers the edge owns and always rewrites (never trusts inbound values). */
const EDGE_OWNED = new Set([
  'host',
  'content-length',
  'forwarded',
  'x-forwarded-for',
  'x-forwarded-proto',
  'x-forwarded-host',
  'x-real-ip',
  'x-edge-region',
  'x-request-id',
]);

export function isHopByHopHeader(name: string): boolean {
  return HOP_BY_HOP.has(name.trim().toLowerCase());
}

export function isEdgeOwnedHeader(name: string): boolean {
  return EDGE_OWNED.has(name.trim().toLowerCase());
}

/** /health (liveness) and /ready (readiness) are answered at the edge. */
export function isHealthPath(pathname: string): boolean {
  return pathname === '/health' || pathname === '/ready';
}

function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname) return null;
    return trimmed;
  } catch {
    return null;
  }
}

/** Comma-separated replica origins -> valid, trimmed, de-duplicated list. */
export function parseOriginList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const origin = normalizeOrigin(part);
    if (origin && !out.includes(origin)) out.push(origin);
  }
  return out;
}

/** Primary first, then replicas; invalid/duplicate entries dropped. */
export function failoverOrigins(primary: string | undefined | null, replicas: string[] = []): string[] {
  const out: string[] = [];
  for (const candidate of [primary, ...replicas]) {
    const origin = normalizeOrigin(candidate);
    if (origin && !out.includes(origin)) out.push(origin);
  }
  return out;
}

/** Join an origin with the inbound path/query without double slashes. */
export function buildUpstreamUrl(origin: string, pathname: string, search = ''): string {
  const base = origin.replace(/\/+$/, '');
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const query = search && !search.startsWith('?') ? `?${search}` : search;
  return `${base}${path}${query}`;
}

/**
 * Keep a well-formed inbound correlation id (traceability across edge and
 * origin), otherwise mint `edge-<uuid>`.
 */
export function edgeRequestId(inbound?: string | null, uuid: () => string = () => crypto.randomUUID()): string {
  const candidate = (inbound ?? '').trim();
  if (/^[A-Za-z0-9._:-]{8,128}$/.test(candidate)) return candidate;
  return `edge-${uuid()}`.slice(0, EDGE_REQUEST_ID_MAX);
}

export interface ForwardHeaderOptions {
  requestId: string;
  clientIp: string;
  region: RegionZone;
  forwardedHost?: string;
}

/**
 * Copy request headers minus hop-by-hop/edge-owned ones, then stamp the
 * trusted forwarding context. The client IP comes from the Cloudflare
 * connection header (never from an inbound x-forwarded-for).
 */
export function sanitizeForwardHeaders(
  input: Headers | Record<string, string | undefined>,
  opts: ForwardHeaderOptions,
): Headers {
  const out = new Headers();
  const copy = (name: string, value: string): void => {
    const lower = name.toLowerCase();
    if (isHopByHopHeader(lower) || isEdgeOwnedHeader(lower)) return;
    out.set(name, value);
  };
  if (input instanceof Headers) input.forEach((value, name) => copy(name, value));
  else for (const [name, value] of Object.entries(input)) if (value !== undefined) copy(name, value);
  if (opts.clientIp) {
    out.set('x-forwarded-for', opts.clientIp);
    out.set('x-real-ip', opts.clientIp);
  }
  if (opts.forwardedHost) out.set('x-forwarded-host', opts.forwardedHost);
  out.set('x-forwarded-proto', 'https');
  out.set(EDGE_REGION_HEADER, opts.region);
  out.set(EDGE_REQUEST_ID_HEADER, opts.requestId);
  return out;
}

/** 5xx and 408 are retryable on the next origin; 4xx business errors are not. */
export function shouldFailoverStatus(status: number): boolean {
  return status >= 500 || status === 408;
}

/** Health/readiness payload from the resolved env (pure, no I/O). */
export function edgeHealthPayload(
  env: EdgeWorkerEnv,
  originCount: number,
  nowMs: number,
): EdgeHealthPayload {
  return {
    ok: true,
    service: env.APP_NAME,
    region: env.EDGE_REGION,
    originConfigured: originCount > 0,
    replicaCount: Math.max(0, originCount - 1),
    timestamp: new Date(nowMs).toISOString(),
  };
}
