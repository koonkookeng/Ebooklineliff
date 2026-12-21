// SSOT Phase 132 §10-11 — contract tests (Zod env/health/error, origin
// failover, header hygiene, request id, proxy relay, timeout budget,
// bodyless responses, worker wiring).
// Run: npx tsx scripts/test-phase132-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EDGE_PROXY_ATTEMPT_TIMEOUT_MS,
  EDGE_PROXY_TOTAL_BUDGET_MS,
  EDGE_REGION_HEADER,
  EDGE_REQUEST_ID_HEADER,
  EdgeErrorPayloadSchema,
  EdgeHealthPayloadSchema,
  EdgeWorkerEnvSchema,
  buildUpstreamUrl,
  edgeHealthPayload,
  edgeRequestId,
  failoverOrigins,
  isEdgeOwnedHeader,
  isHealthPath,
  isHopByHopHeader,
  parseOriginList,
  sanitizeForwardHeaders,
  shouldFailoverStatus,
} from '../packages/shared/src/schemas/edge-worker.schema';
import {
  handleEdgeRequest,
  resolveEdgeConfig,
  type EdgeFetch,
} from '../apps/backend/src/edge/cloudflare-workers/api-edge-proxy';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

interface Call {
  url: string;
  init: RequestInit;
}

function recorder(responder: (call: Call) => Response | Promise<Response>): { calls: Call[]; fetchImpl: EdgeFetch } {
  const calls: Call[] = [];
  const fetchImpl: EdgeFetch = async (url, init) => {
    const call = { url, init: init ?? {} };
    calls.push(call);
    return responder(call);
  };
  return { calls, fetchImpl };
}

function hanging(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });
}

// ---------- 1. Env contract + tolerant resolution ----------
function sectionEnv(): void {
  const defaults = EdgeWorkerEnvSchema.parse({});
  assert.equal(defaults.APP_NAME, 'ebook-liff-backend');
  assert.equal(defaults.EDGE_REGION, 'ASIA_SOUTHEAST_SINGAPORE');
  assert.equal(defaults.EDGE_REPLICA_ORIGINS, '');
  assert.equal(defaults.API_ORIGIN, undefined);
  assert.equal(EdgeWorkerEnvSchema.safeParse({ API_ORIGIN: 'not-a-url' }).success, false);
  assert.equal(EdgeWorkerEnvSchema.safeParse({ EDGE_REGION: 'MARS' }).success, false);
  // A malformed binding must degrade, never 500 the health endpoint.
  const tolerant = resolveEdgeConfig({ API_ORIGIN: 'not-a-url', EDGE_REGION: 'MARS' });
  assert.equal(tolerant.API_ORIGIN, undefined);
  assert.equal(tolerant.EDGE_REGION, 'ASIA_SOUTHEAST_SINGAPORE');
  const configured = resolveEdgeConfig({ API_ORIGIN: 'https://api.example.com', APP_NAME: 'edge-a' });
  assert.equal(configured.API_ORIGIN, 'https://api.example.com');
  assert.equal(configured.APP_NAME, 'edge-a');
  assert.equal(EDGE_PROXY_ATTEMPT_TIMEOUT_MS <= EDGE_PROXY_TOTAL_BUDGET_MS, true);
  ok('Env: Zod defaults + invalid origin/region rejected + tolerant resolve + budgets');
}

