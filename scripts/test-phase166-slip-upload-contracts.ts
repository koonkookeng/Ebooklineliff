// SSOT Phase 166 + screenshot/allpage.md p20 (/checkout/slip-upload).
// Canonical: scripts/test-phase166-slip-upload-contracts.ts
// Run: npx tsx scripts/test-phase166-slip-upload-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/checkout/slip-upload/page.tsx';
const CLIENT = 'apps/frontend/app/(liff)/checkout/slip-upload/slip-upload-client.tsx';
const CSS = 'apps/frontend/app/(liff)/checkout/slip-upload/slip-upload.module.css';
const HOOK = 'apps/frontend/hooks/useSlipVerification.ts';

function main(): void {
  assert.ok(existsSync(PAGE), 'slip-upload page exists');
  assert.ok(existsSync(CLIENT), 'slip-upload client island exists');
  assert.ok(existsSync(CSS), 'slip-upload css module exists');

  const page = readFileSync(PAGE, 'utf8');
  const client = readFileSync(CLIENT, 'utf8');
  const css = readFileSync(CSS, 'utf8');
  const hook = readFileSync(HOOK, 'utf8');

  // 1. Thin server page mounts client island.
  {
    assert.ok(page.includes("import { SlipUploadClient } from './slip-upload-client'"), 'page imports client island');
    assert.ok(page.includes('<SlipUploadClient'), 'page mounts client island');
    assert.ok(page.includes('await searchParams'), 'page reads searchParams on server');
    assert.ok(page.includes('params.orderId'), 'orderId comes from query');
    assert.ok(page.includes('params.tenantId') && page.includes('params.tenant'), 'tenant id comes from query');
    assert.ok(page.includes('params.amount'), 'amount comes from query');
    assert.ok(!page.includes("'use client'"), 'page stays a server component');
    assert.ok(client.startsWith("'use client'"), 'client island is a client component');
    ok('page: thin server entry mounts SlipUploadClient with order context');
  }

  // 2. Real backend wiring (no fake data).
  {
    assert.ok(client.includes("useSlipVerification"), 'uses real slip verification hook');
    assert.ok(client.includes("from '../../../../hooks/useSlipVerification'"), 'imports hook from canonical path');
    assert.ok(client.includes('verifySlip(orderId, file, tenantId)'), 'calls real verifySlip(orderId,file,tenantId)');
    assert.ok(client.includes('ReceivingBankPanel'), 'renders real receiving bank panel');
    assert.ok(client.includes("from '../../../../components/checkout/receiving-bank-panel'"), 'imports receiving bank panel');
    assert.ok(client.includes('tenantId={tenantId}'), 'passes tenantId to receiving bank panel');
    assert.ok(client.includes('/receipt/${orderId}'), 'success navigates to real receipt route');
    assert.ok(client.includes("router.push"), 'uses router navigation after success');
    assert.ok(hook.includes("/api/storage/upload-slip"), 'hook uploads to real storage endpoint');
    assert.ok(hook.includes("/api/v1/payment/verify-slip"), 'hook verifies via real payment endpoint');
    ok('wiring: real verifySlip hook + receiving bank panel + real receipt navigation');
  }

  // 3. Five mandatory states.
  {
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(client.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(client.includes("data-page-state={pageState}"), 'page exposes state via data attribute');
    assert.ok(client.includes("data-testid=\"page-state\""), 'page-state marker present');
    assert.ok(client.includes("aria-busy={pageState === 'LIFF_INIT' || pageState === 'LOADING'}"), 'busy state exposed');
    assert.ok(client.includes("role=\"alert\""), 'errors announced');
    assert.ok(client.includes("role=\"status\""), 'success/status announced');
    ok('states: LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR with markers and aria');
  }

  // 4. Upload / preview / verify / status markers.
  {
    assert.ok(client.includes('type="file"'), 'file input exists');
    assert.ok(client.includes('accept="image/png,image/jpeg,image/webp"'), 'accepts image slips');
    assert.ok(client.includes('data-testid="slip-file-input"'), 'file input test marker');
    assert.ok(client.includes('data-testid="slip-pick-trigger"'), 'pick trigger marker');
    assert.ok(client.includes('data-testid="slip-success"'), 'success marker');
    assert.ok(client.includes('data-testid="slip-error"'), 'error marker');
    assert.ok(client.includes('stageLabel(stage)'), 'stage label shown');
    assert.ok(client.includes('progressBar'), 'progress UI present');
    assert.ok(client.includes("data-stage={stage}"), 'stage marker present');
    assert.ok(client.includes('กำลังบีบอัดภาพสลิป'), 'Thai compress status');
    assert.ok(client.includes('กำลังอัปโหลดหลักฐานการโอน'), 'Thai upload status');
    assert.ok(client.includes('กำลังตรวจสอบสลิปกับระบบ'), 'Thai verify status');
    ok('upload/verify: file input, progress, stage labels, success/error markers');
  }

  // 5. Permission + source wiring preserved.
  {
    assert.ok(client.includes('useDevicePermissions'), 'uses real permission hook');
    assert.ok(client.includes("PHOTO_LIBRARY"), 'gallery/photo library permission');
    assert.ok(client.includes("CAMERA"), 'camera permission');
    assert.ok(client.includes("role=\"tablist\""), 'source toggle uses tablist');
    assert.ok(client.includes("เลือกจากอัลบั้ม (แนะนำ)"), 'gallery-first Thai label');
    assert.ok(client.includes("ถ่ายภาพสลิป"), 'camera option');
    assert.ok(client.includes('requestPermission'), 'permission request wired');
    ok('permission/source: gallery-first + camera, real permission hook');
  }

  // 6. Responsive 3 breakpoints in CSS.
  {
    for (const marker of ['@media (min-width: 768px)', '@media (min-width: 1200px)']) {
      assert.ok(css.includes(marker), `css has ${marker}`);
    }
    assert.ok(css.includes('.grid'), 'grid layout');
    assert.ok(css.includes('grid-template-columns: minmax(0, 1.5fr) minmax(0, 0.9fr)'), 'desktop 2-col layout');
    assert.ok(css.includes('position: sticky'), 'desktop sticky rail');
    assert.ok(css.includes('env(safe-area-inset-bottom)'), 'safe-area bottom');
    assert.ok(css.includes('env(safe-area-inset-top)'), 'safe-area top');
    ok('css: mobile-first + 768px + 1200px breakpoints, sticky rail, safe-area');
  }

  // 7. Token-only styling + no Tailwind/icon libs.
  {
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant', '--su-emerald', '--su-gold']) {
      assert.ok(css.includes(token), `css uses ${token}`);
    }
    assert.ok(css.includes('#070d1a'), 'deep navy slate present');
    assert.ok(css.includes('min-height: 44px'), '44px touch targets');
    assert.ok(!/\bclassName="[^"]*(?:mx-auto|flex|grid-cols|text-lg|font-bold|bg-white|rounded-xl|p-4|mt-\d|px-)/.test(client), 'client has no Tailwind utility class strings');
    assert.ok(!/\bclassName="[^"]*(?:mx-auto|flex|grid-cols|text-lg|font-bold|bg-white|rounded-xl|p-4|mt-\d|px-)/.test(page), 'page has no Tailwind utility class strings');
    assert.ok(!/lucide-react|@heroicons|react-icons|@mui\/icons/.test(client), 'no icon libs in client');
    assert.ok(!/lucide-react|@heroicons|react-icons|@mui\/icons/.test(page), 'no icon libs in page');
    ok('styling: token-only CSS vars, deep navy, 44px targets, no Tailwind/icon libs');
  }

  // 8. A11y + Thai copy + real routes.
  {
    assert.equal((client.match(/<h1/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(client.includes('<main'), 'main landmark');
    assert.ok(client.includes('อัปโหลดสลิปชำระเงิน'), 'Thai h1');
    assert.ok(client.includes('href="/checkout"'), 'real checkout link');
    assert.ok(client.includes('href="/support"'), 'real support link');
    assert.ok(client.includes('href="/orders"'), 'real orders link');
    assert.ok(client.includes('aria-label="เส้นทางนำทาง"'), 'breadcrumb nav label');
    ok('a11y/copy: one h1, main landmark, Thai copy, real routes only');
  }

  // 9. Zero new dependencies.
  {
    const pkg = JSON.parse(readFileSync('apps/frontend/package.json', 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const depNames = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
    // No new deps assertion by checking imports are local/react/next/shared only.
    for (const [file, src] of [[PAGE, page], [CLIENT, client]] as const) {
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const dep = match[1];
        assert.ok(
          dep.startsWith('.') || dep.startsWith('@/') || dep === 'react' || dep === 'next' || dep.startsWith('next/') || dep.startsWith('@repo/'),
          `${file} imports unexpected dep ${dep}`,
        );
      }
    }
    assert.ok(depNames.includes('next'), 'sanity: next exists');
    ok('zero new dependencies (local/react/next/@repo imports only)');
  }

  console.log(`\nPhase166-slip-upload contracts: ${passed} groups passed`);
}

main();
