/**
 * Phase166 /recommendations Sovereign Apex redesign contracts.
 * Run: npx tsx scripts/test-phase166-recommendations-contracts.ts
 *
 * Covers: thin server page mounts client island, recommendation sections/cards,
 * 3 breakpoints in CSS, 5 states, real data wiring markers, token-only styling,
 * no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/recommendations/page.tsx';
const COMP = 'apps/frontend/components/recommendation/RecommendationsExperience.tsx';
const CSS = 'apps/frontend/components/recommendation/recommendations.module.css';
const HOOK = 'apps/frontend/hooks/useRecommendations.ts';
const CLIENT = 'apps/frontend/lib/recommendation/recommendation-client.ts';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function main(): void {
  // 1. Thin server entry mounts the client island.
  {
    const page = read(PAGE);
    assert.ok(page.includes('RecommendationsExperience'), 'page mounts RecommendationsExperience');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(page.includes("from '../../../components/recommendation/RecommendationsExperience'"), 'imports client island');
    // Keep it thin: no data fetching / no hook usage in page.
    assert.ok(!page.includes('useRecommendations'), 'page does not fetch directly');
    assert.ok(!page.includes('fetch('), 'page does not fetch directly');
    ok('thin server page mounts client island');
  }

  // 2. Recommendation sections/cards and required UX markers.
  {
    const comp = read(COMP);
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark');
    assert.ok(comp.includes('id="recommendations-main"'), 'main id for skip link');
    assert.ok(comp.includes('href="#recommendations-main"'), 'skip link target');
    assert.ok(comp.includes('คำแนะนำ'), 'Thai copy present');
    for (const marker of [
      'เลือกบริบทคำแนะนำ',
      'รายการแนะนำ',
      'ทำไมคุณเห็นรายการเหล่านี้',
      'ไม่สนใจรายการนี้',
      'รีเซ็ตคำแนะนำ',
      'ตั้งค่าความยินยอม',
      'ดูรายละเอียด',
      'ดูตัวอย่าง',
      'แชร์ลิงก์',
      'matchScore',
      'reasonText',
      'productType',
    ]) {
      assert.ok(comp.includes(marker), `missing marker ${marker}`);
    }
    // Real routes only (links present).
    for (const route of ['/search', '/cart', '/storefront', '/catalog', '/flash-sale', '/campaigns', '/consent', '/support', '/group-buy', '/pdp/', '/preview/', '/share?productId=']) {
      assert.ok(comp.includes(route), `missing route/link ${route}`);
    }
    ok('recommendation sections, cards, Thai copy, and real route links present');
  }

  // 3. 5 states are represented.
  {
    const comp = read(COMP);
    const hook = read(HOOK);
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(hook.includes(`'${state}'`), `hook has state ${state}`);
      assert.ok(comp.includes(state), `component references state ${state}`);
    }
    // Visible state UI.
    assert.ok(comp.includes('ลองใหม่'), 'error retry action');
    assert.ok(comp.includes('SkeletonGrid'), 'loading skeleton');
    assert.ok(comp.includes('StatusPill'), 'status pill');
    assert.ok(comp.includes('showSkeleton'), 'skeleton gate');
    assert.ok(comp.includes('showError'), 'error gate');
    assert.ok(comp.includes('showEmpty'), 'empty gate');
    ok('5 mandatory states represented with visible UI');
  }

  // 4. Real data wiring preserved (no fake data).
  {
    const comp = read(COMP);
    const hook = read(HOOK);
    const client = read(CLIENT);
    assert.ok(comp.includes("useRecommendations"), 'component uses real hook');
    assert.ok(comp.includes("recApi(tenant)"), 'component uses real API for trending mode');
    assert.ok(comp.includes("track({"), 'tracks events');
    assert.ok(comp.includes("feedback(item.productId, 'click')"), 'feedback wiring');
    assert.ok(hook.includes("recApi(tenant).slate(limit)"), 'hook fetches real slate');
    assert.ok(hook.includes("recApi(tenant).trending(limit)"), 'hook uses real trending fallback');
    assert.ok(hook.includes('cacheSlate'), 'offline cache preserved');
    assert.ok(hook.includes('cachedSlate'), 'offline cache read preserved');
    assert.ok(client.includes('/api/v1/recommendations/slate'), 'client calls real slate endpoint');
    assert.ok(client.includes('/api/v1/recommendations/trending'), 'client calls real trending endpoint');
    assert.ok(client.includes('/api/v1/recommendations/events'), 'client calls real events endpoint');
    assert.ok(client.includes('/api/v1/recommendations/feedback'), 'client calls real feedback endpoint');
    // No fake hardcoded product arrays.
    assert.ok(!comp.includes('MOCK_') && !comp.includes('FAKE_') && !comp.includes('dummyProducts'), 'no fake data markers');
    ok('real recommendation API wiring preserved (slate/trending/events/feedback + cache)');
  }

  // 5. CSS: tokens, 3 breakpoints, safe-area, 44px targets, no Tailwind.
  {
    const css = read(CSS);
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `missing token ${token}`);
    }
    // 3 responsive breakpoints covering 1440/1024/390.
    assert.ok(css.includes('max-width: 1180px') || css.includes('max-width: 1024px'), 'tablet/1024 breakpoint');
    assert.ok(css.includes('max-width: 1024px'), '1024 breakpoint');
    assert.ok(css.includes('max-width: 700px') || css.includes('max-width: 420px'), 'mobile/390 breakpoint');
    assert.ok(css.includes('max-width: 420px'), 'small mobile breakpoint (390)');
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area inset');
    // 44px targets.
    assert.ok(css.includes('min-height: 44px'), '44px touch targets');
    // No Tailwind directives.
    assert.ok(!css.includes('@tailwind'), 'no tailwind directive');
    assert.ok(!css.includes('@apply'), 'no @apply');
    ok('CSS uses tokens, 3 breakpoints (1440/1024/390), safe-area, 44px targets');
  }

  // 6. Token-only styling in TSX (no raw hex), no Tailwind classes, no icon libs.
  {
    const comp = read(COMP);
    const page = read(PAGE);
    for (const [name, src] of Object.entries({ page, component: comp })) {
      const withoutComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(withoutComments), `raw hex in ${name} (use CSS vars)`);
      assert.ok(!/\bclassName="[^"]*(?:bg-slate|text-slate|rounded-xl|px-4|py-2|text-sm|flex items-center|grid-cols|animate-pulse)\b/.test(src),
        `tailwind utility classes found in ${name}`);
    }
    // No icon libs / external UI deps.
    const imports = new Set<string>();
    for (const match of comp.matchAll(/from\s+['"]([^'"]+)['"]/g)) imports.add(match[1]);
    for (const dep of imports) {
      const allowed = dep.startsWith('.') || dep === 'react' || dep === 'next/link' || dep === 'next/navigation' || dep === 'next';
      assert.ok(allowed, `unexpected dependency ${dep}`);
    }
    assert.ok(!imports.has('@line/liff'), 'no LINE SDK import in recommendations island');
    assert.ok(existsSync(CSS), 'css module exists');
    ok('token-only TSX styling, no Tailwind classes, no icon libs, no unexpected deps');
  }

  // 7. Zero new dependencies (package.json unchanged check by contract: only expected imports).
  {
    const pkg = JSON.parse(read('apps/frontend/package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    // Sanity: known deps exist, but we assert no recommendation-specific new libs.
    for (const forbidden of ['swr', 'react-query', '@tanstack/react-query', 'axios', 'lucide-react', 'react-icons', 'framer-motion']) {
      assert.ok(!(forbidden in allDeps), `forbidden/new dep ${forbidden} should not exist`);
    }
    ok('no new dependencies added (spot-check forbidden libs absent)');
  }

  console.log(`\nPhase166-recommendations contracts: ${passed} groups passed`);
}

main();
