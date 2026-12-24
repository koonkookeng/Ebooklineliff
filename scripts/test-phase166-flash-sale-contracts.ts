/**
 * SSOT Phase 166 — Sovereign Apex Flash Sale contracts.
 * Run: npx tsx scripts/test-phase166-flash-sale-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, countdown/round/filter/grid/CTA,
 * 3 breakpoints, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/flash-sale/page.tsx';
const COMP = 'apps/frontend/components/flash-sale/FlashSaleHub.tsx';
const CSS = 'apps/frontend/components/flash-sale/flash-sale.module.css';
const HOOK = 'apps/frontend/hooks/useFlashSale.ts';
const CLIENT = 'apps/frontend/lib/flash-sale/flash-client.ts';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS, HOOK, CLIENT]) assert.ok(existsSync(f), `missing ${f}`);
    ok('flash-sale page, component, CSS module, hook, and client exist');
  }

  // 2. Thin server entry mounts the component
  {
    const page = read(PAGE);
    assert.ok(page.includes('FlashSaleHub'), 'page mounts FlashSaleHub');
    assert.ok(page.includes("from '@/components/flash-sale/FlashSaleHub'"), 'page imports client island');
    assert.ok(page.includes('BottomTabNav'), 'page keeps BottomTabNav wiring');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('useFlashSale'), 'page does not fetch directly');
    assert.ok(!page.includes('fetch('), 'page does not fetch directly');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved
  {
    const comp = read(COMP);
    const hook = read(HOOK);
    const client = read(CLIENT);
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes('useFlashSale'), 'component uses real flash-sale hook');
    assert.ok(comp.includes('flashApi'), 'flash client wiring referenced');
    assert.ok(hook.includes("flashApi(slug).campaign()"), 'hook loads real campaign');
    assert.ok(hook.includes("flashApi(slug).reserve"), 'hook reserves via real API');
    assert.ok(client.includes('/api/v1/flash-sale/campaign'), 'client calls real campaign endpoint');
    assert.ok(client.includes('/api/v1/flash-sale/reserve'), 'client calls real reserve endpoint');
    assert.ok(comp.includes('CountdownTimer'), 'server-synced countdown component used');
    assert.ok(comp.includes('cartStore'), 'cart store wired');
    assert.ok(comp.includes('useSyncExternalStore'), 'cart count subscribed via store');
    assert.ok(comp.includes("useSearchParams"), 'tenant context read from search params');
    assert.ok(comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    ok('real data wiring preserved (flash API, countdown, cart store, tenant param)');
  }

  // 4. Five states handled in UI
  {
    const comp = read(COMP);
    const hook = read(HOOK);
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(hook.includes(`'${state}'`), `hook has state ${state}`);
      assert.ok(comp.includes(state), `component references state ${state}`);
    }
    assert.ok(comp.includes("status === 'LIFF_INIT'"), 'LIFF_INIT rendered');
    assert.ok(comp.includes("status === 'LOADING'"), 'LOADING rendered');
    assert.ok(comp.includes("status === 'ERROR'"), 'ERROR rendered');
    assert.ok(comp.includes("status === 'SUCCESS'"), 'SUCCESS rendered');
    assert.ok(comp.includes('void retry()'), 'retry action wired');
    assert.ok(comp.includes('void load()') || comp.includes('retry()'), 'load/retry action wired');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Countdown / round / filter / grid / CTA markers
  {
    const comp = read(COMP);
    // countdown
    for (const marker of ['CountdownTimer', 'targetEndTime', 'serverCurrentTime', 'countdownBlock', 'Server-Synced']) {
      assert.ok(comp.includes(marker), `missing countdown marker ${marker}`);
    }
    // round switcher
    for (const marker of ['roundTabs', 'กำลังเปิดขาย', 'กำลังจะเริ่ม', 'สิ้นสุดแล้ว', 'Session Switcher']) {
      assert.ok(comp.includes(marker), `missing round marker ${marker}`);
    }
    // filter
    for (const marker of ['filterPills', 'E-Book', 'Course', 'Creator Bundle', 'Physical/Hybrid']) {
      assert.ok(comp.includes(marker), `missing filter marker ${marker}`);
    }
    // grid
    for (const marker of ['styles.grid', 'data-testid="flash-card"', 'flash-grid-title', 'Main Flash Sale Grid']) {
      assert.ok(comp.includes(marker), `missing grid marker ${marker}`);
    }
    // CTA
    for (const marker of ['จองสิทธิ์', 'ซื้อทันที', 'ดูรายละเอียด', 'ดูตัวอย่าง', 'แชร์']) {
      assert.ok(comp.includes(marker), `missing CTA marker ${marker}`);
    }
    ok('countdown/round/filter/grid/CTA markers present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = read(COMP);
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="flash-sale-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#flash-sale-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="alert"') || comp.includes('role="status"'), 'status/alert region');
    assert.ok(comp.includes('aria-live="polite"'), 'live region');
    ok('a11y: one h1, main landmark, skip link, labels, status/alert');
  }

  // 7. Real route links (no invented routes)
  {
    const comp = read(COMP);
    for (const route of ['/storefront', '/campaigns', '/catalog', '/search', '/cart', '/share', '/support', '/pdp/', '/preview/', '/checkout']) {
      assert.ok(comp.includes(route), `missing route ${route}`);
    }
    ok('real route links present');
  }

  // 8. CSS tokens, breakpoints, safe-area, 44px targets
  {
    const css = read(CSS);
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
      assert.ok(css.includes(marker), `missing CSS marker ${marker}`);
    }
    ok('CSS has tokens, safe-area, 3 breakpoints (390/1024/1440), 44px targets');
  }

  // 9. No Tailwind / no icon libs / token-only styling
  {
    const comp = read(COMP);
    const page = read(PAGE);
    const css = read(CSS);
    const forbiddenImports = ['lucide-react', 'react-icons', '@heroicons', '@fortawesome', '@mui/icons', 'antd'];
    for (const dep of forbiddenImports) {
      assert.ok(!comp.includes(dep) && !page.includes(dep), `forbidden icon/ui dep ${dep}`);
    }
    assert.ok(!/className="[^"]*\b(px-|py-|pt-|pb-|pl-|pr-|mx-|my-|mt-|mb-|flex\s|grid\s|bg-|text-\[|rounded-|gap-\d|items-center|justify-between|space-x)/.test(comp), 'no Tailwind utility classes in component');
    assert.ok(!/className="[^"]*\b(px-|py-|flex\s|bg-|text-)/.test(page), 'no Tailwind utility classes in page');
    const compNoComments = comp.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const hexes = compNoComments.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    assert.equal(hexes.length, 0, `raw hex in component: ${hexes.join(', ')}`);
    assert.ok(comp.includes("from './flash-sale.module.css'"), 'component uses CSS module');
    assert.ok(css.includes('.page'), 'css defines page class');
    ok('no Tailwind, no icon libs, token-only component (CSS module)');
  }

  // 10. No invented CV/PV or fake data
  {
    const comp = read(COMP);
    const hook = read(HOOK);
    assert.ok(!/\bCV\b/.test(comp), 'no invented CV');
    assert.ok(!/\bPV\b/.test(comp), 'no invented PV');
    assert.ok(!comp.includes('mock'), 'no mock data');
    assert.ok(!comp.includes('FAKE'), 'no fake data');
    assert.ok(hook.includes('flashApi'), 'hook uses real flash client');
    ok('no invented CV/PV or fake data markers');
  }

  // 11. Zero new dependencies
  {
    const comp = read(COMP);
    const imports = [...comp.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const dep of imports) {
      const allowed =
        dep.startsWith('.') ||
        dep === 'react' ||
        dep === 'next/link' ||
        dep === 'next/navigation' ||
        dep === '@/hooks/useFlashSale' ||
        dep === '@/stores/useCartStore';
      assert.ok(allowed, `unexpected dependency/import: ${dep}`);
    }
    const pkg = JSON.parse(read('apps/frontend/package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    for (const forbidden of ['swr', 'react-query', '@tanstack/react-query', 'axios', 'lucide-react', 'react-icons', 'framer-motion']) {
      assert.ok(!(forbidden in allDeps), `forbidden/new dep ${forbidden} should not exist`);
    }
    ok('zero new dependencies (only react, next, local imports)');
  }

  console.log(`\nPhase166-flash-sale contracts: ${passed} groups passed`);
}

main();
