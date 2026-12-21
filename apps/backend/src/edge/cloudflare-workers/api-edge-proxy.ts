// SSOT Phase 132 §3.1/§8.2 — Cloudflare Worker edge API proxy
// Canonical: apps/backend/src/edge/cloudflare-workers/api-edge-proxy.ts
// - Workers cannot host the full NestJS/Fastify runtime (node:net, fs, ...),
//   so the Worker is the edge router in front of the containerised API
//   (README §11.6 resolution): liveness/readiness answered locally, every
//   other request proxied to API_ORIGIN with replica failover.
// - Failover walk: 5xx/408, network error or per-attempt timeout moves to
//   the next origin; the total budget caps the whole walk. 4xx business
//   errors are relayed unchanged.
// - Header hygiene: RFC 7230 hop-by-hop stripping, inbound forwarding
//   headers are never trusted (client IP comes from CF-Connecting-IP),
//   x-request-id is preserved when well-formed or minted, and echoed back.
// - Zero new deps (global fetch, WebCrypto-free).
import {
  EDGE_PROXY_ATTEMPT_TIMEOUT_MS,
  EDGE_PROXY_TOTAL_BUDGET_MS,
  EDGE_REGION_HEADER,
  EDGE_REQUEST_ID_HEADER,
  EdgeErrorPayloadSchema,
  EdgeHealthPayloadSchema,
  EdgeWorkerEnvSchema,
  RegionZoneEnum,
  buildUpstreamUrl,
  edgeHealthPayload,
  edgeRequestId,
  failoverOrigins,
  isHealthPath,
  parseOriginList,
  sanitizeForwardHeaders,
  shouldFailoverStatus,
  type EdgeErrorCode,
  type EdgeWorkerEnv,
  type RegionZone,
} from '@repo/shared';

/** Raw worker bindings (wrangler `[vars]`; secrets stay in the dashboard). */
export interface EdgeProxyEnv {
  APP_NAME?: string;
  EDGE_REGION?: string;
  API_ORIGIN?: string;
  EDGE_REPLICA_ORIGINS?: string;
}

export type EdgeFetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface EdgeProxyDeps {
  /** Injectable fetch (Worker runtime / contract tests). */
  fetch?: EdgeFetch;
  now?: () => number;
  uuid?: () => string;
  /** Per-attempt ceiling override (tests); defaults to the contract budget. */
  attemptTimeoutMs?: number;
}

const JSON_NO_STORE = { 'content-type': 'application/json', 'cache-control': 'no-store' } as const;

function jsonResponse(payload: unknown, status: number, requestId: string): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...JSON_NO_STORE, [EDGE_REQUEST_ID_HEADER]: requestId },
  });
}

function errorResponse(code: EdgeErrorCode, region: RegionZone, requestId: string): Response {
  const status = code === 'EDGE_ORIGIN_UNCONFIGURED' ? 503 : 502;
  const message =
    code === 'EDGE_ORIGIN_UNCONFIGURED'
      ? 'No API origin configured for the edge proxy.'
      : code === 'EDGE_UPSTREAM_TIMEOUT'
        ? 'Upstream origin did not respond within the edge budget.'
        : 'All upstream origins are unavailable.';
  return jsonResponse(EdgeErrorPayloadSchema.parse({ error: code, message, requestId, region }), status, requestId);
}

/**
 * Tolerant env resolution: a malformed var degrades to a safe default instead
 * of turning every request (including /health) into a 500.
 */
export function resolveEdgeConfig(env: EdgeProxyEnv): EdgeWorkerEnv {
  const parsed = EdgeWorkerEnvSchema.safeParse({
    APP_NAME: env.APP_NAME,
    EDGE_REGION: env.EDGE_REGION,
    API_ORIGIN: env.API_ORIGIN || undefined,
    EDGE_REPLICA_ORIGINS: env.EDGE_REPLICA_ORIGINS,
  });
  if (parsed.success) return parsed.data;
  const region = RegionZoneEnum.safeParse(env.EDGE_REGION);
  return {
    APP_NAME: env.APP_NAME && env.APP_NAME.length > 0 ? env.APP_NAME : 'ebook-liff-backend',
    EDGE_REGION: region.success ? region.data : 'ASIA_SOUTHEAST_SINGAPORE',
    API_ORIGIN: undefined,
    EDGE_REPLICA_ORIGINS: typeof env.EDGE_REPLICA_ORIGINS === 'string' ? env.EDGE_REPLICA_ORIGINS : '',
  };
}

