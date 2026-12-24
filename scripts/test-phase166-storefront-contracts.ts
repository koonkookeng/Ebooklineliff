/**
 * SSOT Phase 166 — Sovereign Apex Storefront contracts.
 * Run: npx tsx scripts/test-phase166-storefront-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, key sections,
 * 3 breakpoints, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/storefront/page.tsx';
const COMP = 'apps/frontend/components/storefront/StorefrontHome.tsx';
const CSS = 'apps/frontend/components/storefront/storefront.module.css';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('storefront page, component, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { StorefrontHome }"), 'page imports StorefrontHome');
    assert.ok(page.includes('<StorefrontHome'), 'page mounts StorefrontHome');
    assert.ok(page.includes('BottomTabNav'), 'page keeps BottomTabNav wiring');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('fetchStorefrontFeed'), 'page does not fetch directly (thin entry)');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("fetchStorefrontFeed"), 'real storefront feed fetch wired');
    assert.ok(comp.includes("from '../../lib/storefront'"), 'uses storefront lib');
    assert.ok(comp.includes("cartStore"), 'cart store wired');
    assert.ok(comp.includes("cartStore.add"), 'add-to-cart action wired');
    assert.ok(comp.includes("useSyncExternalStore"), 'cart count subscribed via store');
    assert.ok(comp.includes("useSearchParams"), 'tenant context read from search params');
    assert.ok(comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    ok('real data wiring preserved (feed API, cart store, tenant param)');
  }

  // 4. Five states handled in UI
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
      assert.ok(comp.includes(`uiState === '${state}'`), `state ${state} rendered`);
    }
    assert.ok(comp.includes("useState<StorefrontUiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setUiState('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setUiState('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setUiState('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes('void load()'), 'retry/load action wired');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Key sections and route links (real routes only)
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const route of [
      '/catalog',
      '/search',
      '/cart',
      '/pdp/${product.slug}',
      '/recommendations',
      '/flash-sale',
      '/campaigns',
      '/share',
      '/wallet',
      '/preview/${product.id}',
      '/storefront',
    ]) {
      assert.ok(comp.includes(route), `missing route/link ${route}`);
    }
    assert.ok(comp.includes('สินค้าแนะนำสำหรับคุณ'), 'featured products section');
    assert.ok(comp.includes('แคมเปญ'), 'campaign section');
    assert.ok(comp.includes('หมวด'), 'category/quick links section');
    assert.ok(comp.includes('สำรวจเพิ่มเติม'), 'discovery rail');
    ok('key sections and real route links present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="storefront-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#storefront-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('aria-live="polite"') || comp.includes('role="status"'), 'live/status region');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    ok('a11y: one h1, main landmark, skip link, labels, status/alert');
  }

  // 7. CSS tokens, breakpoints, safe-area, 44px targets
  {
    const css = readFileSync(CSS, 'utf8');
    for (const marker of [
      'var(--primary-color',
      'var(--accent-color',
      'var(--font-tenant',
      'env(safe-area-inset-bottom',
      'env(safe-area-inset-top',
      'prefers-reduced-motion',
      'min-width: 1024px',
      'min-width: 1440px',
      'max-width: 390px',
      'min-height: 44px',
      '#070d1a',
    ]) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    ok('CSS has tokens, 3 breakpoints (390/1024/1440), safe-area, 44px targets');
  }

  // 8. No Tailwind / no icon libs / token-only styling
  {
    const comp = readFileSync(COMP, 'utf8');
    const page = readFileSync(PAGE, 'utf8');
    const css = readFileSync(CSS, 'utf8');
    const forbiddenImports = ['lucide-react', 'react-icons', '@heroicons', '@fortawesome', '@mui/icons', 'antd'];
    for (const dep of forbiddenImports) {
      assert.ok(!comp.includes(dep) && !page.includes(dep), `forbidden icon/ui dep ${dep}`);
    }
    // No Tailwind utility class usage (className="px-..." or "flex ..." patterns)
    assert.ok(!/className="[^"]*\b(px-|py-|pt-|pb-|pl-|pr-|mx-|my-|mt-|mb-|flex\s|grid\s|bg-|text-\[|rounded-|gap-\d|items-center|justify-between|space-x)/.test(comp), 'no Tailwind utility classes in component');
    assert.ok(!/className="[^"]*\b(px-|py-|flex\s|bg-|text-)/.test(page), 'no Tailwind utility classes in page');
    // No raw hex in TSX (except maybe none) - component should use CSS module/classes
    const compNoComments = comp.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const hexes = compNoComments.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    assert.equal(hexes.length, 0, `raw hex in component: ${hexes.join(', ')}`);
    // CSS module referenced
    assert.ok(comp.includes("from './storefront.module.css'"), 'component uses CSS module');
    assert.ok(css.includes('.page'), 'css defines page class');
    ok('no Tailwind, no icon libs, token-only component (CSS module)');
  }

  // 9. Zero new dependencies / allowed imports only
  {
    const comp = readFileSync(COMP, 'utf8');
    const imports = [...comp.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const dep of imports) {
      const allowed =
        dep.startsWith('.') ||
        dep === 'react' ||
        dep === 'next/link' ||
        dep === 'next/navigation' ||
        dep === '@repo/shared';
      assert.ok(allowed, `unexpected dependency/import: ${dep}`);
    }
    ok('zero new dependencies (only react, next, @repo/shared, local imports)');
  }

  console.log(`\nPhase166-storefront contracts: ${passed} groups passed`);
}

main();
