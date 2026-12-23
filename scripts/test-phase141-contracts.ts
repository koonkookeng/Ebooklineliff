// SSOT Phase 141 (WLF) §10.1 — dual-shell frontend contracts.
// Run: npx tsx scripts/test-phase141-contracts.ts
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
import { isSessionExpired, toSessionView } from '../apps/frontend/platform/domain/session-view';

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
    const phaseCandidates = [
      'Phases/phase_webappandlineminiappfrontend.md',
      'Phases/phase_155:webappandlineminiappfrontend.md',
    ];
    const phase = phaseCandidates.find((candidate) => existsSync(candidate));
    assert.ok(phase, `phase document exists (${phaseCandidates.join(' | ')})`);
    assert.ok(readFileSync(phase, 'utf8').includes('PHASE-141-WLF'), 'phase id is PHASE-141-WLF');
    assert.ok(existsSync('docs/adr/ADR-141-frontend-dual-shell.md'), 'ADR exists');
    ok('docs: barrel exports + phase document + ADR');
  }

  // 7. Shell extraction, adapters and platform analytics (§6/§7).
  {
    const required = [
      'apps/frontend/platform/application/use-platform.ts',
      'apps/frontend/platform/application/use-capability.ts',
      'apps/frontend/platform/application/use-session-view.ts',
      'apps/frontend/platform/domain/session-view.ts',
      'apps/frontend/platform/infrastructure/web-adapter.ts',
      'apps/frontend/platform/infrastructure/platform-analytics.ts',
      'apps/frontend/platform/presentation/liff-shell.tsx',
      'apps/frontend/platform/presentation/web-shell.tsx',
    ];
    for (const file of required) assert.ok(existsSync(file), `missing ${file}`);

    const liffLayout = readFileSync('apps/frontend/app/(liff)/layout.tsx', 'utf8');
    assert.ok(liffLayout.includes('LiffShell'), 'LIFF layout composes LiffShell');
    assert.ok(liffLayout.includes('WebShell'), 'LIFF layout falls back to WebShell');
    assert.ok(liffLayout.includes('useShell'), 'segment layout resolves the shell from platform policy');
    const webLayout = readFileSync('apps/frontend/app/(web)/layout.tsx', 'utf8');
    assert.ok(webLayout.includes('WebShell'), 'Web layout composes WebShell');

    const liffShell = readFileSync('apps/frontend/platform/presentation/liff-shell.tsx', 'utf8');
    assert.ok(liffShell.includes("useCapability('needsKeepAlive')"), 'keep-alive is capability-gated');
    assert.ok(liffShell.includes('dynamic('), 'null-render hosts are lazily imported');

    const webShell = readFileSync('apps/frontend/platform/presentation/web-shell.tsx', 'utf8');
    assert.ok(!webShell.includes('KeepAliveProvider'), 'web shell has no keep-alive');
    assert.ok(!/from\s+['"]@line\/liff['"]/.test(webShell), 'web shell never imports the LINE SDK');

    const webAdapter = readFileSync('apps/frontend/platform/infrastructure/web-adapter.ts', 'utf8');
    assert.ok(!webAdapter.includes('@line/liff'), 'web adapter never touches the LINE SDK');
    assert.ok(webAdapter.includes('navigator.share'), 'web share uses the Web Share API');

    const analytics = readFileSync('apps/frontend/platform/infrastructure/platform-analytics.ts', 'utf8');
    for (const event of [
      'platform_shell_selected',
      'liff_init_duration',
      'web_vitals',
      'liff_memory_sample',
      'capability_denied',
    ]) {
      assert.ok(analytics.includes(event), `analytics missing ${event}`);
    }
    assert.ok(analytics.includes('platform: event.platform'), 'platform dimension is part of the payload');

    // Static (non-dynamic, non-type) @line/liff imports stay out of the platform layer.
    for (const file of walkFiles('apps/frontend/platform')) {
      const src = readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      const staticImport = /^\s*import\s+(?!type\b)[^;]*from\s+['"]@line\/liff['"]/m.test(src);
      assert.ok(!staticImport, `static LINE SDK import in ${file}`);
    }
    ok('dual shell: LiffShell/WebShell, capability-gated keep-alive, web adapter, platform analytics');
  }

  // 8. Session façade: one normalized view for LIFF and Web (Task 10).
  {
    assert.equal(toSessionView({ userId: null, platform: 'WEB' }), null, 'no user → no session view');

    const liff = toSessionView({ userId: 'u1', tenantId: 't1', platform: 'LINE_LIFF', expiresAt: Date.now() + 60_000 });
    assert.ok(liff);
    assert.equal(liff.role, 'USER', 'role defaults');
    assert.equal(liff.tenantId, 't1');
    assert.equal(liff.platform, 'LINE_LIFF');
    assert.equal(isSessionExpired(liff), false);
    assert.equal(isSessionExpired({ ...liff, expiresAt: Date.now() - 1 }), true);

    const web = toSessionView({ userId: 'u2', role: 'ADMIN', platform: 'WEB' });
    assert.ok(web);
    assert.equal(web.platform, 'WEB');
    assert.equal(web.role, 'ADMIN');
    assert.equal(web.tenantId, 'default', 'tenant defaults');
    assert.equal(web.expiresAt, 0, 'unknown expiry is explicit');
    assert.equal(isSessionExpired(web), false, 'unknown expiry is not treated as expired');
    ok('session façade: one SessionView for both shells');
  }

  console.log(`\nPhase141 contracts: ${passed} groups passed`);
}

main();
