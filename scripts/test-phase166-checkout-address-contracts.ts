/**
 * SSOT Phase 166 — Sovereign Apex Web Checkout Address contracts.
 * Run: npx tsx scripts/test-phase166-checkout-address-contracts.ts
 * Covers: thin server page, client island wiring, address form/save/continue,
 * 3 breakpoints, 5 states, real data wiring, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

// Canonical route after the duplicate (web) route was removed for build.
const PAGE = 'apps/frontend/app/(liff)/checkout/address/page.tsx';
const COMP = 'apps/frontend/components/checkout/address-screen.tsx';
const CSS = 'apps/frontend/components/checkout/address.module.css';
const PKG = 'apps/frontend/package.json';
const ROOT_PKG = 'package.json';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('checkout address page, client island, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { AddressScreen }"), 'page imports AddressScreen');
    assert.ok(page.includes('<AddressScreen'), 'page mounts AddressScreen');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('reverseGeocode'), 'page does not geocode directly');
    assert.ok(!page.includes('localStorage'), 'page does not access localStorage directly');
    ok('page.tsx is a thin server entry mounting address island');
  }

  // 3. Real backend wiring preserved (no fake data)
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("useSearchParams"), 'reads tenant from search params');
    assert.ok(comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    assert.ok(comp.includes("from '../../lib/permissions/permission-client'"), 'uses real permission-client');
    assert.ok(comp.includes('reverseGeocode'), 'real reverseGeocode wired');
    assert.ok(comp.includes('PermissionDialog'), 'real PermissionDialog wired');
    assert.ok(comp.includes("permissionType=\"GEOLOCATION\""), 'GPS permission type wired');
    assert.ok(comp.includes('onGranted'), 'granted callback wired');
    assert.ok(comp.includes('fillFromCoords'), 'coords fill flow present');
    assert.ok(comp.includes('localStorage.getItem(draftKey(tenant))'), 'draft load wired per tenant');
    assert.ok(comp.includes('localStorage.setItem(draftKey(tenant)'), 'draft save wired per tenant');
    assert.ok(comp.includes('address-draft:'), 'tenant-namespaced draft key present');
    assert.ok(comp.includes('lastCoords'), 'coords ref preserved for retry');
    assert.ok(!/mockAddress|fakeDraft|dummyCoords/i.test(comp), 'no fake/mock data markers');
    ok('real data wiring preserved (reverseGeocode, PermissionDialog, tenant draft storage)');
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
    assert.ok(comp.includes("uiState === 'ERROR'") || comp.includes("geoError") || comp.includes('saveError'), 'ERROR surfaced');
    assert.ok(comp.includes("uiState === 'LOADING'"), 'LOADING rendered/used');
    assert.ok(comp.includes('aria-busy'), 'busy state exposed');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Address form / save / continue markers
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes('<form'), 'address form present');
    assert.ok(comp.includes('บันทึกที่อยู่'), 'save action marker present');
    assert.ok(comp.includes('ไปหน้าชำระเงิน') || comp.includes('ไปชำระเงิน'), 'continue marker present');
    assert.ok(comp.includes('href={continueHref}') || comp.includes("'/checkout'") || comp.includes('"/checkout"'), 'continue links to checkout');
    assert.ok(comp.includes('/checkout'), 'checkout route referenced');
    assert.ok(comp.includes('ชื่อผู้รับ'), 'recipient name field');
    assert.ok(comp.includes('เบอร์โทร'), 'phone field');
    assert.ok(comp.includes('ที่อยู่'), 'address line field');
    assert.ok(comp.includes('ตำบล/แขวง'), 'subdistrict field');
    assert.ok(comp.includes('อำเภอ/เขต'), 'district field');
    assert.ok(comp.includes('จังหวัด'), 'province field');
    assert.ok(comp.includes('รหัสไปรษณีย์'), 'postal code field');
    assert.ok(comp.includes('ใช้ตำแหน่งปัจจุบัน (GPS)'), 'GPS autofill trigger marker');
    ok('address form, save, continue, and field markers present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="address-main"'), 'main id');
    assert.ok(comp.includes('href="#address-main"'), 'skip link');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    assert.ok(comp.includes('role="status"'), 'success/status announced');
    ok('a11y: one h1, main landmark, skip link, alert/status');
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
    ok('no Tailwind utility classes and no icon libraries in address files');
  }

  // 9. Zero new deps (imports limited to react/next/shared/local)
  {
    const comp = readFileSync(COMP, 'utf8');
    const page = readFileSync(PAGE, 'utf8');
    const all = comp + '\n' + page;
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
    const pkg = JSON.parse(readFileSync(PKG, 'utf8'));
    assert.ok(pkg.name, 'frontend package.json parses');
    const rootPkg = JSON.parse(readFileSync(ROOT_PKG, 'utf8'));
    assert.ok(rootPkg.name || rootPkg.private !== undefined, 'root package.json parses');
    ok('zero new deps (imports limited to react/next/shared/local)');
  }

  console.log(`\nPASS ${passed} groups`);
}

main();