// ---------- 2. Health/error payload schemas ----------
function sectionPayloads(): void {
  const health = EdgeHealthPayloadSchema.parse({
    ok: true,
    service: 'ebook-liff-backend',
    region: 'ASIA_SOUTHEAST_SINGAPORE',
    originConfigured: true,
    replicaCount: 1,
    timestamp: '2026-12-21T00:00:00.000Z',
  });
  assert.equal(health.ok, true);
  assert.equal(EdgeHealthPayloadSchema.safeParse({ ...health, replicaCount: -1 }).success, false);
  assert.equal(EdgeHealthPayloadSchema.safeParse({ ...health, timestamp: 'yesterday' }).success, false);
  assert.equal(EdgeHealthPayloadSchema.safeParse({ ...health, region: 'MARS' }).success, false);
  const err = EdgeErrorPayloadSchema.parse({
    error: 'EDGE_UPSTREAM_TIMEOUT',
    message: 'timeout',
    requestId: 'edge-1',
    region: 'ASIA_EAST_TOKYO',
  });
  assert.equal(err.error, 'EDGE_UPSTREAM_TIMEOUT');
  assert.equal(EdgeErrorPayloadSchema.safeParse({ ...err, error: 'NOPE' }).success, false);
  assert.equal(EdgeErrorPayloadSchema.safeParse({ ...err, requestId: '' }).success, false);
  const built = edgeHealthPayload(
    { APP_NAME: 'svc', EDGE_REGION: 'US_WEST_OREGON', EDGE_REPLICA_ORIGINS: '' },
    3,
    Date.parse('2026-12-21T00:00:00.000Z'),
  );
  assert.equal(built.region, 'US_WEST_OREGON');
  assert.equal(built.originConfigured, true);
  assert.equal(built.replicaCount, 2);
  assert.equal(built.timestamp, '2026-12-21T00:00:00.000Z');
  ok('Payloads: health/error Zod shapes + derived replica count + timestamp');
}

// ---------- 3. Origin parsing + failover order ----------
function sectionOrigins(): void {
  assert.deepEqual(
    parseOriginList(' https://a.example.com , https://b.example.com/,https://a.example.com,ftp://c.example.com,not-a-url '),
    ['https://a.example.com', 'https://b.example.com'],
  );
  assert.deepEqual(parseOriginList(undefined), []);
  assert.deepEqual(parseOriginList(''), []);
  assert.deepEqual(
    failoverOrigins('https://a.example.com', ['https://a.example.com/', 'https://b.example.com']),
    ['https://a.example.com', 'https://b.example.com'],
  );
  assert.deepEqual(failoverOrigins(null), []);
  assert.deepEqual(failoverOrigins('nope', ['https://b.example.com']), ['https://b.example.com']);
  ok('Origins: trim/dedupe/invalid-drop + primary-first failover order');
}

// ---------- 4. Upstream URL join ----------
function sectionUrl(): void {
  assert.equal(buildUpstreamUrl('https://api.example.com/', '/api/v1/x', '?a=1'), 'https://api.example.com/api/v1/x?a=1');
  assert.equal(buildUpstreamUrl('https://api.example.com', 'api/v1/x', 'a=1'), 'https://api.example.com/api/v1/x?a=1');
  assert.equal(buildUpstreamUrl('https://api.example.com', '/x'), 'https://api.example.com/x');
  ok('URL: origin join preserves path + query without double slashes');
}

// ---------- 5. Header hygiene ----------
function sectionHeaders(): void {
  assert.equal(isHopByHopHeader('Connection'), true);
  assert.equal(isHopByHopHeader('transfer-encoding'), true);
  assert.equal(isHopByHopHeader('x-custom'), false);
  assert.equal(isEdgeOwnedHeader('X-Forwarded-For'), true);
  assert.equal(isEdgeOwnedHeader('authorization'), false);
  const headers = sanitizeForwardHeaders(
    {
      authorization: 'Bearer t',
      cookie: 'session=1',
      'content-type': 'application/json',
      connection: 'keep-alive',
      'x-forwarded-for': '6.6.6.6',
      'x-request-id': 'attacker-controlled',
      'x-edge-region': 'US_WEST_OREGON',
      'x-real-ip': '6.6.6.6',
      missing: undefined,
    },
    {
      requestId: 'edge-fixed',
      clientIp: '203.0.113.5',
      region: 'ASIA_SOUTHEAST_SINGAPORE',
      forwardedHost: 'edge.example.com',
    },
  );
  assert.equal(headers.get('authorization'), 'Bearer t');
  assert.equal(headers.get('cookie'), 'session=1');
  assert.equal(headers.get('content-type'), 'application/json');
  assert.equal(headers.get('connection'), null);
  assert.equal(headers.get('x-forwarded-for'), '203.0.113.5');
  assert.equal(headers.get('x-real-ip'), '203.0.113.5');
  assert.equal(headers.get('x-request-id'), 'edge-fixed');
  assert.equal(headers.get(EDGE_REGION_HEADER), 'ASIA_SOUTHEAST_SINGAPORE');
  assert.equal(headers.get('x-forwarded-proto'), 'https');
  assert.equal(headers.get('x-forwarded-host'), 'edge.example.com');
  assert.equal(headers.get('missing'), null);
  ok('Headers: hop-by-hop + spoofed forwarding stripped, trusted context stamped');
}

