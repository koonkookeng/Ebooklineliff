// SSOT Phase 151 §10-11 — mock-server integration for external providers
// (EasySlip protocol-compatible server + real EasySlipProvider adapter).
// Proves our adapter over real HTTP without sandbox credentials; LINE Login
// and R2 bucket CORS stay deferred (hardcoded LINE hosts / real bucket).
// Run: npx tsx scripts/test-phase151-contracts.ts (loop 3x before mark complete per skill.md)
import './support/backend-reflect';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { EasySlipProvider, SlipUnverifiableError } from '../apps/backend/src/modules/payment/providers/easyslip.provider';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

interface MockReply {
  status: number;
  body: string;
  delayMs?: number;
}
interface Recorded {
  path: string;
  auth?: string;
  body: string;
}
interface MockServer {
  base: string;
  requests: Recorded[];
  close: () => Promise<void>;
}

async function startMock(routes: Record<string, (body: string) => MockReply>): Promise<MockServer> {
  const requests: Recorded[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString('utf8')));
    req.on('end', () => {
      requests.push({ path: req.url ?? '', auth: req.headers.authorization, body });
      const reply = routes[req.url ?? '']?.(body) ?? { status: 404, body: '{"message":"not found"}' };
      setTimeout(() => {
        try {
          res.writeHead(reply.status, { 'content-type': 'application/json' });
          res.end(reply.body);
        } catch {
          // client aborted (timeout scenario)
        }
      }, reply.delayMs ?? 0);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** Set env for one scenario, then restore exactly. */
async function withEnv<T>(values: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const saved = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(values)) {
    saved.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

const FLAT_OK = {
  status: 200,
  data: {
    transRef: 'TX-FLAT-1',
    sendingBank: 'KBANK',
    receivingBank: 'SCB',
    receivingAccount: '1234567890',
    amount: { value: 100.5 },
    date: '2026-12-22T00:00:00.000Z',
  },
};

const LEGACY_OK = {
  status: 200,
  message: 'ok',
  data: {
    transRef: 'TX-LEGACY-1',
    date: '2026-12-22T00:00:00.000Z',
    countryCode: 'TH',
    amount: { amount: 250, local: { amount: 250, currency: 'THB' } },
    sender: { type: 'bank', account: { name: { th: 'ผู้ส่ง', en: 'Sender' }, bank: { id: '004', name: 'KBANK', account: '1112223334' } } },
    receiver: { type: 'bank', account: { name: { th: 'ผู้รับ', en: 'Receiver' }, bank: { id: '014', name: 'SCB', account: '9998887776' } } },
  },
};

const TRUNCATED_OK = {
  status: 200,
  data: { transRef: 'TX-TRUNC-1', amount: { value: 42.25 }, receiver: { account: { bank: { account: '555-666-7778' } } } },
};

// ---------- 1. Input guards (no network) ----------
async function sectionGuards(): Promise<void> {
  const provider = new EasySlipProvider();
  await assert.rejects(() => provider.verifySlipBase64('short'), SlipUnverifiableError);
  await assert.rejects(() => provider.verifySlipUrl('ftp://not-http'), SlipUnverifiableError);
  ok('Guards: short base64 and non-http URL rejected before any request');
}

// ---------- 2. Flat success + request shape ----------
async function sectionFlat(): Promise<void> {
  const mock = await startMock({ '/v1/verify': () => ({ status: 200, body: JSON.stringify(FLAT_OK) }) });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'test-key', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      const result = await provider.verifySlipBase64('A'.repeat(200));
      assert.equal(result.data?.transRef, 'TX-FLAT-1');
      assert.equal(result.data?.amount.value, 100.5);
      assert.equal(mock.requests.length, 1);
      assert.equal(mock.requests[0].auth, 'Bearer test-key');
      assert.deepEqual(JSON.parse(mock.requests[0].body), { image: 'A'.repeat(200) });
    });
  } finally {
    await mock.close();
  }
  ok('Flat success: adapter returns typed data, sends Bearer key + { image }');
}

// ---------- 3. URL variant ----------
async function sectionUrlVariant(): Promise<void> {
  const mock = await startMock({ '/v1/verify': () => ({ status: 200, body: JSON.stringify(FLAT_OK) }) });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'k', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      await provider.verifySlipUrl('https://cdn.example.com/slip.png');
      assert.deepEqual(JSON.parse(mock.requests[0].body), { image_url: 'https://cdn.example.com/slip.png' });
    });
  } finally {
    await mock.close();
  }
  ok('URL variant: sends { image_url } for R2-hosted slips');
}

// ---------- 4. Legacy nested vendor shape mapped to spec ----------
async function sectionLegacy(): Promise<void> {
  const mock = await startMock({ '/v1/verify': () => ({ status: 200, body: JSON.stringify(LEGACY_OK) }) });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'k', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      const result = await provider.verifySlipBase64('B'.repeat(200));
      assert.equal(result.data?.transRef, 'TX-LEGACY-1');
      assert.equal(result.data?.sendingBank, 'KBANK');
      assert.equal(result.data?.receivingBank, 'SCB');
      assert.equal(result.data?.receivingAccount, '9998887776');
      assert.equal(result.data?.amount.value, 250);
    });
  } finally {
    await mock.close();
  }
  ok('Legacy shape: nested vendor payload normalized to the spec contract');
}

