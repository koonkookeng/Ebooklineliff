// SSOT Phase 166 + screenshot/allpage.md group 3 (/receipt/[orderId]).
// Canonical: scripts/test-phase166-receipt-contracts.ts
// Run: npx tsx scripts/test-phase166-receipt-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/receipt/[orderId]/page.tsx';
const CLIENT = 'apps/frontend/app/(liff)/receipt/[orderId]/receipt-client.tsx';
const CSS = 'apps/frontend/app/(liff)/receipt/[orderId]/receipt.module.css';
const RECEIPT_LIB = 'apps/frontend/lib/receipt.ts';

function main(): void {
  assert.ok(existsSync(PAGE), 'receipt page exists');
  assert.ok(existsSync(CLIENT), 'receipt client island exists');
  assert.ok(existsSync(CSS), 'receipt css module exists');

  const page = readFileSync(PAGE, 'utf8');
  const client = readFileSync(CLIENT, 'utf8');
  const css = readFileSync(CSS, 'utf8');
  const receiptLib = readFileSync(RECEIPT_LIB, 'utf8');

  // 1. Thin server page mounts client island.
  {
    assert.ok(page.includes("import { ReceiptClient } from './receipt-client'"), 'page imports client island');
    assert.ok(page.includes('<ReceiptClient'), 'page mounts ReceiptClient');
    assert.ok(page.includes('await params'), 'page reads route params on server');
    assert.ok(page.includes('await searchParams'), 'page reads searchParams on server');
    assert.ok(page.includes('orderId={orderId}'), 'passes orderId');
    assert.ok(page.includes('accent={accent}'), 'passes accent');
    assert.ok(!page.includes("'use client'"), 'page stays a server component');
    assert.ok(client.startsWith("'use client'"), 'client island is a client component');
    ok('page: thin server entry mounts ReceiptClient with order/accent context');
  }

  // 2. Real backend wiring (no fake data).
  {
    assert.ok(client.includes('fetchReceiptDetail'), 'uses real fetchReceiptDetail');
    assert.ok(client.includes('requestReceipt'), 'uses real requestReceipt');
    assert.ok(client.includes("from '../../../../lib/receipt'"), 'imports receipt lib');
    assert.ok(client.includes('fetchReceiptDetail(orderId)'), 'loads real receipt detail');
    assert.ok(client.includes('requestReceipt(orderId, true)'), 'requests real receipt resend');
    assert.ok(receiptLib.includes('/api/receipts/order/'), 'receipt lib calls real order receipt API');
    assert.ok(receiptLib.includes('/api/receipts/request'), 'receipt lib calls real receipt request API');
    assert.ok(client.includes('detail.liffLibraryUrl'), 'uses backend-provided library URL');
    assert.ok(client.includes('detail.downloadUrl'), 'uses backend-provided download URL');
    ok('wiring: real receipt fetch/request APIs and backend-provided links');
  }

  // 3. Receipt/order/payment/reference markers.
  {
    for (const marker of [
      'E-RECEIPT',
      'detail.orderNumber',
      'detail.orderId',
      'detail.netAmount',
      'detail.status',
      'detail.items',
      'detail.sentAt',
      'ยอดชำระสุทธิ',
      'หมายเลขคำสั่งซื้อ',
      'รหัสอ้างอิง',
      'สถานะการส่ง',
      'formatThb',
    ]) {
      assert.ok(client.includes(marker), `missing marker ${marker}`);
    }
    ok('receipt/order/payment/reference markers present');
  }

  // 4. Five mandatory states.
  {
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(client.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(client.includes("data-state={uiState.toLowerCase()}"), 'page exposes state via data attribute');
    assert.ok(client.includes("aria-busy"), 'busy state exposed');
    assert.ok(client.includes('role="alert"'), 'errors announced');
    assert.ok(client.includes('role="status"'), 'status announced');
    assert.ok(client.includes('ลองอีกครั้ง'), 'retry action present');
    ok('states: LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR with markers and aria');
  }

  // 5. Responsive 3 breakpoints in CSS.
  {
    const widthQueries = (css.match(/@media\s*\((?:min|max)-width:[^)]+\)/g) ?? []);
    assert.ok(widthQueries.length >= 3, `expected >=3 width breakpoints, got ${widthQueries.length}`);
    assert.ok(css.includes('max-width: 1024px'), 'tablet breakpoint 1024');
    assert.ok(css.includes('max-width: 390px'), 'mobile breakpoint 390');
    assert.ok(css.includes('min-width: 1440px'), 'desktop breakpoint 1440');
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area bottom');
    ok('css: 3 breakpoints (1440/1024/390) + safe-area');
  }

  // 6. Token-only styling + no Tailwind/icon libs.
  {
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `css uses ${token}`);
    }
    assert.ok(css.includes('#070d1a'), 'deep navy slate present');
    assert.ok(css.includes('min-height: 48px') || css.includes('min-height: 44px'), '44px+ touch targets');
    assert.ok(!/\bclassName="[^"]*(?:mx-auto|flex|grid-cols|text-lg|font-bold|bg-white|rounded-xl|p-4|mt-\d|px-)/.test(client), 'client has no Tailwind utility class strings');
    assert.ok(!/\bclassName="[^"]*(?:mx-auto|flex|grid-cols|text-lg|font-bold|bg-white|rounded-xl|p-4|mt-\d|px-)/.test(page), 'page has no Tailwind utility class strings');
    assert.ok(!/lucide-react|@heroicons|react-icons|@mui\/icons|@iconify/.test(client), 'no icon libs in client');
    assert.ok(!/lucide-react|@heroicons|react-icons|@mui\/icons|@iconify/.test(page), 'no icon libs in page');
    assert.ok(client.includes("from './receipt.module.css'"), 'component uses CSS module');
    ok('styling: token-based CSS vars, deep navy, 44px targets, no Tailwind/icon libs');
  }

  // 7. A11y + Thai copy + real routes.
  {
    assert.equal((client.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(client.includes('<main'), 'main landmark');
    assert.ok(client.includes('id="receipt-main"'), 'main id for skip link');
    assert.ok(client.includes('href="#receipt-main"'), 'skip link');
    assert.ok(client.includes('ใบเสร็จรับเงินอิเล็กทรอนิกส์'), 'Thai h1');
    assert.ok(client.includes('href="/orders"'), 'real orders link');
    // liffLibraryUrl is backend-provided real route/link; no invented static routes.
    assert.ok(!client.includes('href="/checkout"'), 'does not link to unrelated route');
    ok('a11y/copy: one h1, main landmark, skip link, Thai copy, real routes');
  }

  // 8. Zero new dependencies.
  {
    for (const [file, src] of [[PAGE, page], [CLIENT, client]] as const) {
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const dep = match[1];
        const allowed =
          dep.startsWith('.') ||
          dep.startsWith('@/') ||
          dep === 'react' ||
          dep === 'next' ||
          dep.startsWith('next/') ||
          dep.startsWith('@repo/');
        assert.ok(allowed, `${file} imports unexpected dep ${dep}`);
      }
    }
    const pkg = JSON.parse(readFileSync('apps/frontend/package.json', 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const depNames = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
    assert.ok(depNames.includes('next'), 'sanity: next exists');
    ok('zero new dependencies (local/react/next/@repo imports only)');
  }

  console.log(`\nPhase166-receipt contracts: ${passed} groups passed`);
}

main();