// ---------- 6. Request id ----------
function sectionRequestId(): void {
  assert.equal(edgeRequestId('abcdefgh'), 'abcdefgh');
  assert.equal(edgeRequestId(' trace-123:abc.1 '), 'trace-123:abc.1');
  assert.equal(edgeRequestId('bad id!', () => 'fixed-uuid'), 'edge-fixed-uuid');
  assert.equal(edgeRequestId(null, () => 'u'), 'edge-u');
  assert.equal(edgeRequestId('', () => 'u'), 'edge-u');
  const long = edgeRequestId('x'.repeat(200), () => 'u');
  assert.equal(long.startsWith('edge-'), true);
  assert.equal(long.length <= 128, true);
  assert.equal(isHealthPath('/health'), true);
  assert.equal(isHealthPath('/ready'), true);
  assert.equal(isHealthPath('/healthz'), false);
  assert.equal(shouldFailoverStatus(500), true);
  assert.equal(shouldFailoverStatus(503), true);
  assert.equal(shouldFailoverStatus(408), true);
  assert.equal(shouldFailoverStatus(429), false);
  assert.equal(shouldFailoverStatus(404), false);
  ok('Request id: inbound preserved when valid, minted otherwise; health + retry classifiers');
}

// ---------- 7. Health/readiness responses ----------
async function sectionHealth(): Promise<void> {
  const fixedNow = Date.parse('2026-12-21T00:00:00.000Z');
  const live = await handleEdgeRequest(
    new Request('https://edge.example.com/health'),
    { EDGE_REGION: 'ASIA_EAST_TOKYO' },
    { now: () => fixedNow },
  );
  assert.equal(live.status, 200);
  assert.equal(live.headers.get('cache-control'), 'no-store');
  const livePayload = EdgeHealthPayloadSchema.parse(await live.json());
  assert.equal(livePayload.region, 'ASIA_EAST_TOKYO');
  assert.equal(livePayload.originConfigured, false);
  assert.equal(livePayload.ok, true);

  const notReady = await handleEdgeRequest(new Request('https://edge.example.com/ready'), {}, {});
  assert.equal(notReady.status, 503);
  assert.equal(EdgeHealthPayloadSchema.parse(await notReady.json()).ok, false);

  const ready = await handleEdgeRequest(
    new Request('https://edge.example.com/ready'),
    { API_ORIGIN: 'https://api.example.com' },
    {},
  );
  assert.equal(ready.status, 200);
  assert.equal(EdgeHealthPayloadSchema.parse(await ready.json()).originConfigured, true);
  ok('Health: /health 200 no-store, /ready 503 without origin + 200 with origin');
}

