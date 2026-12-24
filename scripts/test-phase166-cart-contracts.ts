/**
 * SSOT Phase 166 — /cart (Sovereign Apex Cart & Checkout Handoff) contracts.
 * Run: npx tsx scripts/test-phase166-cart-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, line items/summary/CTA,
 * 3 breakpoints, real data wiring, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/cart/page.tsx';
const COMP = 'apps/frontend/components/cart/CartPageClient.tsx';
const CSS = 'apps/frontend/components/cart/cart.module.css';
const STORE = 'apps/frontend/stores/useCartStore.ts';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS, STORE]) assert.ok(existsSync(f), `missing ${f}`);
    ok('cart page, client component, CSS module, and store exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { CartPageClient }"), 'page imports CartPageClient');
    assert.ok(page.includes('<CartPageClient'), 'page mounts CartPageClient');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes("useCartStore"), 'page does not wire store directly (thin entry)');
    assert.ok(!page.includes('fetch('), 'page does not fetch directly');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved (no fake data)
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("useCartStore"), 'uses cart store hook');
    assert.ok(comp.includes("cartStore"), 'uses cartStore actions');
    assert.ok(comp.includes('cartStore.hydrate()'), 'hydrates cart store');
    assert.ok(comp.includes('cartStore.refresh(shippingAddressId)'), 'refreshes cart from server with shippingAddressId');
    assert.ok(comp.includes('store.updateQty'), 'qty update wired to store');
    assert.ok(comp.includes('store.remove'), 'remove wired to store');
    assert.ok(comp.includes("useSearchParams"), 'reads search params');
    assert.ok(comp.includes("params.get('shippingAddressId')"), 'preserves shippingAddressId handoff');
    assert.ok(comp.includes("window.location.href = '/checkout'"), 'checkout handoff wired to /checkout');
    assert.ok(!comp.includes('mock'), 'no mock data');
    assert.ok(!comp.includes('FAKE'), 'no fake data');
    const store = readFileSync(STORE, 'utf8');
    assert.ok(store.includes("/api/cart"), 'store uses real /api/cart endpoint');
    ok('real data wiring preserved (store hydrate/refresh/mutate, checkout handoff)');
  }

  // 4. Five states handled in UI
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("uiState === 'LIFF_INIT'"), 'LIFF_INIT rendered/checked');
    assert.ok(comp.includes("uiState === 'LOADING'"), 'LOADING rendered/checked');
    assert.ok(comp.includes("uiState === 'ERROR'"), 'ERROR rendered/checked');
    assert.ok(comp.includes("uiState === 'IDLE'"), 'IDLE rendered/checked');
    assert.ok(comp.includes("uiState === 'SUCCESS'"), 'SUCCESS rendered/checked');
    assert.ok(comp.includes('showEmptyState'), 'IDLE/SUCCESS empty path handled');
    assert.ok(comp.includes('showInitialSkeleton'), 'initial loading skeleton gate present');
    assert.ok(comp.includes('aria-busy'), 'loading skeleton marked aria-busy');
    assert.ok(comp.includes('role="alert"'), 'error uses alert role');
    assert.ok(comp.includes('ลองใหม่'), 'error retry CTA present');
    assert.ok(comp.includes('ตะกร้าของคุณยังว่างอยู่'), 'IDLE empty state copy present');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Line items / summary / checkout CTA markers
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const marker of [
      'สินค้าดิจิทัล',
      'สินค้าเล่มจริง / พัสดุ',
      'สรุปยอดจากระบบ',
      'ดำเนินการชำระเงิน',
      'ราคารวมสุทธิ',
      'ยอดรวมสินค้าดิจิทัล',
      'ยอดรวมสินค้าจริง',
      'ค่าจัดส่งโดยประมาณ',
      'ส่วนลด (จากระบบ)',
      'เพิ่มจำนวน',
      'ลดจำนวน',
      'นำออกจากตะกร้า',
      'digitalItems.map',
      'physicalItems.map',
      'grandTotalAmount',
      'requiresShippingAddress',
    ]) {
      assert.ok(comp.includes(marker), `missing marker: ${marker}`);
    }
    assert.ok(comp.includes('href="/storefront"'), 'back to storefront link');
    assert.ok(comp.includes('href="/catalog"'), 'catalog link present');
    ok('line items, grouped sections, summary, and checkout CTA markers present');
  }

  // 6. 3 breakpoints in CSS (1440/1024/390)
  {
    const css = readFileSync(CSS, 'utf8');
    assert.ok(css.includes('1440'), 'desktop 1440 reference present');
    assert.ok(css.includes('@media (max-width: 1024px)'), 'tablet 1024 breakpoint present');
    assert.ok(css.includes('@media (max-width: 390px)'), 'mobile 390 breakpoint present');
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area inset honored');
    assert.ok(css.includes('min-height: 44px') || css.includes('min-height: 48px'), '44px+ touch targets present');
    ok('3 breakpoints (1440/1024/390) + safe-area + touch targets in CSS');
  }

  // 7. Token-only styling and no Tailwind/icon libs
  {
    const css = readFileSync(CSS, 'utf8');
    const comp = readFileSync(COMP, 'utf8');
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `missing token ${token}`);
    }
    assert.ok(css.includes('#070d1a'), 'deep navy slate base present');
    assert.ok(!css.includes('@tailwind'), 'no tailwind directive in CSS');
    assert.ok(!css.includes('@apply'), 'no @apply in CSS');
    for (const bad of ['@tailwind', 'lucide-react', '@heroicons', 'react-icons', 'fontawesome']) {
      assert.ok(!comp.includes(bad), `forbidden: ${bad}`);
      assert.ok(!css.includes(bad), `forbidden in css: ${bad}`);
    }
    assert.ok(!comp.includes('className="flex ') && !comp.includes('className="grid '), 'no tailwind utility class strings');
    // inline SVG only (component contains <svg)
    assert.ok(comp.includes('<svg'), 'uses inline SVG');
    assert.ok(!comp.includes('<img') || comp.includes('coverImageUrl'), 'img only for product cover data');
    ok('token-only styling, inline SVG, no Tailwind/icon libs');
  }

  // 8. Real routes only / no invented CV-PV
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const route of ['/checkout', '/storefront', '/catalog', '/recommendations', '/flash-sale', '/consent', '/support']) {
      assert.ok(comp.includes(`href="${route}"`) || comp.includes(`'${route}'`), `real route ${route} present`);
    }
    assert.ok(!/\bCV\b/.test(comp) && !/\bPV\b/.test(comp), 'no invented CV/PV');
    assert.ok(!comp.includes('binary_placements'), 'no binary placement leakage');
    ok('real existing routes only; no invented CV/PV');
  }

  // 9. Zero new deps (package.json unchanged by this task — sanity check imports)
  {
    const comp = readFileSync(COMP, 'utf8');
    const imports = [...comp.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    for (const imp of imports) {
      const allowed = imp.startsWith('react') || imp.startsWith('next/') || imp.startsWith('@repo/') || imp.startsWith('../../') || imp.startsWith('../') || imp.startsWith('./');
      assert.ok(allowed, `unexpected import (possible new dep): ${imp}`);
    }
    ok('imports are local/react/next/shared only (zero new deps)');
  }

  console.log(`\nPASS ${passed} checks`);
}

main();
