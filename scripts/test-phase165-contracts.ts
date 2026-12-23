// SSOT Phase 165 §10/§12 — NFR baseline, release engineering and go-live.
// Run: npx tsx scripts/test-phase165-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ReleaseManifestSchema } from '../packages/shared/src/index';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const read = (path: string): string => readFileSync(path, 'utf8');

function main(): void {
  // 1. Release manifest contract (Phase 165 §3.2, additive).
  {
    const valid = ReleaseManifestSchema.parse({
      version: '1.165.0',
      buildHash: 'abcdef1234567890',
      releasedAt: '2026-12-23T00:00:00.000Z',
      targets: ['LINE_MINI_APP', 'WEB_APP'],
      rollbackFlag: 'release-165-rollback',
      notesUrl: 'https://docs.example.com/releases/165',
    });
    assert.equal(valid.targets.length, 2);
    assert.equal(valid.rollbackFlag, 'release-165-rollback');

    const rejects: Array<[string, Record<string, unknown>]> = [
      ['bad datetime', { releasedAt: '2026-12-23' }],
      ['empty targets', { targets: [] }],
      ['short build hash', { buildHash: 'short' }],
      ['unknown target', { targets: ['DESKTOP'] }],
      ['empty version', { version: '' }],
      ['empty rollback flag', { rollbackFlag: '' }],
      ['bad notes url', { notesUrl: 'not-a-url' }],
    ];
    for (const [label, patch] of rejects) {
      assert.equal(
        ReleaseManifestSchema.safeParse({ ...valid, ...patch }).success,
        false,
        `${label} must be rejected`,
      );
    }
    ok('release manifest: valid accepted; bad datetime/targets/hash/url rejected');
  }

  // 2. NFR baseline is documented with measurable targets.
  {
    const docs = `${read('README.md')}\n${read('docs/nfr-baseline.md')}`;
    const targets: Array<[string, RegExp]> = [
      ['availability 99.9%', /availability[^\n]*99\.9\s*%/i],
      ['API p95 < 300ms', /p95[^\n]*<\s*300\s*ms/i],
      ['error rate < 0.1%', /error rate[^\n]*<\s*0\.1\s*%/i],
      ['LCP <= 2.5s', /LCP[^\n]*<=\s*2\.5\s*s/i],
      ['LIFF JS <= 180KB', /LIFF[^\n]*<=\s*180\s*KB/i],
      ['Web JS <= 250KB gzip', /Web[^\n]*<=\s*250\s*KB\s*gzip/i],
    ];
    for (const [label, pattern] of targets) {
      assert.match(docs, pattern, `NFR table missing ${label}`);
    }
    ok('NFR: availability/p95/error/LCP/LIFF JS/Web JS targets documented');
  }

  // 3. Playwright projects cover both shells plus the LINE mock.
  {
    const config = read('playwright.config.ts');
    for (const project of ['web-desktop', 'web-mobile', 'liff-mock']) {
      assert.ok(config.includes(`name: '${project}'`), `playwright missing project ${project}`);
    }
    ok('playwright: web-desktop, web-mobile and liff-mock projects declared');
  }

  // 4. CI has a merge-blocking quality gate and a production lane.
  {
    assert.ok(existsSync('.github/workflows/quality-gate.yml'), 'quality gate workflow exists');
    assert.ok(existsSync('.github/workflows/deploy-production.yml'), 'production workflow exists');
    const gate = read('.github/workflows/quality-gate.yml');
    assert.ok(gate.includes('pnpm verify:all'), 'quality gate runs verify:all');
    assert.ok(gate.includes('pnpm test:e2e:list'), 'quality gate compiles e2e specs');
    const production = read('.github/workflows/deploy-production.yml');
    assert.ok(production.includes('go-live-gates'), 'production has go-live gates');
    assert.ok(production.includes('promote-green'), 'production promotes green');
    assert.ok(production.includes('production-rollout'), 'production is single-flight');
    ok('CI: quality gate (verify:all) + production promotion lane');
  }

  // 5. Root error boundary and 404 are accessible and trilingual.
  {
    const globalError = read('apps/frontend/app/global-error.tsx');
    assert.ok(globalError.includes("'use client'"), 'global-error is a client component');
    assert.ok(globalError.includes('reset()'), 'global-error retries via reset()');
    assert.ok(globalError.includes('role="alert"'), 'global-error is announced');
    assert.ok(globalError.includes('tabIndex={-1}'), 'global-error heading is focusable');
    assert.ok(globalError.includes('/support'), 'global-error links to support');
    assert.ok(globalError.includes('href="/"'), 'global-error links home');

    const notFound = read('apps/frontend/app/not-found.tsx');
    assert.ok(notFound.includes('/support'), 'not-found links to support');
    assert.ok(notFound.includes('href="/"'), 'not-found links home');
    assert.ok(notFound.includes('href="/search"'), 'not-found offers a search retry');

    for (const [file, source] of [
      ['global-error', globalError],
      ['not-found', notFound],
    ] as const) {
      assert.match(source, /[\u0E00-\u0E7F]/, `${file} has Thai copy`);
      assert.match(source, /[A-Za-z]{4,}/, `${file} has English copy`);
      assert.match(source, /[\u4E00-\u9FFF]/, `${file} has Chinese copy`);
      assert.ok(source.includes('minHeight: 44'), `${file} keeps 44px targets`);
      assert.ok(!/#[0-9a-f]{3,8}\b/i.test(source), `${file} has no hardcoded colors`);
    }
    assert.ok(globalError.includes('Something went wrong') && notFound.includes('Page not found'));
    ok('error pages: trilingual, token-only, 44px, focusable, reset() retry');
  }

  // 6. E2E has accessibility and visual regression specs.
  {
    assert.ok(existsSync('e2e/a11y.spec.ts'), 'accessibility spec exists');
    assert.ok(existsSync('e2e/visual-regression.spec.ts'), 'visual regression spec exists');
    const a11y = read('e2e/a11y.spec.ts');
    assert.ok(a11y.includes('landmark-main'), 'a11y audits landmarks');
    assert.ok(a11y.includes('accessible-name'), 'a11y audits accessible names');
    const visual = read('e2e/visual-regression.spec.ts');
    assert.ok(visual.includes('toHaveScreenshot'), 'visual spec uses Playwright snapshots');
    ok('e2e: accessibility audit + visual regression specs');
  }

  // 7. Operations docs exist.
  {
    assert.ok(existsSync('docs/operations-runbook.md'), 'operations runbook exists');
    assert.ok(existsSync('docs/on-call-rotation.md'), 'on-call rotation exists');
    ok('ops: runbook + on-call rotation');
  }

  // 8. ADR and phase evidence.
  {
    assert.ok(existsSync('docs/adr/ADR-165-release-go-live.md'), 'ADR-165 exists');
    assert.ok(existsSync('Phases/phase_165:releasegolive.md'), 'phase document exists');
    const adr = read('docs/adr/ADR-165-release-go-live.md');
    for (const heading of ['Status', 'Context', 'Decision', 'Consequences', 'Verification', 'Rollout', 'Rollback']) {
      assert.ok(adr.includes(heading), `ADR-165 missing ${heading}`);
    }
    ok('docs: ADR-165 (rollout/canary/rollback) + phase document');
  }

  console.log(`\nPhase165 contracts: ${passed} groups passed`);
}

main();