// ---------- 5. Truncated payload tolerance ----------
async function sectionTruncated(): Promise<void> {
  const mock = await startMock({ '/v1/verify': () => ({ status: 200, body: JSON.stringify(TRUNCATED_OK) }) });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'k', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      const result = await provider.verifySlipBase64('C'.repeat(200));
      assert.equal(result.data?.transRef, 'TX-TRUNC-1');
      assert.equal(result.data?.sendingBank, 'UNKNOWN');
      assert.equal(result.data?.receivingAccount, '5556667778');
      assert.equal(result.data?.amount.value, 42.25);
    });
  } finally {
    await mock.close();
  }
  ok('Truncated payload: tolerated with UNKNOWN/defaults instead of failing traffic');
}

// ---------- 6. Provider error message is surfaced ----------
async function sectionProviderError(): Promise<void> {
  const mock = await startMock({
    '/v1/verify': () => ({ status: 200, body: JSON.stringify({ status: 400, message: 'Slip not found' }) }),
  });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'k', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      await assert.rejects(() => provider.verifySlipBase64('D'.repeat(200)), (err: unknown) => {
        assert.ok(err instanceof SlipUnverifiableError);
        assert.equal(err.message, 'Slip not found');
        return true;
      });
    });
  } finally {
    await mock.close();
  }
  ok('Provider error: vendor message preserved in SlipUnverifiableError');
}

// ---------- 7. HTTP 500 / invalid JSON ----------
async function sectionBadTransport(): Promise<void> {
  const mock = await startMock({
    '/v1/verify': () => ({ status: 500, body: 'upstream exploded' }),
  });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'k', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      await assert.rejects(() => provider.verifySlipBase64('E'.repeat(200)), SlipUnverifiableError);
    });
  } finally {
    await mock.close();
  }
  ok('Bad transport: 500/non-JSON surfaces as SlipUnverifiableError');
}

// ---------- 8. Timeout is enforced (800ms) ----------
async function sectionTimeout(): Promise<void> {
  const mock = await startMock({
    '/v1/verify': () => ({ status: 200, body: JSON.stringify(FLAT_OK), delayMs: 2000 }),
  });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'k', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      const started = Date.now();
      await assert.rejects(() => provider.verifySlipBase64('F'.repeat(200)), (err: unknown) => {
        assert.ok(err instanceof SlipUnverifiableError);
        assert.match(err.message, /timeout/i);
        return true;
      });
      const elapsed = Date.now() - started;
      assert.ok(elapsed >= 700 && elapsed < 1800, `timeout must fire near 800ms (took ${elapsed}ms)`);
    });
  } finally {
    await mock.close();
  }
  ok('Timeout: 800ms abort enforced, no hang');
}

// ---------- 9. SlipOK fallback ----------
async function sectionFallback(): Promise<void> {
  const mock = await startMock({
    '/v1/verify': () => ({ status: 500, body: 'primary down' }),
    '/slipok': () => ({
      status: 200,
      body: JSON.stringify({ ...FLAT_OK, data: { ...FLAT_OK.data, transRef: 'TX-FALLBACK-1' } }),
    }),
  });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'primary-key', SLIPOK_API_URL: `${mock.base}/slipok`, SLIPOK_API_KEY: 'fallback-key' }, async () => {
      const provider = new EasySlipProvider();
      let fallbackCalled = false;
      const result = await provider.verifySlipBase64('G'.repeat(200), () => {
        fallbackCalled = true;
      });
      assert.equal(result.data?.transRef, 'TX-FALLBACK-1');
      assert.equal(fallbackCalled, true);
      assert.equal(mock.requests.length, 2);
      assert.equal(mock.requests[0].auth, 'Bearer primary-key');
      assert.equal(mock.requests[1].auth, 'Bearer fallback-key');
    });
  } finally {
    await mock.close();
  }
  ok('Fallback: primary failure routes to SlipOK with its own key + callback');
}

// ---------- 10. No fallback configured -> canonical error ----------
async function sectionNoFallback(): Promise<void> {
  const mock = await startMock({ '/v1/verify': () => ({ status: 500, body: 'down' }) });
  try {
    await withEnv({ EASYSLIP_API_URL: `${mock.base}/v1/verify`, EASYSLIP_API_KEY: 'k', SLIPOK_API_URL: undefined, SLIPOK_API_KEY: undefined }, async () => {
      const provider = new EasySlipProvider();
      await assert.rejects(() => provider.verifySlipBase64('H'.repeat(200)), (err: unknown) => {
        assert.ok(err instanceof SlipUnverifiableError);
        assert.equal(err.message, 'SLIP_VERIFY_PROVIDER_TIMEOUT_OR_ERROR');
        return true;
      });
    });
  } finally {
    await mock.close();
  }
  ok('No fallback: canonical SLIP_VERIFY_PROVIDER_TIMEOUT_OR_ERROR');
}

// ---------- 11. Deferred external integrations stay documented ----------
function sectionDeferred(): void {
  const lineVerifier = read('apps/backend/src/modules/auth/services/line-verifier.service.ts');
  assert.ok(lineVerifier.includes('https://api.line.me'), 'LINE hosts are still hardcoded (deferred)');
  const report = read('docs/r2-signed-url-drill-2026-12-22.md');
  assert.ok(report.includes('CORS'), 'R2 CORS deferral is documented');
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 151'));
  ok('Deferred: LINE sandbox + R2 bucket CORS documented (need real credentials)');
}

async function main(): Promise<void> {
  await sectionGuards();
  await sectionFlat();
  await sectionUrlVariant();
  await sectionLegacy();
  await sectionTruncated();
  await sectionProviderError();
  await sectionBadTransport();
  await sectionTimeout();
  await sectionFallback();
  await sectionNoFallback();
  sectionDeferred();
}

void main().then(
  () => console.log(`\nPhase151 contracts: ${passed} checks passed`),
  (e: unknown) => {
    console.error(e);
    process.exit(1);
  },
);
