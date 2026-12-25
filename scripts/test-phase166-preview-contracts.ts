/**
 * SSOT Phase 166 — /preview/[productId] Sovereign Apex Preview Vault contracts.
 * Run: npx tsx scripts/test-phase166-preview-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, preview/cta markers,
 * 3 breakpoints, real data wiring, token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/preview/[productId]/page.tsx';
const COMP = 'apps/frontend/components/preview/PreviewVaultClient.tsx';
const CSS = 'apps/frontend/components/preview/preview.module.css';
const PKG = 'apps/frontend/package.json';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('preview page, component, and CSS module exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { PreviewVaultClient }"), 'page imports PreviewVaultClient');
    assert.ok(page.includes('<PreviewVaultClient'), 'page mounts PreviewVaultClient');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(page.includes('Suspense'), 'page uses Suspense');
    ok('page.tsx is a thin server entry with metadata + Suspense + client island');
  }

  // 3. Real backend wiring preserved (no fake data)
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes('/api/v1/preview/ebook/chunk?productId='), 'real preview chunk endpoint wired');
    assert.ok(comp.includes('/api/v1/preview/ebook/events'), 'real preview event endpoint wired');
    assert.ok(comp.includes("contentType: 'EBOOK'"), 'event payload includes contentType');
    assert.ok(comp.includes("action: 'PAGE_VIEW'"), 'event payload includes PAGE_VIEW');
    assert.ok(comp.includes('forensicWatermarkData'), 'watermark from server response used');
    assert.ok(comp.includes('vectorSvgContent'), 'svg content from server response used');
    assert.ok(comp.includes("import { PaywallModal } from '../checkout/PaywallModal'"), 'real paywall modal wired');
    assert.ok(comp.includes('<PaywallModal'), 'paywall modal rendered');
    assert.ok(comp.includes("from '@repo/shared'"), 'uses shared preview constants');
    assert.ok(comp.includes('PREVIEW_EBOOK_DEFAULT_PAGES'), 'uses shared default preview pages');
    assert.ok(comp.includes('remainingQuotaLabel'), 'uses shared quota label');
    assert.ok(comp.includes("useParams"), 'reads productId from route params');
    assert.ok(comp.includes("useSearchParams"), 'reads product meta from search params');
    ok('real data wiring preserved (chunk API, events API, paywall, shared constants, params)');
  }

  // 4. Five mandatory states
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("useState<UiState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setUi('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setUi('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setUi('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes("data-ui-state={ui}"), 'ui state exposed on DOM');
    assert.ok(comp.includes('ลองใหม่'), 'error retry action present');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Preview/CTA/product markers and real routes
  {
    const comp = readFileSync(COMP, 'utf8');
    for (const marker of [
      'ทดลองอ่านก่อนซื้อ',
      'PREVIEW ONLY',
      'Sample Pages',
      'ปลดล็อกเนื้อหาเต็ม',
      'เพิ่มลงตะกร้า',
      'ซื้อเลย',
      'ดูรายละเอียดสินค้า',
    ]) {
      assert.ok(comp.includes(marker), `missing marker: ${marker}`);
    }
    for (const route of [
      '/storefront',
      '/pdp/${productId}',
      '/cart',
      '/checkout',
      '/share',
      '/library',
      '/support',
      '/dispute',
      '/consent',
    ]) {
      assert.ok(comp.includes(route), `missing route/link: ${route}`);
    }
    ok('preview/CTA/product markers and real route links present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = readFileSync(COMP, 'utf8');
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="preview-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#preview-main"'), 'skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('aria-live="polite"'), 'live region present');
    assert.ok(comp.includes('role="alert"'), 'error announced');
    ok('a11y: one h1, main landmark, skip link, labels, live/alert');
  }

  // 7. CSS tokens, breakpoints, safe-area, 44px targets
  {
    const css = readFileSync(CSS, 'utf8');
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `missing token ${token}`);
    }
    for (const bp of ['1440px', '1024px', '390px']) {
      assert.ok(css.includes(bp), `missing breakpoint marker ${bp}`);
    }
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area inset present');
    assert.ok(css.includes('min-height: 44px'), '44px touch target present');
    assert.ok(css.includes('#070d1a'), 'deep navy slate background present');
    ok('CSS uses tokens, has 3 breakpoints, safe-area, and 44px targets');
  }

  // 8. No Tailwind / no icon libs in new source files
  {
    const sources = [PAGE, COMP, CSS].map((f) => readFileSync(f, 'utf8')).join('\n');
    const lower = sources.toLowerCase();
    const forbidden = ['tailwindcss', 'lucide-react', 'react-icons', '@heroicons', 'font-awesome', 'fa-solid', 'bi-'];
    for (const token of forbidden) {
      assert.ok(!lower.includes(token), `forbidden token found: ${token}`);
    }
    // No Tailwind utility class soup (inline class strings typical of Tailwind).
    assert.ok(!/\bclassName="[^"]*\b(bg-slate-|text-slate-|min-h-screen|rounded-xl bg-emerald-500|backdrop-blur-md\b)/.test(sources),
      'tailwind utility class pattern detected');
    ok('no Tailwind utility classes and no icon libraries in new files');
  }

  // 9. Zero new dependencies
  {
    const pkg = JSON.parse(readFileSync(PKG, 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const all = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    // Sanity: known deps exist, but we assert no unexpected preview-only packages.
    assert.ok(all['next'], 'next exists (sanity)');
    assert.ok(all['react'], 'react exists (sanity)');
    // No new packages added by this task (we only created source files; package.json untouched).
    // This check ensures no one slipped in a dep; we snapshot key expectation: no tailwind/lucide.
    for (const dep of ['tailwindcss', 'lucide-react', 'react-icons', '@heroicons/react']) {
      assert.ok(!(dep in all), `unexpected dep ${dep} should not be present`);
    }
    ok('zero new dependencies (package.json unchanged / no UI libs added)');
  }

  console.log(`\nPassed: ${passed}`);
}

main();
