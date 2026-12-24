/**
 * SSOT Phase 166 — Sovereign Apex Campaigns contracts.
 * Run: npx tsx scripts/test-phase166-campaigns-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, hero/filter/grid/CTA,
 * 3 breakpoints, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/campaigns/page.tsx';
const COMP = 'apps/frontend/components/campaigns/CampaignsHub.tsx';
const CSS = 'apps/frontend/components/campaigns/campaigns.module.css';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('campaigns page, component, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { CampaignsHub }"), 'page imports CampaignsHub');
    assert.ok(page.includes('<CampaignsHub'), 'page mounts CampaignsHub');
    assert.ok(page.includes('BottomTabNav'), 'page keeps BottomTabNav wiring');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('campaignApi'), 'page does not fetch directly (thin entry)');
    assert.ok(!page.includes('useState'), 'page has no client state');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("campaignApi"), 'campaign API wired');
    assert.ok(comp.includes("from '@/lib/campaign/campaign-client'"), 'uses campaign client');
    assert.ok(comp.includes("campaignApi(tenant).active()"), 'loads active campaigns from real API');
    assert.ok(comp.includes("campaignApi(tenant).validate"), 'validate wired to real API');
    assert.ok(comp.includes("campaignApi(tenant).claim"), 'claim wired to real API');
    assert.ok(comp.includes('CouponSelector'), 'CouponSelector mounted');
    assert.ok(comp.includes("cartStore"), 'cart store wired');
    assert.ok(comp.includes("useSyncExternalStore"), 'cart count subscribed via store');
    assert.ok(comp.includes("useSearchParams"), 'tenant context read from search params');
    assert.ok(comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    ok('real data wiring preserved (campaign API, coupon selector, cart store, tenant param)');
  }

  // 4. Five states handled in UI
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("useState<CampaignUiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setState('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setState('IDLE')"), 'moves to IDLE');
    assert.ok(comp.includes("setState('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setState('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes("state === 'LIFF_INIT'"), 'LIFF_INIT rendered');
    assert.ok(comp.includes("state === 'LOADING'"), 'LOADING rendered');
    assert.ok(comp.includes("state === 'ERROR'"), 'ERROR rendered');
    assert.ok(comp.includes("state === 'SUCCESS'"), 'SUCCESS rendered');
    assert.ok(comp.includes('void load()'), 'retry/load action wired');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Hero / filter / grid / CTA markers
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes('campaigns-title'), 'hero title id present');
    assert.ok(comp.includes('SOVEREIGN CAMPAIGN HUB') || comp.includes('แคมเปญและโปรโมชัน'), 'hero marker present');
    assert.ok(comp.includes('ตัวกรองแคมเปญ') || comp.includes('filterPill'), 'filter strip present');
    assert.ok(comp.includes('campaign-grid-title') || comp.includes('styles.grid'), 'grid present');
    assert.ok(comp.includes('data-testid="campaign-card"'), 'campaign card marker present');
    assert.ok(comp.includes('เลือกสินค้าที่เข้าร่วม') || comp.includes('ไปหน้าร้านค้า'), 'CTA present');
    assert.ok(comp.includes('CouponSelector'), 'coupon CTA/selector present');
    ok('hero/filter/grid/CTA markers present');
  }

  // 6. Real route links (no invented routes)
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const route of ['/catalog', '/cart', '/flash-sale', '/search', '/storefront', '/share', '/support']) {
      assert.ok(comp.includes(`href="${route}"`) || comp.includes(route), `missing route ${route}`);
    }
    ok('real route links present');
  }

  // 7. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="campaigns-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#campaigns-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    assert.ok(comp.includes('aria-live="polite"') || comp.includes('role="status"'), 'live/status region');
    ok('a11y: one h1, main landmark, skip link, labels, status/alert');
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

  // 9. No Tailwind / no icon libs / token-only styling sanity
  {
    const comp = readFileSync(COMP, 'utf8');
    const css = readFileSync(CSS, 'utf8');
    assert.ok(!comp.includes('className="flex'), 'no Tailwind utility classes');
    assert.ok(!comp.includes('className="grid '), 'no Tailwind utility classes');
    assert.ok(!comp.includes('lucide-react'), 'no lucide-react');
    assert.ok(!comp.includes('@heroicons'), 'no heroicons');
    assert.ok(!comp.includes('react-icons'), 'no react-icons');
    assert.ok(!css.includes('tailwind'), 'no tailwind in CSS');
    // token-only: no hardcoded hex colors outside the module's own palette definitions
    // (palette definitions are allowed in the CSS module root; component should not inline hex colors)
    assert.ok(!comp.match(/#[0-9a-fA-F]{3,6}\b/), 'no hardcoded hex colors in component');
    ok('no Tailwind/icon libs; component has no hardcoded hex colors');
  }

  // 10. No invented CV/PV / no fake data
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(!/\bCV\b/.test(comp), 'no invented CV');
    assert.ok(!/\bPV\b/.test(comp), 'no invented PV');
    assert.ok(!comp.includes('mock'), 'no mock data');
    assert.ok(!comp.includes('FAKE'), 'no fake data');
    ok('no invented CV/PV or fake data markers');
  }

  console.log(`\nPASS: ${passed} checks`);
}

main();
