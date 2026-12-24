/**
 * SSOT Phase 166 — Sovereign Apex Search contracts.
 * Run: npx tsx scripts/test-phase166-search-contracts.ts
 * Covers: thin server page, client island wiring, search input/results/empty states,
 * 3 breakpoints in CSS, 5 states, real data wiring markers, token-only styling,
 * no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/search/page.tsx';
const COMP = 'apps/frontend/components/search/SearchExperience.tsx';
const CSS = 'apps/frontend/components/search/search.module.css';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('search page, component, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { SearchExperience }"), 'page imports SearchExperience');
    assert.ok(page.includes('<SearchExperience'), 'page mounts SearchExperience');
    assert.ok(page.includes('BottomTabNav'), 'page keeps BottomTabNav wiring');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('fetchCatalogSearch'), 'page does not fetch directly (thin entry)');
    assert.ok(!page.includes('useState'), 'page has no client state');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("fetchCatalogSearch"), 'real catalog search fetch wired');
    assert.ok(comp.includes("from '../../lib/product-search'"), 'uses product-search lib');
    assert.ok(comp.includes("SemanticSearchInput"), 'semantic search wiring preserved');
    assert.ok(comp.includes("cartStore"), 'cart store wired');
    assert.ok(comp.includes("cartStore.add"), 'add-to-cart action wired');
    assert.ok(comp.includes("useSyncExternalStore"), 'cart count subscribed via store');
    assert.ok(comp.includes("useSearchParams"), 'tenant/query context read from search params');
    assert.ok(comp.includes("useRouter"), 'router available for URL sync');
    assert.ok(comp.includes("router.replace"), 'URL query sync wired');
    ok('real data wiring preserved (catalog search, semantic search, cart, URL sync)');
  }

  // 4. Five states handled in UI
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
      assert.ok(comp.includes(`ui === '${state}'`), `state ${state} rendered`);
    }
    assert.ok(comp.includes("useState<SearchUiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setUi('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setUi('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setUi('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes('retry'), 'retry action wired');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Search input / results / empty states
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes('type="search"'), 'search input present');
    assert.ok(comp.includes('aria-label="ช่องค้นหา"'), 'search input labeled');
    assert.ok(comp.includes('role="search"'), 'search form role');
    assert.ok(comp.includes('ผลการค้นหา'), 'results section present');
    assert.ok(comp.includes('ไม่พบผลลัพธ์ที่ตรงกับคำค้นหา'), 'empty state present');
    assert.ok(comp.includes('คำค้นหายอดนิยม'), 'trending/zero-query state present');
    assert.ok(comp.includes('ประวัติการค้นหา'), 'search history state present');
    assert.ok(comp.includes('ลองใหม่'), 'error retry action present');
    assert.ok(comp.includes('SkeletonGrid'.replace('SkeletonGrid', 'skeletonGrid')) || comp.includes('skeletonGrid'), 'loading skeleton present');
    ok('search input, results, empty/loading/error states present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="search-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#search-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    assert.ok(comp.includes('role="status"'), 'status region');
    ok('a11y: one h1, main landmark, skip link, labels, status/alert');
  }

  // 7. Key sections and real route links
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const route of [
      '/catalog',
      '/search',
      '/cart',
      '/pdp/${product.slug}',
      '/preview/${product.id}',
      '/share?productId=${product.id}',
      '/recommendations',
      '/flash-sale',
      '/campaigns',
      '/wallet',
      '/storefront',
    ]) {
      assert.ok(comp.includes(route), `missing route/link ${route}`);
    }
    assert.ok(comp.includes('ทางลัด'), 'discovery shortcuts present');
    assert.ok(comp.includes('ตัวกรองจากผลลัพธ์') || comp.includes('facet'), 'facet markers present');
    ok('key sections and real route links present');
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
    assert.ok(comp.includes("from './search.module.css'"), 'component uses CSS module');
    assert.ok(css.includes('.page'), 'css defines page class');
    ok('no Tailwind, no icon libs, token-only component (CSS module)');
  }

  // 10. Zero new dependencies / allowed imports only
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

  console.log(`\nPhase166-search contracts: ${passed} groups passed`);
}

main();
