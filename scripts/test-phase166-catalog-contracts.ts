/**
 * SSOT Phase 166 — Sovereign Apex Catalog contracts.
 * Run: npx tsx scripts/test-phase166-catalog-contracts.ts
 * Covers: thin server page, client island wiring, filters/grid/listing markers,
 * 3 breakpoints, 5 states, real data wiring markers, token-only styling,
 * no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/catalog/page.tsx';
const COMP = 'apps/frontend/components/catalog/CatalogHome.tsx';
const CSS = 'apps/frontend/components/catalog/catalog.module.css';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('catalog page, component, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { CatalogHome }"), 'page imports CatalogHome');
    assert.ok(page.includes('<CatalogHome'), 'page mounts CatalogHome');
    assert.ok(page.includes('BottomTabNav'), 'page keeps BottomTabNav wiring');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('fetchCatalogSearch'), 'page does not fetch directly (thin entry)');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes('fetchCatalogSearch'), 'real catalog search fetch wired');
    assert.ok(comp.includes("from '../../lib/product-search'"), 'uses product-search lib');
    assert.ok(comp.includes('FacetedFilterDrawer'), 'faceted filter drawer wired');
    assert.ok(comp.includes('PredictiveSearchBar'), 'predictive search bar wired');
    assert.ok(comp.includes('EmptyState, ErrorState, Input, Skeleton'), 'UI primitives wired');
    assert.ok(comp.includes('useSearchParams'), 'tenant context read from search params');
    assert.ok(comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    assert.ok(comp.includes('cartStore'), 'cart store wired');
    ok('real data wiring preserved (search API, filters, tenant param, cart)');
  }

  // 4. Five states handled in UI
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
      assert.ok(comp.includes(`ui === '${state}'`), `state ${state} rendered`);
    }
    assert.ok(comp.includes("useState<CatalogUiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setUi('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setUi('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setUi('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes('void run('), 'retry/load action wired');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Filters / grid / listing markers
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes('FacetedFilterDrawer'), 'filter drawer marker present');
    assert.ok(comp.includes('filterChips') || comp.includes('ตัวกรอง'), 'filter marker present');
    assert.ok(comp.includes('productGrid'), 'grid marker present');
    assert.ok(comp.includes('productList'), 'list marker present');
    assert.ok(comp.includes('CatalogCard'), 'listing card marker present');
    assert.ok(comp.includes('/pdp/${item.slug}'), 'listing links to pdp');
    assert.ok(comp.includes('view === \'grid\''), 'grid view toggle present');
    assert.ok(comp.includes('view === \'list\''), 'list view toggle present');
    ok('filters/grid/listing markers present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="catalog-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#catalog-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    assert.ok(comp.includes('aria-live="polite"') || comp.includes('role="status"'), 'live/status region');
    ok('a11y: one h1, main landmark, skip link, labels, status/alert');
  }

  // 7. Real route links
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const route of ['/catalog', '/search', '/cart', '/storefront', '/share', '/preview/', '/pdp']) {
      assert.ok(comp.includes(route), `missing route/link ${route}`);
    }
    ok('real route links present');
  }

  // 8. CSS tokens, breakpoints, safe-area, 44px targets
  {
    const css = readFileSync(CSS, 'utf8');
    for (const marker of [
      'var(--primary-color',
      'var(--accent-color',
      'var(--font-tenant',
      'env(safe-area-inset-bottom',
      'env(safe-area-inset-top',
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

  // 9. No Tailwind / no icon libs / token-only styling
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
    assert.ok(comp.includes("from './catalog.module.css'"), 'component uses CSS module');
    ok('no Tailwind, no icon libs, token-only component (CSS module)');
  }

  // 10. Zero new dependencies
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

  console.log(`\nPhase166-catalog contracts: ${passed} groups passed`);
}

main();