// ---------- 8. Proxy success relay ----------
async function sectionProxySuccess(): Promise<void> {
  const { calls, fetchImpl } = recorder(
    () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 201,
        headers: { 'content-type': 'application/json', 'x-upstream': 'a', connection: 'keep-alive' },
      }),
  );
  const request = new Request('https://edge.example.com/api/v1/orders?x=1', {
    method: 'POST',
    headers: {
      authorization: 'Bearer t',
      cookie: 'a=b',
      'x-forwarded-for': '6.6.6.6',
      'cf-connecting-ip': '203.0.113.5',
      connection: 'keep-alive',
    },
    body: JSON.stringify({ n: 1 }),
  });
  const res = await handleEdgeRequest(request, { API_ORIGIN: 'https://api.example.com' }, { fetch: fetchImpl });
  assert.equal(res.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.example.com/api/v1/orders?x=1');
  assert.equal(calls[0].init.method, 'POST');
  const forwarded = calls[0].init.headers as Headers;
  assert.equal(forwarded.get('authorization'), 'Bearer t');
  assert.equal(forwarded.get('cookie'), 'a=b');
  assert.equal(forwarded.get('x-forwarded-for'), '203.0.113.5');
  assert.equal(forwarded.get('x-real-ip'), '203.0.113.5');
  assert.equal(forwarded.get('connection'), null);
  assert.ok((forwarded.get('x-request-id') ?? '').length > 0);
  assert.equal(res.headers.get(EDGE_REQUEST_ID_HEADER), forwarded.get('x-request-id'));
  assert.equal(res.headers.get('x-upstream'), 'a');
  assert.equal(res.headers.get('connection'), null);
  assert.equal(await res.text(), '{"ok":true}');
  assert.equal(new TextDecoder().decode(calls[0].init.body as ArrayBuffer), '{"n":1}');
  ok('Proxy: method/body/status/headers relayed, upstream URL joined, request id echoed');
}

// ---------- 9. Failover walk ----------
async function sectionFailover(): Promise<void> {
  const { calls, fetchImpl } = recorder((call) =>
    call.url.startsWith('https://primary')
      ? new Response('boom', { status: 503 })
      : new Response('ok', { status: 200 }),
  );
  const res = await handleEdgeRequest(
    new Request('https://edge.example.com/x'),
    { API_ORIGIN: 'https://primary.example.com', EDGE_REPLICA_ORIGINS: 'https://replica.example.com' },
    { fetch: fetchImpl },
  );
  assert.equal(res.status, 200);
  assert.deepEqual(
    calls.map((c) => c.url),
    ['https://primary.example.com/x', 'https://replica.example.com/x'],
  );

  const passthrough = recorder(() => new Response('bad', { status: 400 }));
  const bad = await handleEdgeRequest(
    new Request('https://edge.example.com/x'),
    { API_ORIGIN: 'https://primary.example.com', EDGE_REPLICA_ORIGINS: 'https://replica.example.com' },
    { fetch: passthrough.fetchImpl },
  );
  assert.equal(bad.status, 400);
  assert.equal(passthrough.calls.length, 1, '4xx must not fail over');

  const down = recorder(() => new Response('down', { status: 502 }));
  const failed = await handleEdgeRequest(
    new Request('https://edge.example.com/x'),
    { API_ORIGIN: 'https://primary.example.com', EDGE_REPLICA_ORIGINS: 'https://replica.example.com' },
    { fetch: down.fetchImpl },
  );
  assert.equal(failed.status, 502);
  assert.equal(EdgeErrorPayloadSchema.parse(await failed.json()).error, 'EDGE_UPSTREAM_UNAVAILABLE');
  assert.equal(down.calls.length, 2);
  ok('Failover: 5xx reroutes to replica, 4xx passthrough, all-down -> 502 envelope');
}