function relayResponse(upstream: Response, requestId: string, headOnly: boolean): Response {
  const headers = new Headers();
  upstream.headers.forEach((value, name) => {
    const lower = name.toLowerCase();
    if (lower === 'connection' || lower === 'keep-alive' || lower === 'transfer-encoding' || lower === 'upgrade') return;
    headers.set(name, value);
  });
  headers.set(EDGE_REQUEST_ID_HEADER, requestId);
  const bodyless = headOnly || upstream.status === 204 || upstream.status === 304;
  return new Response(bodyless ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}

/**
 * Single edge entry: local health/readiness, otherwise origin proxy with
 * failover. Never throws for transport failures (always an envelope).
 */
export async function handleEdgeRequest(
  request: Request,
  env: EdgeProxyEnv,
  deps: EdgeProxyDeps = {},
): Promise<Response> {
  const config = resolveEdgeConfig(env);
  const region = config.EDGE_REGION;
  const now = deps.now ?? (() => Date.now());
  const doFetch: EdgeFetch = deps.fetch ?? ((input, init) => fetch(input, init));
  const requestId = edgeRequestId(request.headers.get(EDGE_REQUEST_ID_HEADER), deps.uuid);
  const url = new URL(request.url);
  const origins = failoverOrigins(config.API_ORIGIN, parseOriginList(config.EDGE_REPLICA_ORIGINS));

  if (isHealthPath(url.pathname)) {
    const ready = origins.length > 0;
    const payload = EdgeHealthPayloadSchema.parse({
      ...edgeHealthPayload(config, origins.length, now()),
      ok: url.pathname === '/health' ? true : ready,
    });
    return jsonResponse(payload, url.pathname === '/health' || ready ? 200 : 503, requestId);
  }

  if (origins.length === 0) return errorResponse('EDGE_ORIGIN_UNCONFIGURED', region, requestId);

  const headOnly = request.method === 'HEAD';
  const hasBody = request.method !== 'GET' && !headOnly;
  const body = hasBody ? await request.arrayBuffer() : undefined;
  const clientIp =
    request.headers.get('cf-connecting-ip') ?? request.headers.get('x-real-ip') ?? '';
  const forwardHeaders = sanitizeForwardHeaders(request.headers, {
    requestId,
    clientIp,
    region,
    forwardedHost: url.host,
  });

  const attemptTimeoutMs = deps.attemptTimeoutMs ?? EDGE_PROXY_ATTEMPT_TIMEOUT_MS;
  const deadline = now() + EDGE_PROXY_TOTAL_BUDGET_MS;
  let lastCode: EdgeErrorCode = 'EDGE_UPSTREAM_UNAVAILABLE';

  for (let i = 0; i < origins.length; i++) {
    const remaining = deadline - now();
    if (remaining <= 0) break;
    const timeoutMs = Math.max(1, Math.min(attemptTimeoutMs, remaining));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const upstream = await doFetch(buildUpstreamUrl(origins[i], url.pathname, url.search), {
        method: request.method,
        headers: forwardHeaders,
        body,
        redirect: 'manual',
        signal: controller.signal,
      });
      if (shouldFailoverStatus(upstream.status)) {
        // Never leak an upstream 5xx page: the edge owns the error envelope.
        await upstream.body?.cancel().catch(() => undefined);
        lastCode = upstream.status === 408 ? 'EDGE_UPSTREAM_TIMEOUT' : 'EDGE_UPSTREAM_UNAVAILABLE';
        continue;
      }
      return relayResponse(upstream, requestId, headOnly);
    } catch {
      lastCode = controller.signal.aborted ? 'EDGE_UPSTREAM_TIMEOUT' : 'EDGE_UPSTREAM_UNAVAILABLE';
    } finally {
      clearTimeout(timer);
    }
  }
  return errorResponse(lastCode, region, requestId);
}

export default { handleEdgeRequest };
