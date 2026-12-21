// SSOT Phase 140 (WLF) §10.1 — dual-shell frontend contracts.
// Run: npx tsx scripts/test-phase140-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import {
  CapabilityFlagsSchema,
  FRONTEND_INITIAL_JS_BUDGET_KB,
  PlatformContextSchema,
  platformKindForEnvironment,
  ramBudgetFor,
} from '../packages/shared/src/index';
import { resolvePlatformCapabilities } from '../apps/frontend/platform/domain/capabilities';
import { resolveShell } from '../apps/frontend/platform/domain/shell-policy';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const ENVIRONMENTS = [
  'LINE_LIFF_MOBILE',
  'LINE_LIFF_DESKTOP',
  'WEB_MOBILE_PWA',
  'WEB_DESKTOP_WORKSPACE',
] as const;

function walkFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(file));
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) out.push(file);
  }
  return out;
}

function duplicatePageUrls(root = 'apps/frontend/app'): Array<{ url: string; files: string[] }> {
  const pages: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name === 'page.tsx') pages.push(file);
    }
  };
  walk(root);
  const byUrl = new Map<string, string[]>();
  for (const file of pages) {
    const segments = relative(root, dirname(file))
      .split(sep)
      .filter((s) => s && !/^\(.*\)$/.test(s))
      .map((s) => (/^\[.*\]$/.test(s) ? '[]' : s));
    const url = `/${segments.join('/')}`.replace(/\/$/, '') || '/';
    byUrl.set(url, [...(byUrl.get(url) ?? []), file]);
  }
  return [...byUrl.entries()]
    .filter(([, files]) => files.length > 1)
    .map(([url, files]) => ({ url, files }));
}

