// SSOT screenshot/6_consent/consent.md + design.md §3/§6.1/§9/§12.
// Run: npx tsx scripts/test-phase166-consent-contracts.ts
// Covers: page mount, 4 purpose toggles with Essential locked, live receipt
// (SHA-256 + masked id), save/decline endpoint wiring, 3 breakpoint layouts,
// the 5 mandatory states, token-only styling, zero new dependencies and the
// presence of the page specification.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/consent/page.tsx';
const COMPONENT = 'apps/frontend/components/pdpa/ConsentGovernance.tsx';
const CSS = 'apps/frontend/components/pdpa/consent.module.css';
const HOOK = 'apps/frontend/hooks/useLineLiffAuth.ts';
const BFF = 'apps/frontend/app/api/v1/pdpa/consent/route.ts';
const SPEC = 'screenshot/6_consent/consent.md';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function main(): void {
  const page = read(PAGE);
  const component = read(COMPONENT);
  const css = read(CSS);

  // 1. The route mounts the governance component (thin page).
  {
    assert.ok(page.includes("import { ConsentGovernance } from '@/components/pdpa/ConsentGovernance'"), 'page imports the component');
    assert.ok(page.includes('<ConsentGovernance />'), 'page mounts the component');
    assert.ok(page.includes('Suspense'), 'useSearchParams is wrapped in Suspense');
    ok('page mounts ConsentGovernance inside Suspense');
  }

  // 2. Four purposes with Essential locked.
  {
    for (const code of ['NECESSARY_TERMS', 'ANALYTICS_BEHAVIOR', 'MARKETING_PROMOTION', 'THIRD_PARTY_TRANSFER']) {
      assert.ok(component.includes(`'${code}'`), `purpose ${code} is wired`);
    }
    assert.ok(component.includes('locked: true'), 'Essential is declared locked');
    assert.ok(component.includes('disabled={purpose.locked}'), 'locked purpose disables its switch');
    assert.ok(component.includes('readOnly={purpose.locked}'), 'locked switch is read-only (still announced)');
    assert.ok(component.includes('role="switch"') && component.includes('aria-checked={checked}'), 'accessible native switch');
    assert.ok(component.includes('type="checkbox"'), 'native checkbox semantics');
    assert.ok(component.includes('<label className={styles.switch}>'), 'each switch has a label');
    ok('4 purposes rendered, Essential locked, accessible switches');
  }

  // 3. Live Consent Receipt preview: masked id + SHA-256 digest.
  {
    assert.ok(component.includes('export function maskUserId'), 'masking helper exists');
    assert.ok(component.includes('slice(-4)'), 'only the last 4 id characters are shown');
    assert.ok(component.includes('usr:••••'), 'masked placeholder for an unknown id');
    assert.ok(component.includes('SHA-256'), 'receipt labels the digest algorithm');
    assert.ok(component.includes('crypto.subtle.digest'), 'digest uses Web Crypto (no hash dependency)');
    assert.ok(component.includes("fetch('/api/auth/me'"), 'receipt identity comes from the real session BFF');
    assert.ok(component.includes('effectiveTenant') && component.includes('formatStamp(issuedAt)'), 'receipt shows tenant + timestamp');
    assert.ok(component.includes('PENDING SIGNATURE'), 'receipt never claims a save before the backend confirms');
    ok('receipt preview: masked id, tenant, timestamp, SHA-256 digest');
  }

  // 4. Save / decline ride the real consent endpoints.
  {
    assert.ok(component.includes('submitConsent('), 'component calls the consent hook');
    assert.ok(component.includes('ยืนยันและบันทึกความยินยอม'), 'save CTA present');
    assert.ok(component.includes('ปฏิเสธหมวดที่ไม่จำเป็น'), 'decline CTA present');
    assert.ok(component.includes("save(['NECESSARY_TERMS'])"), 'decline keeps only the mandatory purpose');
    assert.ok(component.includes('/login?next=/consent'), '401 surfaces a sign-in CTA');

    const hook = read(HOOK);
    assert.ok(hook.includes('/api/v1/pdpa/consent'), 'hook targets the consent BFF');
    assert.ok(hook.includes("method: 'PUT'"), 'hook saves with PUT');
    assert.ok(hook.includes('REAUTH_REQUIRED'), '401 is distinguished from a generic error');

    const bff = read(BFF);
    assert.ok(bff.includes('export async function GET') && bff.includes('export async function PUT'), 'BFF exposes GET + PUT');
    assert.ok(bff.includes('/api/v1/pdpa/consent/status'), 'GET forwards to the backend status lane');
    assert.ok(bff.includes('/api/v1/pdpa/consent`'), 'PUT forwards to the backend consent lane');
    ok('save/decline wired through hook -> BFF -> backend, 401 sign-in CTA');
  }

  // 5. Three breakpoint layouts (desktop 1440 / tablet 1024 / mobile 390).
  {
    for (const marker of [
      'grid-template-columns: minmax(0, 1.15fr) minmax(340px, 0.85fr)',
      '@media (max-width: 1024px)',
      '@media (max-width: 480px)',
      'position: sticky',
      'position: fixed',
      'env(safe-area-inset-bottom)',
      'env(safe-area-inset-top)',
      '@media (prefers-reduced-motion: reduce)',
    ]) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    assert.ok(css.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'), 'tablet consent matrix is 2 columns');
    assert.ok(css.includes('grid-template-columns: minmax(0, 1fr)'), 'tablet/mobile collapses to one column');
    assert.ok(css.includes('min-height: 44px'), '44px touch targets');
    ok('desktop 2-column, tablet matrix + sticky bar, mobile safe-area sheet');
  }

  // 6. Five mandatory states + Thai copy + landmarks.
  {
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(component.includes(`'${state}'`), `state ${state} is handled`);
    }
    assert.ok(component.includes('role="status"') && component.includes('aria-live="polite"'), 'async states are announced');
    assert.ok(component.includes('role="alert"'), 'error state is an alert');
    assert.ok(component.includes('aria-busy'), 'loading states set aria-busy');
    assert.ok(component.includes('<main className={styles.page}>'), 'main landmark');
    assert.equal((component.match(/<h1/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(/[ก-๙]/.test(component), 'Thai copy present');
    ok('LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR, Thai copy, one h1, main landmark');
  }

  // 7. Token-only styling (no hardcoded brand colors, no Tailwind).
  {
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `css missing ${token}`);
    }
    assert.ok(!/--primary-color\s*:/.test(css), 'tenant primary token is never redefined');
    assert.ok(!/--accent-color\s*:/.test(css), 'tenant accent token is never redefined');
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(component), 'component has no hardcoded hex colors');
    assert.ok(!/className="/.test(component), 'component uses CSS modules only (no Tailwind)');
    assert.ok(!/<img\b/.test(component), 'icons are inline SVG, not raster images');
    assert.ok(component.includes('<svg'), 'inline SVG icons present');
    ok('token-only Sovereign styling, inline SVG, no Tailwind');
  }

  // 8. Zero new dependencies.
  {
    const allowed = (dep: string): boolean =>
      dep.startsWith('.') ||
      dep === 'react' ||
      dep === 'next' ||
      dep.startsWith('next/') ||
      dep.startsWith('@/') ||
      dep === '@repo/shared';
    for (const [file, src] of [
      ['consent page', page],
      ['ConsentGovernance', component],
    ] as const) {
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const dep = match[1];
        assert.ok(allowed(dep), `${file} imports ${dep}`);
      }
    }
    assert.ok(existsSync(CSS), 'own CSS module exists');
    ok('zero new dependencies');
  }

  // 9. The page specification exists.
  {
    assert.ok(existsSync(SPEC), `${SPEC} exists`);
    const spec = read(SPEC);
    assert.ok(spec.includes('/consent'), 'spec names the route');
    assert.ok(spec.includes('1440') && spec.includes('1024') && spec.includes('390'), 'spec covers all 3 breakpoints');
    assert.ok(spec.includes('SHA-256'), 'spec requires the receipt digest');
    ok('screenshot/6_consent/consent.md present and matches the implementation');
  }

  console.log(`\nPhase166-consent contracts: ${passed} groups passed`);
}

main();
