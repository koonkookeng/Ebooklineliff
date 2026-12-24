/**
 * SSOT Phase 166 — Sovereign Apex /checkout/payment contracts.
 * Run: npx tsx scripts/test-phase166-checkout-payment-contracts.ts
 * Covers: thin server page, client island wiring, payment method/summary/confirm markers,
 * 3 breakpoints, 5 states, real data wiring, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/checkout/payment/page.tsx';
const CLIENT = 'apps/frontend/app/(liff)/checkout/payment/payment-client.tsx';
const CSS = 'apps/frontend/app/(liff)/checkout/payment/payment.module.css';
const PKG = 'apps/frontend/package.json';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, CLIENT, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('checkout payment page, client island, and CSS module exist');
  }

  const page = readFileSync(PAGE, 'utf8');
  const client = readFileSync(CLIENT, 'utf8');
  const css = readFileSync(CSS, 'utf8');

  // 2. Thin server entry mounts client island
  {
    assert.ok(page.includes("import { PaymentClient } from './payment-client'"), 'page imports PaymentClient');
    assert.ok(page.includes('<PaymentClient'), 'page mounts PaymentClient');
    assert.ok(page.includes('await searchParams'), 'page reads searchParams on server');
    assert.ok(page.includes('orderId='), 'passes orderId');
    assert.ok(page.includes('tenantId='), 'passes tenantId');
    assert.ok(page.includes('amount='), 'passes amount');
    assert.ok(!page.includes("'use client'"), 'page is a server component (no use client)');
    assert.ok(!page.includes('generateDynamicQR'), 'page does not fetch QR directly');
    assert.ok(!page.includes('useSlipVerification'), 'page does not verify slips directly');
    ok('page.tsx is a thin server entry mounting payment client island');
  }

  // 3. Real backend wiring preserved (no fake data)
  {
    assert.ok(client.startsWith("'use client'"), 'client island is a client component');
    assert.ok(client.includes("from '../../../../lib/checkout'"), 'imports real checkout lib');
    assert.ok(client.includes('generateDynamicQR'), 'real generateDynamicQR wired');
    assert.ok(client.includes('regenerateDynamicQR'), 'real regenerateDynamicQR wired');
    assert.ok(client.includes('getPromptPayQRStatus'), 'real getPromptPayQRStatus wired');
    assert.ok(client.includes("from '../../../../hooks/useSlipVerification'"), 'imports real slip verification hook');
    assert.ok(client.includes('useSlipVerification'), 'uses useSlipVerification hook');
    assert.ok(client.includes('verifySlip(orderId, file, tenantId)'), 'calls real verifySlip(orderId,file,tenantId)');
    assert.ok(client.includes("from 'react-qr-code'"), 'uses existing react-qr-code dep for QR rendering');
    assert.ok(client.includes('<QRCode'), 'renders QR code');
    assert.ok(!/mockPayment|fakeOrder|dummyQr|FAKE_|MOCK_/i.test(client), 'no fake/mock data markers');
    ok('real data wiring preserved (checkout lib QR lifecycle + useSlipVerification + QR render)');
  }

  // 4. Five mandatory states
  {
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(client.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(client.includes("data-page-state={pageState}"), 'page exposes state via data attribute');
    assert.ok(client.includes("data-testid=\"payment-page-state\""), 'page-state marker present');
    assert.ok(client.includes("useState<UiState>(orderId ? 'LIFF_INIT' : 'ERROR')"), 'starts LIFF_INIT or ERROR when missing order');
    assert.ok(client.includes("setPageState('IDLE')"), 'moves to IDLE');
    assert.ok(client.includes("setPageState('LOADING')"), 'moves to LOADING');
    assert.ok(client.includes("setPageState('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(client.includes("setPageState('ERROR')"), 'moves to ERROR');
    assert.ok(client.includes("aria-busy={pageState === 'LIFF_INIT'}") || client.includes("aria-busy="), 'busy state exposed');
    assert.ok(client.includes('role="alert"'), 'errors announced');
    assert.ok(client.includes('role="status"'), 'status announced');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Payment method / summary / confirm markers
  {
    assert.ok(client.includes('สรุปรายการชำระเงิน'), 'summary heading present');
    assert.ok(client.includes('data-testid="payment-summary"'), 'summary marker');
    assert.ok(client.includes('PromptPay'), 'payment method present');
    assert.ok(client.includes('data-testid="payment-method"'), 'payment method marker');
    assert.ok(client.includes('data-testid="payment-order-id"'), 'order id marker');
    assert.ok(client.includes('data-testid="payment-amount"'), 'amount marker');
    assert.ok(client.includes('data-testid="payment-ref"'), 'ref marker');
    assert.ok(client.includes('data-testid="payment-confirm-upload"'), 'confirm/upload action marker');
    assert.ok(client.includes('เลือกสลิปเพื่อยืนยัน'), 'confirm CTA label');
    assert.ok(client.includes('อัปโหลดสลิปเพื่อยืนยันการชำระเงิน'), 'upload confirm section');
    assert.ok(client.includes('data-testid="payment-slip-input"'), 'slip input marker');
    assert.ok(client.includes('data-testid="payment-copy-amount"'), 'copy amount action');
    assert.ok(client.includes('data-testid="payment-copy-ref"'), 'copy ref action');
    assert.ok(client.includes('data-testid="payment-regenerate"') || client.includes('สร้าง QR Code ใหม่'), 'regenerate QR action');
    ok('payment method, summary, and confirm markers present');
  }

  // 6. Real routes / navigation
  {
    assert.ok(client.includes('href="/checkout"'), 'links back to checkout');
    assert.ok(client.includes('href="/orders"'), 'links to orders');
    assert.ok(client.includes('href="/support"'), 'links to support');
    assert.ok(client.includes("router.push('/library')"), 'success navigates to library');
    assert.ok(client.includes('href="/library"'), 'success link to library');
    assert.ok(client.includes('/receipt/'), 'receipt link present');
    ok('real route links/navigation present (checkout/orders/support/library/receipt)');
  }

  // 7. A11y and landmarks
  {
    assert.equal((client.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(client.includes('<main'), 'main landmark');
    assert.ok(client.includes('id="payment-main"'), 'main id');
    assert.ok(client.includes('href="#payment-main"'), 'skip link');
    assert.ok(client.includes('aria-label="เส้นทางนำทาง"'), 'breadcrumb nav label');
    ok('a11y: one h1, main landmark, skip link, breadcrumb label');
  }

  // 8. CSS tokens, 3 breakpoints, safe-area, 44px targets
  {
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `missing token ${token}`);
    }
    assert.ok(css.includes('#070d1a'), 'deep navy slate background present');
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area bottom inset present');
    assert.ok(css.includes('env(safe-area-inset-top'), 'safe-area top inset present');
    assert.ok(css.includes('min-height: 44px'), '44px touch targets present');
    assert.ok(css.includes('max-width: 1024px'), '1024px breakpoint present');
    assert.ok(css.includes('max-width: 390px'), '390px breakpoint present');
    assert.ok(css.includes('min-width: 1440px'), '1440px breakpoint present');
    const mediaCount = (css.match(/@media/g) ?? []).length;
    assert.ok(mediaCount >= 3, `expected >=3 @media rules, got ${mediaCount}`);
    ok('CSS uses tokens, has 3 breakpoints (1440/1024/390), safe-area, 44px targets');
  }

  // 9. No Tailwind / no icon libs in created files
  {
    const files: Array<[string, string]> = [[PAGE, page], [CLIENT, client], [CSS, css]];
    const tailwindPatterns = [
      /\bclassName="[^"]*(?:\bflex\b|\bgrid\b|\bp-\d|\bpx-\d|\bpy-\d|\bmt-\d|\bmb-\d|\btext-sm\b|\btext-lg\b|\bbg-white\b|\brounded-xl\b|\bshadow-)/,
      /@tailwind|tailwindcss/i,
    ];
    const iconLibPatterns = [
      /from ['"]react-icons/,
      /from ['"]@heroicons/,
      /from ['"]lucide-react/,
      /from ['"]@mui\/icons-material/,
    ];
    for (const [f, src] of files) {
      for (const p of tailwindPatterns) {
        assert.ok(!p.test(src), `Tailwind pattern found in ${f}: ${p}`);
      }
      for (const p of iconLibPatterns) {
        assert.ok(!p.test(src), `icon lib found in ${f}: ${p}`);
      }
    }
    ok('no Tailwind utility classes and no icon libraries in payment files');
  }

  // 10. Zero new deps (imports limited to react/next/shared/local + existing react-qr-code)
  {
    const all = client + '\n' + page;
    const importLines = all.match(/from\s+['"][^'"]+['"]/g) ?? [];
    for (const imp of importLines) {
      const mod = imp.match(/from\s+['"]([^'"]+)['"]/)?.[1] ?? '';
      const allowed =
        mod === 'react' ||
        mod === 'next/navigation' ||
        mod === 'react-qr-code' || // existing dep already in frontend package.json
        mod.startsWith('./') ||
        mod.startsWith('../') ||
        mod.startsWith('@repo/');
      assert.ok(allowed, `unexpected import (possible new dep): ${mod}`);
    }
    const pkg = JSON.parse(readFileSync(PKG, 'utf8')) as { dependencies?: Record<string, string> };
    assert.ok(pkg.dependencies?.['react-qr-code'], 'react-qr-code is pre-existing dependency (not newly added)');
    ok('zero new deps (imports limited to react/next/shared/local + pre-existing react-qr-code)');
  }

  console.log(`\nPASS ${passed} groups`);
}

main();