function main(): void {
  // 1. Shared Zod contract (SSOT).
  {
    for (const environment of ENVIRONMENTS) {
      assert.equal(
        platformKindForEnvironment(environment),
        environment.startsWith('LINE_LIFF') ? 'LINE_LIFF' : 'WEB',
        environment,
      );
    }
    const flags = resolvePlatformCapabilities('LINE_LIFF_MOBILE');
    assert.equal(CapabilityFlagsSchema.safeParse(flags).success, true);
    assert.equal(
      PlatformContextSchema.safeParse({ flags, liffId: '2012189703-c34IAE4G', tenantId: 'default', isReady: true }).success,
      true,
    );
    assert.equal(
      PlatformContextSchema.safeParse({ flags, liffId: null, tenantId: '', isReady: true }).success,
      false,
      'tenantId is required',
    );
    assert.equal(
      CapabilityFlagsSchema.safeParse({ ...flags, environment: 'NOPE' }).success,
      false,
      'unknown environment rejected',
    );
    ok('SSOT: platform kind + CapabilityFlagsSchema + PlatformContextSchema');
  }

  // 2. Pure capability resolver (4 environments, budgets from Phase 056).
  {
    const liff = resolvePlatformCapabilities('LINE_LIFF_MOBILE');
    assert.equal(liff.platform, 'LINE_LIFF');
    assert.equal(liff.canUseLiffSdk, true);
    assert.equal(liff.canShareViaLine, true);
    assert.equal(liff.canPickImageNatively, true);
    assert.equal(liff.needsKeepAlive, true);
    assert.equal(liff.canInstallPwa, false);
    assert.equal(liff.canPrint, false);
    assert.equal(liff.canUseMultiPane, false);
    assert.equal(liff.maxRamBudgetMB, ramBudgetFor(true));
    assert.equal(liff.maxInitialJsKb, FRONTEND_INITIAL_JS_BUDGET_KB.LINE_LIFF);

    const liffDesktop = resolvePlatformCapabilities('LINE_LIFF_DESKTOP');
    assert.equal(liffDesktop.environment, 'LINE_LIFF_DESKTOP');
    assert.equal(liffDesktop.canUseCamera, false, 'desktop has no camera capability');
    assert.equal(liffDesktop.needsKeepAlive, true);

    const web = resolvePlatformCapabilities('WEB_DESKTOP_WORKSPACE');
    assert.equal(web.platform, 'WEB');
    assert.equal(web.canUseLiffSdk, false);
    assert.equal(web.needsKeepAlive, false);
    assert.equal(web.canUseMultiPane, true);
    assert.equal(web.canPrint, true);
    assert.equal(web.canUseKeyboardShortcuts, true);
    assert.equal(web.canInstallPwa, true);
    assert.equal(web.maxRamBudgetMB, ramBudgetFor(false));
    assert.equal(web.maxInitialJsKb, FRONTEND_INITIAL_JS_BUDGET_KB.WEB);

    const webMobile = resolvePlatformCapabilities('WEB_MOBILE_PWA');
    assert.equal(webMobile.canUseCamera, true);
    assert.equal(webMobile.canUseMultiPane, false);

    for (const environment of ENVIRONMENTS) {
      CapabilityFlagsSchema.parse(resolvePlatformCapabilities(environment));
    }
    ok('capabilities: LIFF/Web flags + 30MB/512MB budgets for all environments');
  }

  // 3. Shell policy (route ownership, segment-safe prefixes).
  {
    assert.equal(resolveShell('LINE_LIFF_MOBILE', '/admin/users'), 'WEB');
    assert.equal(resolveShell('LINE_LIFF_MOBILE', '/dashboard'), 'WEB');
    assert.equal(resolveShell('WEB_DESKTOP_WORKSPACE', '/reader/p1'), 'LINE_LIFF');
    assert.equal(resolveShell('WEB_DESKTOP_WORKSPACE', '/player/l1'), 'LINE_LIFF');
    assert.equal(resolveShell('LINE_LIFF_MOBILE', '/catalog'), 'LINE_LIFF');
    assert.equal(resolveShell('WEB_MOBILE_PWA', '/catalog'), 'WEB');
    assert.equal(resolveShell('LINE_LIFF_MOBILE', '/administrator'), 'LINE_LIFF', 'no false prefix match');
    assert.equal(resolveShell('WEB_DESKTOP_WORKSPACE', '/readers'), 'WEB', 'no false prefix match');
    ok('shell policy: forced web/liff routes + exact segment matching');
  }

  // 4. One URL, one owner (Gate 7).
  {
    const duplicates = duplicatePageUrls();
    assert.deepEqual(duplicates, [], `duplicate page URLs: ${JSON.stringify(duplicates)}`);
    ok('route ownership: every URL resolves to exactly one page');
  }

  // 5. Capability rule: no raw UA/window.liff checks in domain/application/presentation.
  {
    const dirs = [
      'apps/frontend/platform/domain',
      'apps/frontend/platform/application',
      'apps/frontend/platform/presentation',
    ];
    for (const dir of dirs) {
      for (const file of walkFiles(dir)) {
        const src = readFileSync(file, 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\/\/.*$/gm, '');
        assert.ok(!src.includes('navigator.userAgent'), `UA check leaked into ${file}`);
        assert.ok(!src.includes('window.liff'), `window.liff check leaked into ${file}`);
      }
    }
    const adapter = readFileSync('apps/frontend/platform/infrastructure/platform-detector.ts', 'utf8');
    assert.ok(adapter.includes('isInClient'), 'detector owns the UA check');
    const liffAdapter = readFileSync('apps/frontend/platform/infrastructure/liff-adapter.ts', 'utf8');
    assert.ok(liffAdapter.includes('lib/liff/liff-sdk'), 'single LIFF import site is delegated');
    const useLiff = readFileSync('apps/frontend/hooks/use-liff.ts', 'utf8');
    assert.ok(
      useLiff.indexOf('detectIsLiff()') > 0 && useLiff.indexOf('detectIsLiff()') < useLiff.indexOf("import('@line/liff')"),
      'LIFF SDK import is guarded by runtime detection',
    );
    const layout = readFileSync('apps/frontend/app/layout.tsx', 'utf8');
    assert.ok(layout.includes('PlatformProvider'), 'platform provider wired in root layout');
    ok('capability rule: UA access confined to the adapter, provider wired');
  }

  // 6. Docs + barrel.
  {
    const barrel = readFileSync('packages/shared/src/index.ts', 'utf8');
    for (const symbol of ['PlatformKindEnum', 'CapabilityFlagsSchema', 'platformKindForEnvironment']) {
      assert.ok(barrel.includes(symbol), `barrel missing ${symbol}`);
    }
    const phase = 'Phases/phase_webappandlineminiappfrontend.md';
    assert.ok(existsSync(phase), 'phase document exists');
    assert.ok(readFileSync(phase, 'utf8').includes('PHASE-141-WLF'), 'phase id is PHASE-141-WLF');
    assert.ok(existsSync('docs/adr/ADR-141-frontend-dual-shell.md'), 'ADR exists');
    ok('docs: barrel exports + phase document + ADR');
  }

  console.log(`\nPhase141 contracts: ${passed} groups passed`);
}

main();
