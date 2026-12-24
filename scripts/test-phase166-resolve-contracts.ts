/**
 * SSOT Phase 166 — Sovereign Apex Deep Link Resolver (/resolve) contracts.
 * Run: npx tsx scripts/test-phase166-resolve-contracts.ts
 * Covers: thin server page + client island, resolver/attribution/redirect/status markers,
 * 3 breakpoints in CSS, 5 states, real data wiring, token-only styling, no Tailwind/icon libs,
 * zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/resolve/page.tsx';
const COMP = 'apps/frontend/components/resolve/ResolveExperience.tsx';
const CSS = 'apps/frontend/components/resolve/resolve.module.css';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('resolve page, client component, and CSS module exist');
  }

  // 2. Thin server entry mounts the client island
  {
    const page = read(PAGE);
    assert.ok(page.includes("import { ResolveExperience }"), 'page imports ResolveExperience');
    assert.ok(page.includes('<ResolveExperience'), 'page mounts ResolveExperience');
    assert.ok(page.includes('<Suspense'), 'page wraps island in Suspense');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('fetch('), 'page does not fetch directly (thin entry)');
    assert.ok(page.includes('ResolveFallback'), 'server fallback present');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    ok('page.tsx is a thin server entry mounting the client island');
  }

  // 3. Real backend wiring preserved (no fake data)
  {
    const comp = read(COMP);
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes("useSearchParams"), 'reads search params');
    assert.ok(comp.includes("useRouter"), 'uses router');
    assert.ok(comp.includes("initLiff"), 'LIFF init wired');
    assert.ok(comp.includes("parseLiffStateToPath"), 'liff.state parsing wired');
    assert.ok(comp.includes("persistAffiliateAttribution"), 'persists affiliate attribution');
    assert.ok(comp.includes("resolveShortCode"), 'resolves short code via real API');
    assert.ok(comp.includes("from '../../lib/resolver'"), 'uses real resolver');
    assert.ok(comp.includes("from '../../lib/liff/liff-sdk'"), 'uses real LIFF sdk');
    assert.ok(comp.includes("from '@repo/shared'"), 'imports from shared package');
    assert.ok(comp.includes("searchParams.get('code')"), 'reads code param');
    assert.ok(comp.includes("searchParams.get('liff.state')"), 'reads liff.state param');
    assert.ok(comp.includes("data.affiliateCode"), 'reads affiliateCode from resolve response');
    assert.ok(comp.includes("data.customPath || data.targetUrl"), 'uses real redirect target');
    assert.ok(comp.includes("router.replace(targetPath)"), 'redirects via router.replace');
    assert.ok(comp.includes("router.replace('/storefront')"), 'error fallback redirects to /storefront');
    ok('real data wiring preserved (resolver API, attribution, liff.state, redirect)');
  }

  // 4. Five mandatory states
  {
    const comp = read(COMP);
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
      assert.ok(comp.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(comp.includes("type ResolverStatus = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'"), 'state union present');
    assert.ok(comp.includes("useState<ResolverStatus>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(comp.includes("setStatus('IDLE')"), 'moves to IDLE');
    assert.ok(comp.includes("setStatus('LOADING')"), 'moves to LOADING');
    assert.ok(comp.includes("setStatus('SUCCESS')"), 'moves to SUCCESS');
    assert.ok(comp.includes("setStatus('ERROR')"), 'moves to ERROR');
    assert.ok(comp.includes("data-state={status}"), 'state exposed for styling/tests');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) present and rendered');
  }

  // 5. Resolver / attribution / redirect / status markers
  {
    const comp = read(COMP);
    const markers = [
      'Deep Link',
      'Attribution',
      'Redirect',
      'Resolver',
      'เปิดในเบราว์เซอร์',
      'กลับหน้าหลัก',
      'LIFF',
      'PDPA',
    ];
    for (const m of markers) {
      assert.ok(comp.includes(m), `missing marker: ${m}`);
    }
    assert.ok(comp.includes('status ==='), 'status branching present');
    ok('resolver/attribution/redirect/status markers present');
  }

  // 6. Accessibility and landmarks
  {
    const comp = read(COMP);
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="resolve-main"'), 'main id');
    assert.ok(comp.includes('href="#resolve-main"'), 'skip link target');
    assert.ok(comp.includes('ข้ามไปยังเนื้อหาหลัก'), 'Thai skip link');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="status"') || comp.includes("role={isError ? 'alert' : 'status'}"), 'status/alert role');
    assert.ok(comp.includes('aria-live='), 'live region present');
    assert.ok(comp.includes('aria-busy='), 'busy state present');
    ok('a11y: one h1, main landmark, skip link, aria labels, busy state');
  }

  // 7. CSS: 3 breakpoints, safe-area, 44px, tokens
  {
    const css = read(CSS);
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `missing token ${token}`);
    }
    for (const bp of ['min-width: 1024px', 'min-width: 1440px', 'max-width: 390px']) {
      assert.ok(css.includes(bp), `missing breakpoint ${bp}`);
    }
    assert.ok(css.includes('env(safe-area-inset-top') || css.includes('env(safe-area-inset-bottom'), 'safe-area inset present');
    assert.ok(css.includes('min-height: 44px'), '44px+ touch targets present');
    assert.ok(css.includes('prefers-reduced-motion'), 'reduced motion respected');
    assert.ok(css.includes('#070d1a'), 'deep navy slate background present');
    assert.ok(!css.includes('tailwind'), 'no tailwind reference in CSS');
    ok('CSS has 3 breakpoints (1440/1024/390), safe-area, 44px targets, token-only styling');
  }

  // 8. No Tailwind / no icon libs in source
  {
    const comp = read(COMP);
    const page = read(PAGE);
    const combined = comp + '\n' + page;
    const forbidden = ['tailwind', 'lucide-react', '@heroicons', 'react-icons', 'fontawesome', '@mui/icons', 'antd'];
    for (const f of forbidden) {
      assert.ok(!combined.toLowerCase().includes(f.toLowerCase()), `forbidden dependency/reference: ${f}`);
    }
    assert.ok(!comp.includes('className="flex min-h-screen'), 'no Tailwind utility classes');
    assert.ok(comp.includes('styles.'), 'uses CSS module classes');
    const withoutComments = comp.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(withoutComments), 'no raw hex in component');
    ok('no Tailwind/icon libs; CSS module styling only');
  }

  // 9. Zero new dependencies
  {
    const pkg = JSON.parse(read('apps/frontend/package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    for (const forbidden of ['swr', 'react-query', '@tanstack/react-query', 'axios', 'lucide-react', 'react-icons', 'framer-motion']) {
      assert.ok(!(forbidden in allDeps), `forbidden/new dep ${forbidden} should not exist`);
    }
    const comp = read(COMP);
    for (const match of comp.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const dep = match[1];
      assert.ok(
        dep.startsWith('.') || dep.startsWith('next/') || dep === 'next' || dep === 'react' || dep === '@repo/shared',
        `unexpected dependency ${dep}`,
      );
    }
    ok('no new dependencies added');
  }

  // 10. allpage inventory mentions /resolve
  {
    const allpage = read('screenshot/allpage.md');
    assert.ok(allpage.includes('/resolve'), 'allpage mentions /resolve');
    ok('allpage inventory references /resolve');
  }

  console.log(`\nPhase166-resolve contracts: ${passed} groups passed`);
}

main();