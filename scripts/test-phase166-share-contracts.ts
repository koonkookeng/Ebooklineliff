/**
 * SSOT Phase 166 — Sovereign Apex Share & Referral Studio contracts.
 * Run: npx tsx scripts/test-phase166-share-contracts.ts
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/share/page.tsx';
const COMP = 'apps/frontend/components/share/ShareStudio.tsx';
const CSS = 'apps/frontend/components/share/share.module.css';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('share page, component, and CSS module exist');
  }

  // 2. Thin server entry mounts the client island
  {
    const page = read(PAGE);
    assert.ok(page.includes('ShareStudio'), 'page mounts ShareStudio');
    assert.ok(page.includes("from '../../../components/share/ShareStudio'"), 'imports client island');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(page.includes('BottomTabNav'), 'page keeps BottomTabNav wiring');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('affiliateApi'), 'page does not fetch directly');
    assert.ok(!page.includes('useState'), 'page has no client state');
    ok('page.tsx is a thin server entry with metadata + island');
  }

  // 3. Real backend wiring preserved
  {
    const comp = read(COMP);
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("affiliateApi"), 'affiliate API wired');
    assert.ok(comp.includes("from '@/lib/affiliate/affiliate-client'"), 'uses affiliate client');
    assert.ok(comp.includes("affiliateApi(tenant).dashboard()"), 'loads dashboard from real API');
    assert.ok(comp.includes("affiliateApi(tenant).referralLink("), 'creates referral link via real API');
    assert.ok(comp.includes("useLineFlexShare"), 'LINE flex share hook wired');
    assert.ok(comp.includes("executeFlexShare"), 'flex share execution wired');
    assert.ok(comp.includes("cartStore"), 'cart store wired');
    assert.ok(comp.includes("useSyncExternalStore"), 'cart count subscribed via store');
    assert.ok(comp.includes("useSearchParams"), 'tenant context read from search params');
    assert.ok(comp.includes("params.get('tenant')"), 'tenantId derived from URL params');
    assert.ok(comp.includes("cacheAffiliateCode"), 'affiliate code cached');
    ok('real data wiring preserved (affiliate dashboard/referral link, flex share, cart store, tenant param)');
  }

  // 4. Five states handled
  {
    const comp = read(COMP);
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("useState<ShareStudioUiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setUiState('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setUiState('IDLE')"), 'moves to IDLE');
    assert.ok(comp.includes("setUiState('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setUiState('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes("state === 'LIFF_INIT'") || comp.includes("uiState === 'LIFF_INIT'"), 'LIFF_INIT rendered');
    assert.ok(comp.includes("uiState === 'LOADING'"), 'LOADING rendered');
    assert.ok(comp.includes("uiState === 'ERROR'"), 'ERROR rendered');
    assert.ok(comp.includes("uiState === 'SUCCESS'"), 'SUCCESS rendered');
    assert.ok(comp.includes('void load()'), 'retry/load action wired');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Share target/channel/preview/qr/copy markers
  {
    const comp = read(COMP);
    assert.ok(comp.includes('data-testid="share-target"'), 'share target marker present');
    assert.ok(comp.includes('data-testid="share-channel"'), 'share channel marker present');
    assert.ok(comp.includes('data-testid="share-preview"'), 'share preview marker present');
    assert.ok(comp.includes('data-testid="share-qr"'), 'share qr marker present');
    assert.ok(comp.includes('data-testid="share-copy"'), 'share copy marker present');
    assert.ok(comp.includes('เลือกเป้าหมายการแชร์'), 'share target section present');
    assert.ok(comp.includes('ช่องทางการส่งต่อ'), 'share channel section present');
    assert.ok(comp.includes('ตัวอย่าง Open Graph'), 'share preview section present');
    assert.ok(comp.includes('QR Code'), 'qr marker present');
    assert.ok(comp.includes('คัดลอกลิงก์'), 'copy marker present');
    ok('share target/channel/preview/qr/copy markers present');
  }

  // 6. Real route links
  {
    const comp = read(COMP);
    for (const route of ['/share/preview', '/campaigns', '/flash-sale', '/storefront', '/support', '/consent', '/search', '/cart']) {
      assert.ok(comp.includes(route), `missing route/link ${route}`);
    }
    ok('real route links present');
  }

  // 7. Accessibility and landmarks
  {
    const comp = read(COMP);
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="share-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#share-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    assert.ok(comp.includes('aria-live="polite"') || comp.includes('role="status"'), 'live/status region');
    ok('a11y: one h1, main landmark, skip link, labels, status/alert');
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

  // 9. No Tailwind / icon libs / token-only styling sanity
  {
    const comp = read(COMP);
    const css = read(CSS);
    assert.ok(!comp.includes('className="flex'), 'no Tailwind utility classes');
    assert.ok(!comp.includes('className="grid '), 'no Tailwind utility classes');
    assert.ok(!comp.includes('lucide-react'), 'no lucide-react');
    assert.ok(!comp.includes('@heroicons'), 'no heroicons');
    assert.ok(!comp.includes('react-icons'), 'no react-icons');
    assert.ok(!css.includes('tailwind'), 'no tailwind in CSS');
    const withoutComments = comp.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(withoutComments), 'no hardcoded hex colors in component');
    ok('no Tailwind/icon libs; component has no hardcoded hex colors');
  }

  // 10. No invented CV/PV / no fake data
  {
    const comp = read(COMP);
    assert.ok(!/\bCV\b/.test(comp), 'no invented CV');
    assert.ok(!/\bPV\b/.test(comp), 'no invented PV');
    assert.ok(!comp.includes('mock'), 'no mock data');
    assert.ok(!comp.includes('FAKE'), 'no fake data');
    ok('no invented CV/PV or fake data markers');
  }

  // 11. Zero new dependencies
  {
    const pkg = JSON.parse(read('apps/frontend/package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    for (const forbidden of ['swr', 'react-query', '@tanstack/react-query', 'axios', 'lucide-react', 'react-icons', 'framer-motion']) {
      assert.ok(!(forbidden in allDeps), `forbidden/new dep ${forbidden} should not exist`);
    }
    ok('no new dependencies added (spot-check forbidden libs absent)');
  }

  console.log(`\nPhase166-share contracts: ${passed} groups passed`);
}

main();
