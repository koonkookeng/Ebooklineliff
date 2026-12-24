/**
 * SSOT screenshot/0_home/home.md — E-Book & Course Storefront Home contracts.
 * Run: npx tsx scripts/test-phase166-home-contracts.ts
 * Covers: thin server entry, 5 states, 8 sections, 6 context headers,
 * backend-driven pricing/trust, PBS masked bank whitelist, responsive CSS,
 * a11y landmarks, zero new deps and token-only TSX.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const HOME_DIR = 'apps/frontend/components/home';
const PAGE = 'apps/frontend/app/page.tsx';
const CSS = `${HOME_DIR}/home-storefront.module.css`;
const SCHEMA = 'packages/shared/src/schemas/storefront.schema.ts';
const SERVICE = 'apps/backend/src/modules/catalog/services/storefront.service.ts';
const TRUST_SERVICE = 'apps/backend/src/modules/catalog/services/storefront-trust.service.ts';
const TRUST_CONTROLLER =
  'apps/backend/src/modules/catalog/presentation/rest/storefront-trust.controller.ts';
const TRUST_BFF = 'apps/frontend/app/api/storefront/trust/route.ts';
const CONTEXT_HEADERS = 'apps/frontend/lib/context-headers.ts';

function main(): void {
  // 1. Files exist.
  {
    for (const file of [
      PAGE,
      CSS,
      TRUST_SERVICE,
      TRUST_CONTROLLER,
      TRUST_BFF,
      CONTEXT_HEADERS,
      `${HOME_DIR}/StorefrontHomepage.tsx`,
      `${HOME_DIR}/HomeChrome.tsx`,
      `${HOME_DIR}/HomeProductCard.tsx`,
      `${HOME_DIR}/HomeTrustPanel.tsx`,
      `${HOME_DIR}/HomeIcons.tsx`,
      `${HOME_DIR}/use-home-data.ts`,
    ]) {
      assert.ok(existsSync(file), `missing ${file}`);
    }
    ok('home island, CSS module, trust API and context helper files exist');
  }

  // 2. Thin server page with metadata.
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes('StorefrontHomepage'), 'page renders StorefrontHomepage');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server component');
    assert.ok(!page.includes('fetch('), 'page has no direct fetch');
    ok('page.tsx is a thin server entry with metadata');
  }

  // 3. 5 states + real fetch wiring.
  {
    const hook = readFileSync(`${HOME_DIR}/use-home-data.ts`, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(hook.includes(`'${state}'`), `state ${state}`);
    }
    assert.ok(hook.includes("useState<HomeUiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(hook.includes('fetchStorefrontFeed'), 'feed API wired');
    assert.ok(hook.includes('fetchStorefrontTrust'), 'trust API wired');
    assert.ok(hook.includes('retry'), 'exposes retry');
    assert.ok(!/localStorage|sessionStorage/.test(hook), 'no token persistence in client state');
    ok('5 states, real feed/trust wiring and retry');
  }

  // 4. 6 context headers attached to every storefront request.
  {
    const ctx = readFileSync(CONTEXT_HEADERS, 'utf8');
    for (const header of [
      'X-Persona-Type',
      'X-2FA-Verified',
      'X-Locale',
      'X-Currency',
      'X-Country',
      'X-Idempotency-Key',
    ]) {
      assert.ok(ctx.includes(header), `missing header ${header}`);
    }
    assert.ok(readFileSync('apps/frontend/lib/storefront.ts', 'utf8').includes('buildContextHeaders'));
    assert.ok(readFileSync('apps/frontend/stores/useCartStore.ts', 'utf8').includes('buildContextHeaders'));
    assert.ok(readFileSync(TRUST_BFF, 'utf8').includes('forwardContextHeaders'));
    ok('6 context headers built and forwarded on storefront/cart/trust requests');
  }

  // 5. 8 backend-owned sections + offer policy SSOT.
  {
    const schema = readFileSync(SCHEMA, 'utf8');
    for (const section of [
      'bestselling-ebooks',
      'featured-courses',
      'value-bundles',
      'tech-ai-coding',
      'business-sales-real-estate',
      'psychology-growth',
      'new-releases',
      'free-preview',
    ]) {
      assert.ok(schema.includes(section), `schema missing section ${section}`);
    }
    for (const marker of ['1P_PLATFORM', '3P_BRAND', '3P_CREATOR', 'netPrice', 'discountPercent']) {
      assert.ok(schema.includes(marker), `schema missing ${marker}`);
    }
    const service = readFileSync(SERVICE, 'utf8');
    assert.ok(service.includes('buildStorefrontSections'), 'backend builds the 8 sections');
    assert.ok(service.includes('effectivePrice') && service.includes('discountPercent'), 'prices computed server-side');
    assert.ok(service.includes('resolveOfferPolicy'), 'offer badge resolved server-side');
    ok('8 sections, offer policy and server-computed net prices in shared/backend');
  }

  // 6. Trust payload is honest + PDPA-masked (no raw account numbers).
  {
    const trust = readFileSync(TRUST_SERVICE, 'utf8');
    assert.ok(trust.includes('SLIP_MAX_SHORTFALL_RATIO'), 'HR-06 tolerance from shared SSOT');
    assert.ok(trust.includes('SLIP_VERIFY_BUDGET_MS'), 'verification budget from shared SSOT');
    assert.ok(trust.includes('maskAccountNumber') || trust.includes('****'), 'account numbers masked');
    assert.ok(trust.includes('receivingBankAccount'), 'uses real receiving bank rows');
    assert.ok(trust.includes('slipVerificationLog'), 'uses real slip verification rows');
    assert.ok(trust.includes('goLive'), 'uses real readiness service');
    assert.ok(!trust.includes('accountNumberEnc'), 'never selects encrypted account numbers');
    assert.ok(!/\b\d{3}-\d{1,2}-\d{5}-\d{1}\b/.test(trust), 'no hardcoded bank account number');
    ok('trust API uses real readiness/slip/bank rows and masks account numbers');
  }

  // 7. Responsive CSS: 3-col desktop, 2-col tablet, mobile safe-area/44px.
  {
    const css = readFileSync(CSS, 'utf8');
    for (const marker of [
      'var(--primary-color',
      'var(--accent-color',
      'var(--font-tenant',
      'env(safe-area-inset-top',
      'env(safe-area-inset-bottom',
      'prefers-reduced-motion',
      'grid-template-columns: 240px minmax(0, 1fr) 300px',
      '@media (min-width: 1024px) and (max-width: 1439px)',
      'grid-template-columns: 64px minmax(0, 1fr)',
      '@media (max-width: 1023px)',
      'min-height: 44px',
      'grid-template-columns: repeat(2, minmax(0, 1fr))',
    ]) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    assert.match(css, /\.trustPanel\s*\{[^}]*display:\s*none/s, 'trust panel collapses on small screens');
    assert.match(css, /@media \(max-width: 1023px\)[\s\S]*\.bottomNav[\s\S]*?display:\s*flex/, 'mobile shows bottom nav');
    ok('3 responsive layouts, safe-area and 44px touch targets in CSS');
  }

  // 8. A11y landmarks + required UI content.
  {
    const home = readFileSync(`${HOME_DIR}/StorefrontHomepage.tsx`, 'utf8');
    assert.ok(home.includes('<main'), 'main landmark');
    assert.ok(home.includes('href="#home-main"'), 'skip link');
    assert.ok(home.includes('aria-live="polite"'), 'live status region');
    assert.ok(home.includes('aria-label='), 'aria labels present');
    assert.ok(home.includes('⌘K') || readFileSync(`${HOME_DIR}/HomeChrome.tsx`, 'utf8').includes('⌘K'), 'command search shortcut');
    const chrome = readFileSync(`${HOME_DIR}/HomeChrome.tsx`, 'utf8');
    for (const marker of [
      'Web Portal',
      'LINE Mini App',
      'X-2FA-Verified',
      'Live Compliance',
      'Slip Approval Stats',
      'Receiving Bank Whitelist',
      'หน้าแรก',
      'คอร์สออนไลน์',
      'ชุดสุดคุ้ม',
      'ทดลองอ่านฟรี',
    ]) {
      const combined =
        home + chrome + readFileSync(`${HOME_DIR}/HomeTrustPanel.tsx`, 'utf8');
      assert.ok(combined.includes(marker), `missing UI marker ${marker}`);
    }
    for (const label of ['ทดลองอ่าน', 'ดูตัวอย่าง', 'ซื้อทันที', 'ลงทะเบียนเรียน']) {
      const combined =
        readFileSync(`${HOME_DIR}/HomeProductCard.tsx`, 'utf8') +
        readFileSync(`${HOME_DIR}/home-utils.ts`, 'utf8');
      assert.ok(combined.includes(label), `missing product action label ${label}`);
    }
    ok('a11y landmarks, command search, shell switcher and commerce labels');
  }

  // 9. Zero new dependencies + token-only TSX.
  {
    const imports = new Set<string>();
    for (const file of readdirSync(HOME_DIR).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) {
      const src = readFileSync(join(HOME_DIR, file), 'utf8');
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) imports.add(match[1]);
      const withoutComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(withoutComments), `raw hex in ${file}`);
    }
    for (const dep of imports) {
      const allowed =
        dep.startsWith('.') ||
        dep === 'react' ||
        dep === 'next' ||
        dep.startsWith('next/') ||
        dep === '@repo/shared';
      assert.ok(allowed, `unexpected dependency ${dep}`);
    }
    for (const forbidden of ['lucide-react', 'react-icons', '@heroicons', '@line/liff']) {
      assert.ok(!imports.has(forbidden), `forbidden dep ${forbidden}`);
    }
    ok('zero new dependencies, inline SVG icons and token-only TSX');
  }

  console.log(`\nPhase166-home contracts: ${passed} groups passed`);
}

main();
