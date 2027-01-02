/**
 * SSOT Phase 172 — Production QA & Gate 100/100 sign-off contracts.
 * Run: node node_modules/tsx/dist/cli.mjs scripts/test-phase172-production-signoff-contracts.ts
 * Covers: Lighthouse budget config, Playwright gate specs 1–5 + config wiring,
 * evidence/run-metadata/artifact contracts, 5x20 scoring with per-criterion
 * blocking, zero-blocker enforcement, 100/100 approval, rollout plan, docs,
 * and static security/performance guardrails across the repository.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  GATE_DEFINITIONS,
  PERFORMANCE_BUDGETS,
  REQUIRED_ARTIFACTS,
  REQUIRED_RUN_METADATA_FIELDS,
  ROLLOUT_PLAN,
  artifactSha256,
  buildEvidenceFlags,
  buildSignOffReport,
  calculateProductionScore,
  computeEvidenceDigest,
  evaluateZeroBlockers,
  missingArtifacts,
  normalizeSignOffInput,
  scoreGate,
  validateRunMetadata,
  verifyArtifactBundle,
  type EvidenceBundle,
  type GateScores,
  type RunMetadata,
} from './pwa-signoff';

let passed = 0;
function ok(label: string): void {
  passed += 1;
  console.log(`  ✓ ${label}`);
}
function read(path: string): string {
  const full = existsSync(path) ? path : `apps/frontend/${path}`;
  assert.ok(existsSync(full), `missing ${path}`);
  return readFileSync(full, 'utf8');
}

const FULL_SCORES: GateScores = {
  1: [5, 5, 5, 5],
  2: [5, 5, 5, 5],
  3: [5, 5, 5, 5],
  4: [5, 5, 5, 5],
  5: [5, 5, 5, 5],
};

const METADATA: RunMetadata = {
  commitSha: 'abc1234',
  tenantId: 'default',
  persona: 'client',
  shell: 'web-portal',
  viewport: '390x844',
  traceId: 'trace-172',
};

function makeEvidence(overrides: Partial<EvidenceBundle> = {}): EvidenceBundle {
  const artifacts: EvidenceBundle['artifacts'] = {};
  for (const artifact of REQUIRED_ARTIFACTS) {
    artifacts[artifact] = `artifacts/phase-172/${artifact}.json`;
  }
  return {
    metadata: METADATA,
    artifacts,
    p0Open: 0,
    p1Open: 0,
    staleFinancialCache: false,
    unmaskedPdpaInArtifacts: false,
    clientSideFinancialMath: false,
    ...overrides,
  };
}

function testArtifactsAndConfig(): void {
  const expectedFiles = [
    '.lighthouserc.json',
    'tests/pwa/gate1-install-offline.spec.ts',
    'tests/pwa/gate2-responsive-parity.spec.ts',
    'tests/pwa/gate3-ssot-zero-stale-finance.spec.ts',
    'tests/pwa/gate4-notifications-interactions.spec.ts',
    'tests/pwa/gate5-reader-memory.spec.ts',
    'scripts/pwa-signoff.ts',
    'docs/PWA_PRODUCTION_SIGNOFF.md',
  ];
  for (const file of expectedFiles) assert.ok(existsSync(file), `missing ${file}`);

  const lh = JSON.parse(read('.lighthouserc.json'));
  assert.ok(lh.ci?.collect?.url?.length >= 5);
  const assertions = lh.ci.assert.assertions;
  assert.ok(assertions['largest-contentful-paint'][1].maxNumericValue <= 2500);
  assert.ok(assertions['cumulative-layout-shift'][1].maxNumericValue <= 0.1);
  assert.ok(assertions['interaction-to-next-paint'][1].maxNumericValue <= 200);
  assert.equal(lh.budgets.lcpMs, 2500);
  assert.equal(lh.budgets.cls, 0.1);
  assert.equal(lh.budgets.inpMs, 200);
  assert.equal(lh.budgets.clientShellFirstLoadJsGzipKb, 180);
  assert.equal(lh.budgets.readerPeakHeapMb, 30);
  assert.ok(lh.ci.upload.outputDir.includes('lighthouseci'));

  const playwright = read('playwright.config.ts');
  assert.ok(playwright.includes("testDir: './e2e'"));
  assert.ok(playwright.includes('tests/pwa'));

  const gate1 = read('tests/pwa/gate1-install-offline.spec.ts');
  assert.ok(gate1.includes('manifest.webmanifest'));
  assert.ok(gate1.includes('standalone'));
  assert.ok(gate1.includes('service-worker-allowed') || gate1.includes('no-cache'));
  assert.ok(gate1.includes('/offline'));
  assert.ok(gate1.includes('safe-area-inset'));
  for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
    assert.ok(gate1.includes(state), `gate1 missing state ${state}`);
  }
  assert.ok(!gate1.includes("toBe('boolean')"), 'gate1 must not rely on tautological boolean assertions');

  for (const viewport of ['390', '1024', '1440']) {
    const gate2 = read('tests/pwa/gate2-responsive-parity.spec.ts');
    assert.ok(gate2.includes(viewport), `gate2 missing ${viewport}`);
  }
  const gate2 = read('tests/pwa/gate2-responsive-parity.spec.ts');
  for (const marker of [
    '/pdp/',
    '/resolve',
    '/reader/',
    '/verify/certificate/',
    '/courses/',
    '/finance/slip-review',
    '/dashboard/audit-logs',
    'data-quick-triage',
    'measureTouchTargets',
    'spacing',
  ]) {
    assert.ok(gate2.includes(marker), `gate2 missing ${marker}`);
  }
  const gate3 = read('tests/pwa/gate3-ssot-zero-stale-finance.spec.ts');
  assert.ok(gate3.includes('NetworkOnly'));
  assert.ok(gate3.includes('/api/notifications/read-all'));
  assert.ok(gate3.includes('MISSING_CONTEXT_HEADERS') || gate3.includes('400'));
  for (const marker of [
    'no-store',
    'X-Persona-Type',
    'X-2FA-Verified',
    'X-Locale',
    'X-Currency',
    'X-Country',
    'X-Idempotency-Key',
    'subscriptions/current',
    '/receipt/',
    '/payout-center',
  ]) {
    assert.ok(gate3.includes(marker), `gate3 missing ${marker}`);
  }
  const gate4 = read('tests/pwa/gate4-notifications-interactions.spec.ts');
  for (const marker of [
    'PDPA',
    'critical-security-bypass',
    'omni-apex-notifications',
    'CRITICAL_SECURITY',
    'Notification',
    'shouldDeliverPush',
    'PWA_LOGOUT_CLEANUP',
    'PURGE_PWA_CACHES',
  ]) {
    assert.ok(gate4.includes(marker) || gate4.includes('criticalSecurityBypass'), `gate4 missing ${marker}`);
  }
  const gate5 = read('tests/pwa/gate5-reader-memory.spec.ts');
  assert.ok(gate5.includes('30 * 1024 * 1024'));
  assert.ok(gate5.includes('criticalSecurityBypass'));
  assert.ok(gate5.includes('workbox'));
  assert.ok(gate5.includes('localStorage'));
  assert.ok(gate5.includes('IndexedDB') || gate5.includes('indexedDB'));
  for (const marker of ['auditIndexedDb', 'auditLocalStorage', 'data-pdpa-masked', 'reader/demo']) {
    assert.ok(gate5.includes(marker), `gate5 missing ${marker}`);
  }

  // Gate 3 no-store policy covers every financial route in config/middleware.
  const nextConfig = read('apps/frontend/next.config.ts');
  for (const marker of [
    '/checkout/:path*',
    '/wallet/:path*',
    '/receipt/:path*',
    '/seller/finance/:path*',
    '/seller/payout/:path*',
    '/payout-center/:path*',
  ]) {
    assert.ok(nextConfig.includes(marker), `next.config no-store missing ${marker}`);
  }
  const middleware = read('apps/frontend/middleware.ts');
  assert.ok(middleware.includes('applyNoStoreIfNeeded') || middleware.includes('NO_STORE_PREFIXES'));
  ok('Lighthouse budgets, Playwright gate specs 1–5 and config wiring');
}

function testSignOffEngine(): void {
  assert.equal(GATE_DEFINITIONS.length, 5);
  assert.equal(GATE_DEFINITIONS.reduce((sum, g) => sum + g.weight, 0), 100);
  for (const gate of GATE_DEFINITIONS) {
    assert.equal(gate.criteria.length, 4);
    assert.ok(gate.criteria.every((c) => c.maxPoints === 5));
  }
  assert.deepEqual([...REQUIRED_RUN_METADATA_FIELDS], [
    'commitSha',
    'tenantId',
    'persona',
    'shell',
    'viewport',
    'traceId',
  ]);
  assert.deepEqual([...REQUIRED_ARTIFACTS], [
    'har-network-trace',
    'playwright-trace-screenshots',
    'lighthouse-json',
    'reader-heap-snapshot',
    'security-pdpa-audit-log',
  ]);
  assert.deepEqual(PERFORMANCE_BUDGETS, {
    lcpMs: 2500,
    cls: 0.1,
    inpMs: 200,
    firstLoadClientShellJsGzipKb: 180,
    readerPeakHeapMb: 30,
  });

  const validMeta = validateRunMetadata(METADATA);
  assert.equal(validMeta.valid, true);
  assert.equal(validateRunMetadata({ ...METADATA, traceId: '' }).valid, false);
  assert.equal(validateRunMetadata({ ...METADATA, persona: 'admin' as never }).valid, true);
  assert.equal(validateRunMetadata({ ...METADATA, persona: 'guest' as never }).valid, false);
  assert.equal(validateRunMetadata({ ...METADATA, viewport: '375x667' as never }).valid, false);

  const evidence = makeEvidence();
  assert.equal(evaluateZeroBlockers(evidence).passed, true);
  assert.equal(missingArtifacts(evidence.artifacts).length, 0);
  const missing = missingArtifacts({ ...evidence.artifacts, 'lighthouse-json': '' });
  assert.deepEqual(missing, ['lighthouse-json']);
  assert.equal(evaluateZeroBlockers(makeEvidence({ p0Open: 1 })).passed, false);
  assert.equal(evaluateZeroBlockers(makeEvidence({ p1Open: 2 })).passed, false);
  assert.equal(evaluateZeroBlockers(makeEvidence({ staleFinancialCache: true })).passed, false);
  assert.equal(evaluateZeroBlockers(makeEvidence({ unmaskedPdpaInArtifacts: true })).passed, false);
  assert.equal(evaluateZeroBlockers(makeEvidence({ clientSideFinancialMath: true })).passed, false);
  assert.equal(evaluateZeroBlockers(makeEvidence({ artifacts: {} })).passed, false);

  const perfect = calculateProductionScore(FULL_SCORES, evidence);
  assert.equal(perfect.score, 100);
  assert.equal(perfect.passed, true);
  assert.equal(perfect.blockers.length, 0);

  // Any criterion < 5 blocks the gate even when numerically 96/100.
  const partialScores: GateScores = {
    ...FULL_SCORES,
    2: [4, 4, 4, 4],
  };
  const partial = calculateProductionScore(partialScores, evidence);
  assert.equal(partial.score, 96);
  assert.equal(partial.passed, false);
  const gate2 = scoreGate(2, [4, 4, 4, 4]);
  assert.equal(gate2.points, 16);
  assert.equal(gate2.blocked, true);
  assert.equal(gate2.passed, false);
  assert.equal(scoreGate(2, [4, 5, 5, 5]).passed, false);
  assert.equal(scoreGate(2, [5, 5, 5, 5]).passed, true);
  assert.equal(scoreGate(2, [10, 10, 10, 10]).points, 20);
  assert.equal(scoreGate(2, [-5, 2, 3, 4]).points, 9);

  // Evidence blocker blocks even perfect numeric score.
  const p0 = calculateProductionScore(FULL_SCORES, makeEvidence({ p1Open: 1 }));
  assert.equal(p0.score, 100);
  assert.equal(p0.passed, false);
  assert.ok(p0.blockers.some((b) => b.includes('P1')));

  assert.equal(ROLLOUT_PLAN.length, 4);
  assert.deepEqual(ROLLOUT_PLAN.map((s) => s.trafficPercent), [5, 25, 50, 100]);
  assert.equal(ROLLOUT_PLAN[0].durationMinutes, 120);
  assert.ok(ROLLOUT_PLAN[0].watch.some((w) => w.includes('HR-06')));
  assert.ok(ROLLOUT_PLAN[0].rollbackOn.some((r) => r.includes('Circuit')));

  const report = buildSignOffReport({ scores: FULL_SCORES, evidence, generatedAt: '2027-01-02T00:00:00.000Z' });
  assert.equal(report.passed, true);
  assert.equal(report.score, 100);
  assert.equal(report.gates.length, 5);
  assert.equal(report.evidenceDigest.length, 64);
  assert.equal(Object.keys(report.artifactsSha256).length, 5);
  assert.ok(Object.values(report.artifactsSha256).every((digest) => /^[0-9a-f]{64}$/.test(digest)));
  assert.equal(report.evidenceFlags.p0Open, 0);
  assert.equal(
    report.evidenceDigest,
    computeEvidenceDigest({
      generatedAt: report.generatedAt,
      metadata: report.metadata,
      gates: report.gates,
      blockers: report.blockers,
      score: report.score,
      artifactsSha256: report.artifactsSha256,
      evidenceFlags: report.evidenceFlags,
    }),
  );
  const report2 = buildSignOffReport({ scores: FULL_SCORES, evidence, generatedAt: '2027-01-02T00:00:00.000Z' });
  assert.equal(report.evidenceDigest, report2.evidenceDigest);

  // Digest binds evidence flags, not only numeric scores.
  const flagged = buildSignOffReport({
    scores: FULL_SCORES,
    evidence: makeEvidence({ staleFinancialCache: true }),
    generatedAt: '2027-01-02T00:00:00.000Z',
  });
  assert.notEqual(flagged.evidenceDigest, report.evidenceDigest);
  assert.equal(flagged.passed, false);

  // input normalization supports both documented flat and wrapped forms.
  const flatInput = { ...evidence, scores: FULL_SCORES };
  const wrappedInput = { scores: FULL_SCORES, evidence };
  assert.deepEqual(normalizeSignOffInput(flatInput), normalizeSignOffInput(wrappedInput));
  assert.throws(() => normalizeSignOffInput({ scores: FULL_SCORES }), /metadata/i);
  assert.throws(() => normalizeSignOffInput({ ...evidence }), /scores/i);
  assert.throws(() => normalizeSignOffInput(null), /object/i);

  // Real artifact files are hashed by content; missing files use declared-path fingerprint.
  const tmp = mkdtempSync(join(tmpdir(), 'pwa-signoff-'));
  try {
    const artifactPaths: Record<string, string> = {};
    for (const kind of REQUIRED_ARTIFACTS) {
      const file = join(tmp, `${kind}.json`);
      writeFileSync(file, JSON.stringify({ artifact: kind, bytes: 'phase-172' }));
      artifactPaths[kind] = file;
    }
    const fileEvidence = makeEvidence({ artifacts: artifactPaths as EvidenceBundle['artifacts'] });
    const fileBundle = verifyArtifactBundle(fileEvidence.artifacts);
    assert.equal(fileBundle.complete, true);
    const fileReport = buildSignOffReport({
      scores: FULL_SCORES,
      evidence: fileEvidence,
      generatedAt: '2027-01-02T00:00:00.000Z',
    });
    for (const kind of REQUIRED_ARTIFACTS) {
      const expected = createHash('sha256').update(readFileSync(artifactPaths[kind])).digest('hex');
      assert.equal(fileReport.artifactsSha256[kind], expected, `${kind} sha256 mismatch`);
      assert.equal(fileReport.artifactHashSources[kind], 'file');
      assert.equal(artifactSha256(artifactPaths[kind]).source, 'file');
    }
    assert.notEqual(fileReport.evidenceDigest, report.evidenceDigest);

    // Changing one artifact's bytes changes its hash and the bundle digest.
    writeFileSync(artifactPaths['lighthouse-json'], '{"score":100,"changed":true}');
    const changedReport = buildSignOffReport({
      scores: FULL_SCORES,
      evidence: fileEvidence,
      generatedAt: '2027-01-02T00:00:00.000Z',
    });
    assert.notEqual(changedReport.artifactsSha256['lighthouse-json'], fileReport.artifactsSha256['lighthouse-json']);
    assert.notEqual(changedReport.evidenceDigest, fileReport.evidenceDigest);

    // Missing artifact file is blocked by verifyArtifactBundle and fingerprinted deterministically.
    const missingPaths = { ...artifactPaths, 'reader-heap-snapshot': join(tmp, 'does-not-exist.json') };
    const missingBundle = verifyArtifactBundle(missingPaths as EvidenceBundle['artifacts']);
    assert.equal(missingBundle.complete, false);
    assert.deepEqual(missingBundle.missingFiles, [join(tmp, 'does-not-exist.json')]);
    const missingHash = artifactSha256(join(tmp, 'does-not-exist.json'));
    assert.equal(missingHash.source, 'declared-path');
    assert.equal(
      missingHash.sha256,
      createHash('sha256').update(`declared-path:${join(tmp, 'does-not-exist.json')}`).digest('hex'),
    );

    // CLI accepts the documented flat evidence shape and writes an approved report.
    const evidencePath = join(tmp, 'evidence.json');
    const outputPath = join(tmp, 'out', 'report.json');
    writeFileSync(evidencePath, JSON.stringify({ ...fileEvidence, scores: FULL_SCORES }, null, 2));
    const cli = spawnSync(
      process.execPath,
      ['node_modules/tsx/dist/cli.mjs', 'scripts/pwa-signoff.ts', '--input', evidencePath, '--output', outputPath],
      { cwd: process.cwd(), encoding: 'utf8' },
    );
    assert.equal(cli.status, 0, `CLI failed: ${cli.stderr || cli.stdout}`);
    assert.ok(cli.stdout.includes('APPROVED'));
    const cliReport = JSON.parse(readFileSync(outputPath, 'utf8')) as {
      passed: boolean;
      score: number;
      artifactHashSources: Record<string, string>;
    };
    assert.equal(cliReport.passed, true);
    assert.equal(cliReport.score, 100);
    assert.equal(cliReport.artifactHashSources['har-network-trace'], 'file');

    // CLI blocks when a declared artifact path does not exist.
    const blockedEvidencePath = join(tmp, 'blocked-evidence.json');
    const blockedOutputPath = join(tmp, 'blocked-report.json');
    writeFileSync(
      blockedEvidencePath,
      JSON.stringify(
        {
          ...fileEvidence,
          artifacts: { ...artifactPaths, 'har-network-trace': join(tmp, 'missing.har') },
          scores: FULL_SCORES,
        },
        null,
        2,
      ),
    );
    const blockedCli = spawnSync(
      process.execPath,
      ['node_modules/tsx/dist/cli.mjs', 'scripts/pwa-signoff.ts', '--input', blockedEvidencePath, '--output', blockedOutputPath],
      { cwd: process.cwd(), encoding: 'utf8' },
    );
    assert.equal(blockedCli.status, 1);
    const blockedReport = JSON.parse(readFileSync(blockedOutputPath, 'utf8')) as {
      passed: boolean;
      blockers: string[];
      evidenceDigest: string;
    };
    assert.equal(blockedReport.passed, false);
    assert.ok(blockedReport.blockers.some((b) => b.includes('Artifact file not found')));
    assert.equal(blockedReport.evidenceDigest.length, 64);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  assert.equal(typeof buildEvidenceFlags, 'function');
  ok('sign-off metadata/artifact/zero-blocker/5x20 scoring/rollout/digest engine incl. real SHA-256 + CLI');
}

function testDocsAndStaticGuards(): void {
  const doc = read('docs/PWA_PRODUCTION_SIGNOFF.md');
  for (const marker of [
    'commitSha',
    'tenantId',
    'persona',
    'shell',
    'viewport',
    'traceId',
    'HAR',
    'Playwright',
    'Lighthouse',
    'Heap Snapshot',
    'P0',
    'P1',
    'Stale Financial Cache',
    'Unmasked PDPA',
    '100 / 100',
    'Canary 5%',
    '25%',
    '50%',
    '100%',
    'Rollback',
    'Release Commander',
    'SHA-256',
  ]) {
    assert.ok(doc.includes(marker), `sign-off doc missing ${marker}`);
  }
  for (const gate of ['PWA Installability', 'Responsive Parity', 'Zero Stale Finance', 'Notification Loop', 'Performance Budget']) {
    assert.ok(doc.includes(gate), `doc missing ${gate}`);
  }

  // Forbidden runtime dependencies must stay absent.
  const rootPkg = JSON.parse(read('package.json'));
  const frontendPkg = JSON.parse(read('apps/frontend/package.json'));
  const allDeps = {
    ...(rootPkg.dependencies ?? {}),
    ...(rootPkg.devDependencies ?? {}),
    ...(frontendPkg.dependencies ?? {}),
    ...(frontendPkg.devDependencies ?? {}),
  };
  for (const forbidden of [
    'workbox-window',
    'workbox-webpack-plugin',
    'serwist',
    'idb',
    '@tanstack/react-virtual',
    'lucide-react',
    'tailwindcss',
    'framer-motion',
    'react-window',
  ]) {
    assert.ok(!(forbidden in allDeps), `forbidden dependency ${forbidden}`);
  }

  const sw = read('apps/frontend/public/sw.js');
  assert.ok(!/workbox|serwist|importScripts/.test(sw));
  assert.ok(sw.includes('SW_VERSION'));
  const reader = read('apps/frontend/presentation/client-pwa/SlidingWindowCanvasReader.tsx');
  assert.ok(reader.includes('revokeObjectURL'));
  assert.ok(/N\s*-\s*1|WINDOW|window/i.test(reader));
  assert.ok(/watermark/i.test(reader));
  const cachePurge = read('apps/frontend/lib/pwa/cache-purge.ts');
  assert.ok(cachePurge.includes('PWA_CACHE_PURGE_PREFIXES'));
  assert.ok(cachePurge.includes('/api/notifications/subscriptions/current'));
  assert.ok(cachePurge.includes('PWA_LOGOUT_CLEANUP'));
  assert.ok(cachePurge.includes('purgeTenantIndexedDatabases'));

  const pdpaField = read('apps/frontend/presentation/admin-hq/PdpaUnmaskField.tsx');
  for (const marker of [
    'data-pdpa-masked',
    'data-pdpa-unmask-active',
    'PDPA_UNMASK_LEASE_MS',
    'ADMIN_MUTATION_REASON_CODES',
    'PDPA_UNMASK_JUSTIFIED',
    'pwa-tenant-switch',
    'omni-apex-logout',
  ]) {
    assert.ok(pdpaField.includes(marker), `PdpaUnmaskField missing ${marker}`);
  }
  const adminTypes = read('apps/frontend/domain/admin-hq/admin-hq.types.ts');
  assert.ok(adminTypes.includes('PDPA_UNMASK_LEASE_MS = 30_000'));
  assert.ok(adminTypes.includes('maskPdpaField'));
  const lease = read('apps/frontend/application/admin-hq/pdpa-unmask-lease.ts');
  for (const marker of ['sha256Hex', 'sha256Digest', 'PDPA_UNMASK_REQUESTED', 'PDPA_UNMASK_EXPIRED', 'PDPA_REMASKED']) {
    assert.ok(lease.includes(marker), `pdpa lease missing ${marker}`);
  }

  const apiClient = read('apps/frontend/infrastructure/client-pwa/api-client.ts');
  for (const header of ['X-Persona-Type', 'X-2FA-Verified', 'X-Locale', 'X-Currency', 'X-Country', 'X-Idempotency-Key']) {
    assert.ok(apiClient.includes(header), `api-client missing ${header}`);
  }
  const notifPrefs = read('apps/frontend/app/api/notifications/preferences/route.ts');
  assert.ok(notifPrefs.includes('criticalSecurityBypass = true'));
  const quietPolicy = read('packages/notifications/src/domain/quiet-hours.policy.ts');
  assert.ok(quietPolicy.includes('shouldDeliverPush'));
  assert.ok(quietPolicy.includes('criticalBypass'));
  assert.ok(quietPolicy.includes('QUIET_HOURS'));
  ok('production sign-off doc + static PWA/dependency/security guardrails');
}

function main(): void {
  console.log('Phase 172 — Production sign-off contracts');
  testArtifactsAndConfig();
  testSignOffEngine();
  testDocsAndStaticGuards();
  console.log(`\n✅ Phase 172 contracts passed (${passed} groups)`);
}

main();