// ---------- 10. Timeout + total budget ----------
async function sectionTimeout(): Promise<void> {
  let attempts = 0;
  const fetchImpl: EdgeFetch = (url, init) => {
    attempts++;
    if (url.startsWith('https://primary')) return hanging(init);
    return Promise.resolve(new Response('ok', { status: 200 }));
  };
  const res = await handleEdgeRequest(
    new Request('https://edge.example.com/x'),
    { API_ORIGIN: 'https://primary.example.com', EDGE_REPLICA_ORIGINS: 'https://replica.example.com' },
    { fetch: fetchImpl, attemptTimeoutMs: 10 },
  );
  assert.equal(res.status, 200);
  assert.equal(attempts, 2);

  const allHang: EdgeFetch = (_url, init) => hanging(init);
  const timedOut = await handleEdgeRequest(
    new Request('https://edge.example.com/x'),
    { API_ORIGIN: 'https://primary.example.com', EDGE_REPLICA_ORIGINS: 'https://replica.example.com' },
    { fetch: allHang, attemptTimeoutMs: 10 },
  );
  assert.equal(timedOut.status, 502);
  assert.equal(EdgeErrorPayloadSchema.parse(await timedOut.json()).error, 'EDGE_UPSTREAM_TIMEOUT');
  ok('Timeout: abort trips reroute within budget, all-timeout -> EDGE_UPSTREAM_TIMEOUT');
}

// ---------- 11. Bodyless + unconfigured origin ----------
async function sectionEdges(): Promise<void> {
  const { fetchImpl } = recorder(() => new Response('ignored', { status: 200 }));
  const head = await handleEdgeRequest(
    new Request('https://edge.example.com/x', { method: 'HEAD' }),
    { API_ORIGIN: 'https://api.example.com' },
    { fetch: fetchImpl },
  );
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');

  const noContent = recorder(() => new Response(null, { status: 204 }));
  const res204 = await handleEdgeRequest(
    new Request('https://edge.example.com/x'),
    { API_ORIGIN: 'https://api.example.com' },
    { fetch: noContent.fetchImpl },
  );
  assert.equal(res204.status, 204);
  assert.equal(res204.body, null);

  const unconfigured = await handleEdgeRequest(new Request('https://edge.example.com/x'), {}, {});
  assert.equal(unconfigured.status, 503);
  assert.equal(EdgeErrorPayloadSchema.parse(await unconfigured.json()).error, 'EDGE_ORIGIN_UNCONFIGURED');
  ok('Edges: HEAD/204 bodyless relay + unconfigured origin 503 envelope');
}

// ---------- 12. Wiring + parity ----------
function sectionParity(): void {
  const worker = readFileSync('apps/backend/src/worker.ts', 'utf8');
  assert.ok(worker.includes('handleEdgeRequest'));
  assert.ok(worker.includes("from './edge/cloudflare-workers/api-edge-proxy'"));
  const wrangler = readFileSync('apps/backend/wrangler.toml', 'utf8');
  assert.ok(wrangler.includes('main = "src/worker.ts"'));
  assert.ok(wrangler.includes('API_ORIGIN'));
  assert.ok(wrangler.includes('EDGE_REPLICA_ORIGINS'));
  const barrel = readFileSync('packages/shared/src/index.ts', 'utf8');
  assert.ok(barrel.includes("from './schemas/edge-worker.schema'"));
  const adr = readFileSync('docs/adr/ADR-132-edge-api-proxy.md', 'utf8');
  assert.ok(adr.includes('Phase 132'));
  const readme = readFileSync('README.md', 'utf8');
  assert.ok(!readme.includes('Worker เป็น stub'));
  assert.ok(readme.includes('API_ORIGIN'));
  ok('Parity: worker entry + wrangler vars + barrel + ADR + README gap resolved');
}

async function main(): Promise<void> {
  sectionEnv();
  sectionPayloads();
  sectionOrigins();
  sectionUrl();
  sectionHeaders();
  sectionRequestId();
  await sectionHealth();
  await sectionProxySuccess();
  await sectionFailover();
  await sectionTimeout();
  await sectionEdges();
  sectionParity();
}

void main().then(
  () => console.log(`\nPhase132 contracts: ${passed} checks passed`),
  (e: unknown) => {
    console.error(e);
    process.exit(1);
  },
);
