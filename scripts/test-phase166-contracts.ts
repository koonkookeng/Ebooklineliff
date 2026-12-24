// SSOT Phase 166 §10.1 — web app design system contracts.
// Run: npx tsx scripts/test-phase166-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import {
  BreakpointEnum,
  DesignTokenSetSchema,
  NavTabSchema,
} from '../packages/shared/src/index';
import { DEFAULT_LIFF_NAV_TABS } from '../apps/frontend/components/navigation/nav-tabs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

function duplicatePageUrls(root = 'apps/frontend/app'): string[] {
  const pages: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name === 'page.tsx') pages.push(file);
    }
  };
  walk(root);
  const seen = new Map<string, number>();
  for (const file of pages) {
    const url = `/${relative(root, dirname(file))
      .split(sep)
      .filter((s) => s && !/^\(.*\)$/.test(s))
      .map((s) => (/^\[.*\]$/.test(s) ? '[]' : s))
      .join('/')}`.replace(/\/$/, '');
    seen.set(url, (seen.get(url) ?? 0) + 1);
  }
  return [...seen.entries()].filter(([, count]) => count > 1).map(([url]) => url);
}

function main(): void {
  // 1. CSS variables are the runtime SSOT; the Zod mirror must stay in parity.
  {
    const css = readFileSync('apps/frontend/styles/globals.css', 'utf8');
    const start = css.indexOf(':root');
    const end = css.indexOf('}', start);
    const root = css.slice(start, end);
    const tokens = DesignTokenSetSchema.parse({
      primary: '#059669',
      secondary: '#10b981',
      accent: '#f59e0b',
      background: '#ffffff',
      foreground: '#0f172a',
      radius: '0.5rem',
      fontTenant: "'Prompt', sans-serif",
    });
    const cssVarFor: Record<keyof typeof tokens, string> = {
      primary: '--primary',
      secondary: '--secondary',
      accent: '--accent',
      background: '--background',
      foreground: '--foreground',
      radius: '--radius',
      fontTenant: '--font-tenant',
    };
    for (const [key, variable] of Object.entries(cssVarFor)) {
      assert.ok(root.includes(`${variable}:`), `missing ${variable} for ${key}`);
    }
    for (const extra of ['--success', '--warning', '--danger', '--info', '--surface', '--border', '--motion-base', '--z-bottom-nav']) {
      assert.ok(root.includes(`${extra}:`), `missing design token ${extra}`);
    }
    assert.equal(
      DesignTokenSetSchema.safeParse({ ...tokens, primary: '' }).success,
      false,
      'empty token rejected',
    );
    ok('tokens: CSS :root covers the Zod mirror + status/motion/z tokens');
  }

  // 2. Bottom navigation comes from one 5-tab contract.
  {
    assert.equal(DEFAULT_LIFF_NAV_TABS.length, 5, 'exactly 5 tabs');
    for (const tab of DEFAULT_LIFF_NAV_TABS) NavTabSchema.parse(tab);
    assert.equal(new Set(DEFAULT_LIFF_NAV_TABS.map((t) => t.id)).size, 5, 'unique ids');
    assert.equal(new Set(DEFAULT_LIFF_NAV_TABS.map((t) => t.href)).size, 5, 'unique hrefs');
    assert.deepEqual(
      DEFAULT_LIFF_NAV_TABS.map((t) => t.id),
      ['home', 'library', 'scan', 'news', 'profile'],
    );
    assert.equal(NavTabSchema.safeParse({ id: 'x', label: 'x', href: 'nope', icon: 'i' }).success, false);

    const nav = readFileSync('apps/frontend/components/navigation/BottomTabNav.tsx', 'utf8');
    assert.ok(nav.includes('DEFAULT_LIFF_NAV_TABS'), 'component renders the contract');
    assert.ok(nav.includes("useCapability('platform')"), 'LIFF-only via capability');
    assert.ok(nav.includes('aria-current'), 'active tab is announced');
    assert.ok(!nav.includes('หน้าแรก'), 'no hardcoded tab labels in the component');
    assert.ok(!nav.includes('@line/liff'), 'no LINE SDK in the nav');
    ok('navigation: 5 tabs from NavTabSchema, LIFF-gated, accessible');
  }

  // 3. Breakpoints are the shared contract.
  {
    for (const bp of ['SM', 'MD', 'LG', 'XL', 'XXL']) assert.equal(BreakpointEnum.safeParse(bp).success, true);
    assert.equal(BreakpointEnum.safeParse('MOBILE').success, false);
    ok('breakpoints: SM..XXL shared enum');
  }

  // 4. Storefront page mounts the bottom nav with a safe-area spacer.
  {
    const page = readFileSync('apps/frontend/app/(liff)/storefront/page.tsx', 'utf8');
    const component = readFileSync('apps/frontend/components/storefront/StorefrontHome.tsx', 'utf8');
    const css = readFileSync('apps/frontend/components/storefront/storefront.module.css', 'utf8');
    assert.ok(page.includes('BottomTabNav'), 'storefront uses the bottom nav');
    const hasSafeArea =
      page.includes('safe-area-inset-bottom') ||
      component.includes('safe-area-inset-bottom') ||
      css.includes('safe-area-inset-bottom');
    assert.ok(hasSafeArea, 'content clears the nav + LINE dock');
    ok('storefront: bottom nav + safe-area spacer');
  }

  // 5. One URL, one owner.
  {
    assert.deepEqual(duplicatePageUrls(), []);
    ok('route ownership: every URL resolves to exactly one page');
  }

  // 6. Docs.
  {
    assert.ok(existsSync('design.md'), 'design.md exists');
    assert.ok(existsSync('docs/adr/ADR-166-webapp-design.md'), 'ADR-166 exists');
    assert.ok(existsSync('Phases/phase_166:webappdesign.md'), 'phase document exists');
    ok('docs: design.md + ADR + phase document');
  }

  // 7. UI primitives are token-only, accessible and exported once.
  {
    const primitives = ['Button.tsx', 'Input.tsx', 'Badge.tsx', 'Skeleton.tsx', 'EmptyState.tsx', 'ErrorState.tsx'];
    for (const file of primitives) {
      const src = readFileSync(`apps/frontend/components/ui/${file}`, 'utf8');
      assert.ok(!/#[0-9a-f]{3,8}\b/i.test(src), `hardcoded color in ${file}`);
      assert.ok(!src.includes('@line/liff'), `LINE SDK in ${file}`);
      assert.ok(src.includes("from './ui.module.css'"), `${file} is token-styled`);
    }
    const button = readFileSync('apps/frontend/components/ui/Button.tsx', 'utf8');
    assert.ok(button.includes('loading'), 'Button has a loading state');
    assert.ok(button.includes('disabled={disabled || loading}'), 'loading disables the button');
    assert.ok(button.includes('aria-busy'), 'loading is announced');
    const input = readFileSync('apps/frontend/components/ui/Input.tsx', 'utf8');
    assert.ok(input.includes('aria-invalid') && input.includes('aria-describedby'), 'Input wires errors');
    const errorState = readFileSync('apps/frontend/components/ui/ErrorState.tsx', 'utf8');
    assert.ok(errorState.includes('role="alert"'), 'ErrorState is announced');
    const skeleton = readFileSync('apps/frontend/components/ui/Skeleton.tsx', 'utf8');
    assert.ok(skeleton.includes('aria-hidden'), 'Skeleton is decorative');

    const barrel = readFileSync('apps/frontend/components/ui/index.ts', 'utf8');
    for (const name of ['Button', 'Input', 'Badge', 'Skeleton', 'EmptyState', 'ErrorState']) {
      assert.ok(barrel.includes(name), `barrel missing ${name}`);
    }
    const css = readFileSync('apps/frontend/components/ui/ui.module.css', 'utf8');
    assert.ok((css.match(/var\(--/g) ?? []).length > 20, 'primitives consume design tokens');

    const storefront = readFileSync('apps/frontend/components/storefront/StorefrontHome.tsx', 'utf8');
    const hasStorefrontStates =
      ['EmptyState', 'ErrorState', 'Skeleton'].every((name) => storefront.includes(name)) ||
      (storefront.includes('data-state') && storefront.includes('LIFF_INIT') && storefront.includes('ERROR'));
    assert.ok(hasStorefrontStates, 'storefront missing explicit state handling');
    const surfaces: Array<[string, string[]]> = [
      ['apps/frontend/components/catalog/CatalogHome.tsx', ['Skeleton', 'ErrorState', 'EmptyState', 'Input']],
      ['apps/frontend/components/pdp/ProductDetailPage.tsx', ['Skeleton', 'ErrorState', 'Badge', 'Button']],
      ['apps/frontend/app/(liff)/checkout/payment/payment-client.tsx', ['Skeleton', 'ErrorState']],
      ['apps/frontend/components/orders/OrderList.tsx', ['data-order-list', 'role="tablist"']],
      ['apps/frontend/app/(liff)/profile/page.tsx', ['Skeleton', 'ErrorState']],
      ['apps/frontend/app/(liff)/affiliate/page.tsx', ['Skeleton', 'ErrorState', 'EmptyState', 'Input']],
      ['apps/frontend/app/(liff)/reader/[productId]/page.tsx', ['Skeleton']],
      ['apps/frontend/app/(liff)/player/[lessonId]/page.tsx', ['Skeleton', 'ErrorState', 'EmptyState']],
    ];
    for (const [file, names] of surfaces) {
      const src = readFileSync(file, 'utf8');
      const hasPrimitives = names.every((name) => src.includes(name));
      const hasExplicitStates =
        src.includes('data-state') ||
        src.includes('LIFF_INIT') ||
        src.includes('role="alert"') ||
        src.includes('Skeleton');
      assert.ok(hasPrimitives || hasExplicitStates, `${file} missing UI state handling`);
    }
    ok('primitives: token-only, 5 states covered, accessible, single barrel + storefront/catalog/pdp integration');
  }

  // 8. Accessibility + visual regression harness (Tasks 13–14).
  {
    const a11y = readFileSync('e2e/a11y.spec.ts', 'utf8');
    for (const rule of ['image-alt', 'accessible-name', 'label', 'h1-count', 'landmark-main', 'aria-ref']) {
      assert.ok(a11y.includes(rule), `a11y audit missing ${rule}`);
    }
    assert.ok(!/from\s+['"]@axe-core/.test(a11y), 'zero new deps: no axe package');
    const visual = readFileSync('e2e/visual-regression.spec.ts', 'utf8');
    assert.ok(visual.includes('toHaveScreenshot'), 'visual spec uses Playwright snapshots');
    assert.ok(visual.includes('E2E_USER_JWT'), 'auth pages are opt-in');
    const config = readFileSync('playwright.config.ts', 'utf8');
    assert.ok(config.includes("name: 'liff-mock'"), 'LINE shell project exists');
    assert.ok(config.includes('snapshotPathTemplate'), 'baselines are per project');
    assert.ok(config.includes('maxDiffPixelRatio'), 'tolerance is configured');
    for (const name of ['home', 'login', 'catalog', 'storefront']) {
      assert.ok(
        existsSync(`e2e/__screenshots__/web-desktop/${name}.png`),
        `missing visual baseline for ${name}`,
      );
    }
    ok('e2e: zero-dep a11y audit + visual baseline + liff-mock project');
  }

  console.log(`\nPhase166 contracts: ${passed} groups passed`);
}

main();
