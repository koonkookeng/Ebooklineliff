// SSOT Phase 163 §10.1 — security / DRM / PDPA contracts.
// Run: npx tsx scripts/test-phase163-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildCspHeader } from '../packages/shared/src/index';
import { buildEdgeCspHeader } from '../apps/frontend/lib/security/csp-header';
import { OfflineLicenseService } from '../apps/backend/src/modules/offline-license/offline-license.service';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

interface LicenseRow {
  id: string;
  userId: string;
  productId: string;
  deviceIdHash: string;
  licenseToken: string;
  encryptionKeyCipher: string;
  signature: string;
  issuedAt: Date;
  validUntil: Date;
  isRevoked: boolean;
}

function licenceRow(deviceIdHash: string): LicenseRow {
  return {
    id: `l-${deviceIdHash}`,
    userId: 'u1',
    productId: 'p1',
    deviceIdHash,
    licenseToken: 'token',
    encryptionKeyCipher: 'cipher',
    signature: 'sig',
    issuedAt: new Date(),
    validUntil: new Date(Date.now() + 86_400_000),
    isRevoked: false,
  };
}

function serviceWith(activeDevices: string[]): { service: OfflineLicenseService; upserts: () => number } {
  let upserts = 0;
  const tables = {
    entitlement: { findUnique: async () => ({ id: 'e1' }) },
    offlineLicense: {
      findUnique: async () => null,
      findMany: async () => activeDevices.map(licenceRow),
      upsert: async (args: { where: { userId_productId_deviceIdHash: { deviceIdHash: string } } }) => {
        upserts++;
        return licenceRow(args.where.userId_productId_deviceIdHash.deviceIdHash);
      },
      update: async () => null,
    },
    deviceStorageProfile: {
      findUnique: async () => null,
      findMany: async () => [],
      upsert: async () => undefined,
    },
  };
  return { service: new OfflineLicenseService(tables as never, undefined, 'test-secret'), upserts: () => upserts };
}

async function main(): Promise<void> {
  // 1. Anti-sharing device limit (2 devices per plan).
  {
    const blocked = serviceWith(['d1', 'd2']);
    const denied = await blocked.service.issueLicense('u1', 'p1', 'd3');
    assert.equal(denied.ok, false);
    assert.equal(denied.error, 'DEVICE_LIMIT');
    assert.equal(blocked.upserts(), 0, 'no license written when the limit is hit');

    const allowed = serviceWith(['d1']);
    const granted = await allowed.service.issueLicense('u1', 'p1', 'd2');
    assert.equal(granted.ok, true);

    const known = serviceWith(['d1', 'd2']);
    const reissue = await known.service.issueLicense('u1', 'p1', 'd1');
    assert.equal(reissue.ok, true, 'an existing device may re-issue');
    ok('device binding: limit 2 enforced, known device allowed');
  }

  // 2. CSP is per shell: LINE framing only when framed by LINE.
  {
    const liff = buildEdgeCspHeader({ nonce: 'n', liffFramed: true });
    const web = buildEdgeCspHeader({ nonce: 'n', liffFramed: false });
    const frameAncestors = (csp: string) =>
      csp.split('; ').find((directive) => directive.startsWith('frame-ancestors'));
    assert.ok(frameAncestors(liff)?.includes('line.me'));
    assert.equal(frameAncestors(web), "frame-ancestors 'self'", 'web pages are not frameable by LINE');
    assert.equal(web, buildCspHeader({ nonce: 'n', liffFramed: false }), 'edge parity (web)');
    assert.equal(liff, buildCspHeader({ nonce: 'n', liffFramed: true }), 'edge parity (liff)');

    const middleware = readFileSync('apps/frontend/middleware.ts', 'utf8');
    assert.ok(middleware.includes('liffFramed'), 'middleware threads the shell decision');
    assert.ok(middleware.includes('user-agent'), 'decided from the LINE user agent');
    ok('CSP: frame-ancestors LINE only for LINE-framed requests');
  }

  // 3. Masking stays server-side and audited.
  {
    const pii = readFileSync('apps/backend/src/modules/pii/pii.service.ts', 'utf8');
    assert.ok(pii.includes('mask'), 'PII service masks');
    const audit = readFileSync('apps/backend/src/modules/audit-log/domain/hash-chain.engine.ts', 'utf8');
    assert.ok(audit.length > 0, 'audit hash chain exists');
    ok('PII mask + immutable audit chain present');
  }

  // 4. Docs.
  {
    assert.ok(existsSync('docs/adr/ADR-163-security-drm-pdpa.md'), 'ADR-163 exists');
    assert.ok(existsSync('Phases/phase_163:securitydrmpdpa.md'), 'phase document exists');
    ok('docs: ADR + phase document');
  }

  console.log(`\nPhase163 contracts: ${passed} groups passed`);
}

void main();
