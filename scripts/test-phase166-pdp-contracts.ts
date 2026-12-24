/**
 * SSOT Phase 166 — Sovereign Apex PDP contracts.
 * Run: npx tsx scripts/test-phase166-pdp-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, product/price/cta sections,
 * 3 breakpoints, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/pdp/[slug]/page.tsx';
const COMP = 'apps/frontend/components/pdp/ProductDetailPage.tsx';
const CSS = 'apps/frontend/components/pdp/pdp.module.css';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('pdp page, component, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { ProductDetailPage }"), 'page imports ProductDetailPage');
    assert.ok(page.includes('<ProductDetailPage'), 'page mounts ProductDetailPage');
    assert.ok(page.includes('BottomTabNav'), 'page keeps BottomTabNav wiring');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('fetchProductDetail'), 'page does not fetch directly (thin entry)');
    assert.ok(page.includes('uiState="LIFF_INIT"'), 'page has LIFF_INIT fallback state');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes('fetchProductDetail'), 'real product detail fetch wired');
    assert.ok(comp.includes("from '../../lib/storefront'"), 'uses storefront lib');
    assert.ok(comp.includes('cartStore'), 'cart store wired');
    assert.ok(comp.includes('cartStore.add'), 'add-to-cart action wired');
    assert.ok(comp.includes('useSyncExternalStore'), 'cart count subscribed via store');
    assert.ok(comp.includes('useParams'), 'slug read from route params');
    assert.ok(comp.includes('useSearchParams'), 'tenant context read from search params');
    assert.ok(comp.includes("search?.get('tenant')") || comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    assert.ok(comp.includes('effectivePrice(product)'), 'price uses shared effectivePrice');
    ok('real data wiring preserved (product fetch, cart store, tenant param)');
  }

  // 4. Five states handled in UI
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("useState<PdpUiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setUiState('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setUiState('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setUiState('ERROR')"), 'moves to ERROR');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`uiState === '${state}'`), `state ${state} rendered`);
    }
    assert.ok(comp.includes('void load()'), 'retry/load action wired');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Product / price / CTA sections
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes('data-testid="pdp-media-gallery"'), 'media gallery section');
    assert.ok(comp.includes('data-testid="pdp-buy-box"'), 'buy box section');
    assert.ok(comp.includes('data-testid="pdp-price"'), 'price section');
    assert.ok(comp.includes('data-testid="pdp-cta"'), 'cta section');
    assert.ok(comp.includes('product.title'), 'product title rendered');
    assert.ok(comp.includes('product.coverImageUrl'), 'product image rendered');
    assert.ok(comp.includes('effectivePrice(product)'), 'effective price rendered');
    assert.ok(comp.includes('ซื้อทันที'), 'buy now CTA');
    assert.ok(comp.includes('เพิ่มลงตะกร้า'), 'add to cart CTA');
    assert.ok(comp.includes('pdp-title'), 'title id present');
    ok('product/price/cta sections present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="pdp-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#pdp-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="alert"') || comp.includes('role="status"'), 'live/status region');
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
    assert.ok(!/className="[^"]*\b(px-|py-|pt-|pb-|pl-|pr-|mx-|my-|mt-|mb-|flex\s|grid\s|bg-|text-\[|rounded-|gap-\d|items-center|justify-between|space-x)/.test(comp), 'no Tailwind utility classes in component');
    assert.ok(!/className="[^"]*\b(px-|py-|flex\s|bg-|text-)/.test(page), 'no Tailwind utility classes in page');
    const compNoComments = comp.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const hexes = compNoComments.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    assert.equal(hexes.length, 0, `raw hex in component: ${hexes.join(', ')}`);
    assert.ok(comp.includes("from './pdp.module.css'"), 'component uses CSS module');
    assert.ok(css.includes('.pdp'), 'css defines page class');
    ok('no Tailwind, no icon libs, token-only component (CSS module)');
  }

  // 9. Zero new dependencies
  {
    const comp = readFileSync(COMP, 'utf8');
    const imports = [...comp.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const dep of imports) {
      const allowed =
        dep.startsWith('.') ||
        dep === 'react' ||
        dep.startsWith('react/') ||
        dep === 'next/link' ||
        dep === 'next/navigation' ||
        dep === '@repo/shared';
      assert.ok(allowed, `unexpected dependency/import: ${dep}`);
    }
    ok('zero new dependencies (only react, next, @repo/shared, local imports)');
  }

  // 10. Real route links only
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const route of ['/storefront', '/catalog', '/cart', '/checkout', '/share', '/recommendations', '/consent', '/support', '/dispute']) {
      assert.ok(comp.includes(route), `missing route ${route}`);
    }
    ok('real route links present');
  }

  console.log(`\nPhase166-pdp contracts: ${passed} groups passed`);
}

main();
