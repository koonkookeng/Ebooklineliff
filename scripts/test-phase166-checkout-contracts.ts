/**
 * SSOT Phase 166 — Sovereign Apex Web Checkout contracts.
 * Run: npx tsx scripts/test-phase166-checkout-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, step/summary/payment
 * markers, 3 breakpoints, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(web)/checkout/page.tsx';
const COMP = 'apps/frontend/components/checkout/checkout-screen.tsx';
const CSS = 'apps/frontend/components/checkout/checkout.module.css';
const PKG = 'apps/frontend/package.json';
const ROOT_PKG = 'package.json';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('checkout page, client island, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { CheckoutScreen }"), 'page imports CheckoutScreen');
    assert.ok(page.includes('<CheckoutScreen'), 'page mounts CheckoutScreen');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('fetchSmartCart'), 'page does not fetch directly');
    assert.ok(!page.includes('createSmartOrder'), 'page does not create order directly');
    ok('page.tsx is a thin server entry mounting checkout island');
  }

  // 3. Real backend wiring preserved (no fake data)
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("fetchSmartCart"), 'real cart fetch wired');
    assert.ok(comp.includes("createSmartOrder"), 'real order creation wired');
    assert.ok(comp.includes("from '../../lib/cart'"), 'uses cart lib');
    assert.ok(comp.includes("from '../../lib/checkout'"), 'uses checkout lib');
    assert.ok(comp.includes("useSearchParams"), 'reads tenant from search params');
    assert.ok(comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    assert.ok(comp.includes('PromptPayQRWidget'), 'real PromptPay QR widget mounted');
    assert.ok(comp.includes('orderId={order.orderId}'), 'orderId passed to QR widget');
    assert.ok(comp.includes('digitalItems'), 'real cart digital items rendered');
    assert.ok(comp.includes('physicalItems'), 'real cart physical items rendered');
    assert.ok(comp.includes('grandTotalAmount'), 'real grand total rendered');
    assert.ok(comp.includes('estimatedShippingFee'), 'real shipping fee rendered');
    assert.ok(!/mockCart|fakeOrder|dummy/i.test(comp), 'no fake/mock data markers');
    assert.ok(!/ inventedCV|inventedPV|CV\s*:|PV\s*:/.test(comp), 'no invented CV/PV');
    ok('real data wiring preserved (cart/checkout APIs, PromptPay, tenant param)');
  }

  // 4. Five states handled in UI
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("useState<UiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setUiState('IDLE')"), 'moves to IDLE');
    assert.ok(comp.includes("setUiState('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setUiState('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setUiState('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes("uiState === 'LIFF_INIT'"), 'LIFF_INIT rendered');
    assert.ok(comp.includes("uiState === 'SUCCESS'"), 'SUCCESS rendered');
    assert.ok(comp.includes("uiState === 'ERROR'"), 'ERROR rendered');
    assert.ok(comp.includes("uiState === 'LOADING'"), 'LOADING rendered');
    assert.ok(comp.includes('aria-busy'), 'busy state exposed');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Checkout step/summary/payment markers and Thai copy
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes('ขั้นตอนการชำระเงิน'), 'stepper label present');
    assert.ok(comp.includes('ตรวจสอบรายการ'), 'step 1 marker');
    assert.ok(comp.includes('ยืนยันและชำระเงิน'), 'step 2 marker');
    assert.ok(comp.includes('ปลดล็อกสิทธิ์'), 'step 3 marker');
    assert.ok(comp.includes('สรุปยอดชำระ'), 'summary section marker');
    assert.ok(comp.includes('รวมสุทธิ'), 'grand total marker');
    assert.ok(comp.includes('วิธีชำระเงิน'), 'payment method section marker');
    assert.ok(comp.includes('PromptPay QR'), 'PromptPay payment marker');
    assert.ok(comp.includes('ยืนยันการสั่งซื้อ'), 'confirm CTA Thai copy');
    assert.ok(comp.includes('กลับไปตะกร้า'), 'back to cart link');
    assert.ok(comp.includes('href="/cart"'), 'real /cart route link');
    assert.ok(comp.includes('href="/storefront"'), 'real /storefront route link');
    ok('checkout step/summary/payment markers and Thai copy present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="checkout-main"'), 'main id');
    assert.ok(comp.includes('href="#checkout-main"'), 'skip link');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    ok('a11y: one h1, main landmark, skip link, alert, labels');
  }

  // 7. CSS tokens, 3 breakpoints, safe-area, 44px targets
  {
    const css = readFileSync(CSS, 'utf8');
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `missing token ${token}`);
    }
    assert.ok(css.includes('#070d1a'), 'deep navy slate background present');
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area bottom inset present');
    assert.ok(css.includes('min-height: 44px') || css.includes('min-height: 48px'), '44px+ touch targets present');
    // 3 responsive breakpoints covering 1440/1024/390
    assert.ok(css.includes('max-width: 1024px'), '1024px breakpoint present');
    assert.ok(css.includes('max-width: 390px'), '390px breakpoint present');
    assert.ok(css.includes('min-width: 1440px') || css.includes('1440'), '1440 desktop marker present');
    const mediaCount = (css.match(/@media/g) ?? []).length;
    assert.ok(mediaCount >= 3, `expected >=3 @media rules, got ${mediaCount}`);
    ok('CSS uses tokens, has 3 breakpoints (1440/1024/390), safe-area, 44px targets');
  }

  // 8. No Tailwind / no icon libs in created files
  {
    const files = [PAGE, COMP, CSS];
    const tailwindPatterns = [
      /\bclassName="[^"]*(?:\bflex\b|\bgrid\b|\bp-\d|\bpx-\d|\bpy-\d|\bmt-\d|\bmb-\d|\btext-sm\b|\btext-lg\b|\bbg-|rounded-xl|shadow-)/,
      /@tailwind|tailwindcss/i,
    ];
    const iconLibPatterns = [
      /from ['"]react-icons/,
      /from ['"]@heroicons/,
      /from ['"]lucide-react/,
      /from ['"]@mui\/icons-material/,
    ];
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      for (const p of tailwindPatterns) {
        assert.ok(!p.test(src), `Tailwind pattern found in ${f}: ${p}`);
      }
      for (const p of iconLibPatterns) {
        assert.ok(!p.test(src), `icon lib found in ${f}: ${p}`);
      }
    }
    ok('no Tailwind utility classes and no icon libraries in checkout files');
  }

  // 9. Zero new deps (package.json unchanged in deps list shape is not directly checked;
  //    we assert no new checkout-only package imports and no package.json diff marker)
  {
    const comp = readFileSync(COMP, 'utf8');
    const page = readFileSync(PAGE, 'utf8');
    const all = comp + '\n' + page;
    // allowed imports are react/next/shared/local
    const importLines = all.match(/from\s+['"][^'"]+['"]/g) ?? [];
    for (const imp of importLines) {
      const mod = imp.match(/from\s+['"]([^'"]+)['"]/)?.[1] ?? '';
      const allowed =
        mod === 'react' ||
        mod === 'next/navigation' ||
        mod.startsWith('./') ||
        mod.startsWith('../') ||
        mod.startsWith('@repo/');
      assert.ok(allowed, `unexpected import (possible new dep): ${mod}`);
    }
    // package.json should not have been modified by this task; sanity check it still parses
    const pkg = JSON.parse(readFileSync(PKG, 'utf8'));
    assert.ok(pkg.name, 'frontend package.json parses');
    const rootPkg = JSON.parse(readFileSync(ROOT_PKG, 'utf8'));
    assert.ok(rootPkg.name || rootPkg.private !== undefined, 'root package.json parses');
    ok('zero new deps (imports limited to react/next/shared/local)');
  }

  console.log(`\nPASS ${passed} groups`);
}

main();
