/**
 * SSOT Phase 166 — Sovereign Apex Share Preview (/share/preview) contracts.
 * Run: npx tsx scripts/test-phase166-share-preview-contracts.ts
 * Covers: thin server page + client island, preview/OG/flex/token/attribution markers,
 * 3 breakpoints, 5 states, real data wiring, token-only styling, no Tailwind/icon libs.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/share/preview/page.tsx';
const COMP = 'apps/frontend/components/share/SharePreviewLanding.tsx';
const CSS = 'apps/frontend/components/share/share-preview.module.css';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('share preview page, client component, and CSS module exist');
  }

  // 2. Thin server entry mounts the client island
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { SharePreviewLanding }"), 'page imports SharePreviewLanding');
    assert.ok(page.includes('<SharePreviewLanding'), 'page mounts SharePreviewLanding');
    assert.ok(page.includes('<Suspense'), 'page wraps island in Suspense');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('fetch('), 'page does not fetch directly (thin entry)');
    assert.ok(page.includes('SharePreviewFallback'), 'server fallback present');
    ok('page.tsx is a thin server entry mounting the client island');
  }

  // 3. Real backend wiring preserved (no fake data)
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("useSearchParams"), 'reads search params');
    assert.ok(comp.includes("searchParams.get('st')"), 'reads st token');
    assert.ok(comp.includes("searchParams.get('ref')"), 'reads ref attribution');
    assert.ok(comp.includes('persistAffiliateAttribution'), 'persists affiliate attribution');
    assert.ok(comp.includes("from '../../lib/resolver'"), 'uses real resolver');
    assert.ok(comp.includes('/api/v1/social-share/preview?st='), 'calls real preview API');
    assert.ok(comp.includes('encodeURIComponent(st)'), 'encodes share token');
    assert.ok(comp.includes("router.replace('/storefront')"), 'invalid/missing token redirects to /storefront');
    assert.ok(comp.includes("SHARE_PREVIEW_MAX_PAGE"), 'uses shared preview max page constant');
    assert.ok(comp.includes("from '@repo/shared'"), 'imports from shared package');
    assert.ok(comp.includes('/pdp/${preview.productId}?preview=1'), 'CTA links to real PDP preview route');
    assert.ok(comp.includes('coverImageUrl'), 'renders real cover image field');
    assert.ok(comp.includes('productTitle'), 'renders real product title field');
    assert.ok(comp.includes('productType'), 'renders real product type field');
    ok('real data wiring preserved (preview API, attribution, shared constant, PDP CTA)');
  }

  // 4. Five mandatory states
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("useState<PreviewStatus>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setStatus('IDLE')"), 'moves to IDLE');
    assert.ok(comp.includes("setStatus('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setStatus('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setStatus('ERROR')"), 'moves to ERROR');
    // Render branches
    assert.ok(comp.includes("status === 'LIFF_INIT'") || comp.includes("status === 'IDLE'"), 'init/idle rendered');
    assert.ok(comp.includes("status === 'ERROR'"), 'error rendered');
    assert.ok(comp.includes("status === 'SUCCESS'"), 'success rendered');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) present and rendered');
  }

  // 5. Preview / OG / Flex / token / attribution markers
  {
    const comp = readFileSync(COMP, 'utf8');
    const markers = [
      'OG',
      'Flex',
      'Share Preview',
      'token',
      'attribution',
      'Attribution',
      'preview API',
      'Enroller Lineage Safe',
      'PDPA',
      'shareLogId',
      'maskToken',
      'maskId',
      'Deep Link',
      'OG Card',
      'Flex Card',
    ];
    for (const m of markers) {
      assert.ok(comp.toLowerCase().includes(m.toLowerCase()), `missing marker: ${m}`);
    }
    assert.ok(comp.includes('/share'), 'link back to /share present');
    assert.ok(comp.includes('/storefront'), 'link to /storefront present');
    ok('preview/OG/flex/token/attribution markers present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="share-preview-main"'), 'main id');
    assert.ok(comp.includes('href="#share-preview-main"'), 'skip link target');
    assert.ok(comp.includes('ข้ามไปยังเนื้อหาหลัก'), 'Thai skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('aria-busy="true"'), 'loading busy state');
    ok('a11y: one h1, main landmark, skip link, aria labels, busy state');
  }

  // 7. CSS: 3 breakpoints, safe-area, 44px, tokens, no Tailwind
  {
    const css = readFileSync(CSS, 'utf8');
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `missing token ${token}`);
    }
    for (const bp of ['min-width: 1440px', 'max-width: 1024px', 'max-width: 390px']) {
      assert.ok(css.includes(bp), `missing breakpoint ${bp}`);
    }
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area inset present');
    assert.ok(css.includes('min-height: 44px') || css.includes('min-height: 48px'), '44px+ touch targets present');
    assert.ok(css.includes('prefers-reduced-motion'), 'reduced motion respected');
    assert.ok(css.includes('#070d1a'), 'deep navy slate background present');
    assert.ok(!css.includes('tailwind'), 'no tailwind reference in CSS');
    ok('CSS has 3 breakpoints (1440/1024/390), safe-area, 44px targets, token-only styling');
  }

  // 8. No Tailwind / no icon libs in source
  {
    const comp = readFileSync(COMP, 'utf8');
    const page = readFileSync(PAGE, 'utf8');
    const combined = comp + '\n' + page;
    const forbidden = ['tailwind', 'lucide-react', '@heroicons', 'react-icons', 'fontawesome', '@mui/icons', 'antd'];
    for (const f of forbidden) {
      assert.ok(!combined.toLowerCase().includes(f.toLowerCase()), `forbidden dependency/reference: ${f}`);
    }
    // No className strings that look like tailwind utility-heavy blobs (quick heuristic: no "flex min-h-screen")
    assert.ok(!comp.includes('className="flex min-h-screen'), 'no Tailwind utility classes');
    assert.ok(comp.includes('styles.'), 'uses CSS module classes');
    ok('no Tailwind/icon libs; CSS module styling only');
  }

  // 9. No fake dispatch/rotate/revoke API wiring
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(!comp.includes('dispatchLineFlex'), 'no fake dispatchLineFlex');
    assert.ok(!comp.includes('rotateShareToken'), 'no fake rotateShareToken');
    assert.ok(!comp.includes('revokeShareToken'), 'no fake revokeShareToken');
    ok('no fake dispatch/rotate/revoke API calls');
  }

  console.log(`\nPassed: ${passed}`);
}

main();
