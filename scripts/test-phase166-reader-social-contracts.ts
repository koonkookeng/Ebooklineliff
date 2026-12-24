/**
 * SSOT Phase 166 — Sovereign Apex Reader Social Reading contracts.
 * Run: npx tsx scripts/test-phase166-reader-social-contracts.ts
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/reader/[productId]/social/page.tsx';
const COMP = 'apps/frontend/components/reader/SocialReadingClient.tsx';
const CSS = 'apps/frontend/components/reader/social-reading.module.css';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, COMP, CSS]) assert.ok(existsSync(f), `missing ${f}`);
    ok('social page, client component, and CSS module exist');
  }

  // 2. Thin server entry mounts the client island
  {
    const page = read(PAGE);
    assert.ok(page.includes('SocialReadingClient'), 'page mounts SocialReadingClient');
    assert.ok(page.includes("from '../../../../../components/reader/SocialReadingClient'"), 'imports client island');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(page.includes('params'), 'page receives params');
    assert.ok(page.includes('productId'), 'page passes productId');
    assert.ok(!page.includes('useState'), 'page has no client state');
    assert.ok(!page.includes('socialApi'), 'page does not fetch directly');
    ok('page.tsx is a thin server entry mounting the client island');
  }

  // 3. Real data wiring preserved
  {
    const comp = read(COMP);
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes('useSocialNotes'), 'useSocialNotes hook wired');
    assert.ok(comp.includes("from '../../hooks/useSocialNotes'"), 'imports useSocialNotes');
    assert.ok(comp.includes('socialApi'), 'socialApi wired');
    assert.ok(comp.includes("from '../../lib/social/social-client'"), 'imports social client');
    assert.ok(comp.includes('socialApi().create'), 'create note wired to real API');
    assert.ok(comp.includes('socialApi().like'), 'like/engagement wired to real API');
    assert.ok(comp.includes('reload'), 'reload wired');
    assert.ok(comp.includes('ebookId'), 'ebookId preserved');
    assert.ok(comp.includes('pageNumber'), 'pageNumber preserved');
    assert.ok(comp.includes('useSearchParams'), 'reads search params');
    ok('real data wiring preserved (useSocialNotes, socialApi create/like, reload, ebookId/pageNumber)');
  }

  // 4. Five states handled
  {
    const comp = read(COMP);
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(state), `state ${state} present`);
    }
    assert.ok(comp.includes("data-ui-state={status}"), 'UI state bound to status');
    assert.ok(comp.includes("status === 'ERROR'"), 'ERROR rendered');
    assert.ok(comp.includes("status === 'IDLE'"), 'IDLE rendered');
    assert.ok(comp.includes('loading') && comp.includes("status === 'LIFF_INIT'") && comp.includes("status === 'LOADING'"),
      'LIFF_INIT/LOADING loading guard present');
    assert.ok(comp.includes("status === 'SUCCESS'") || comp.includes('notes.length > 0'), 'SUCCESS/notes rendering present');
    assert.ok(comp.includes('ลองอีกครั้ง'), 'retry action present');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Social/share/engagement markers
  {
    const comp = read(COMP);
    assert.ok(comp.includes('แชร์') || comp.toLowerCase().includes('share'), 'share marker present');
    assert.ok(comp.includes('shareTargetPicker'), 'LINE share target picker wired');
    assert.ok(comp.includes('มีส่วนร่วม') || comp.toLowerCase().includes('engagement'), 'engagement marker present');
    assert.ok(comp.includes('ถูกใจ'), 'like/engagement action present');
    assert.ok(comp.includes('โน้ต'), 'social notes Thai copy present');
    ok('social/share/engagement markers present');
  }

  // 6. Real route links only
  {
    const comp = read(COMP);
    for (const route of ['/library', '/orders']) {
      assert.ok(comp.includes(`href="${route}"`) || comp.includes(`href={\"${route}\"}`) || comp.includes(route), `missing route ${route}`);
    }
    assert.ok(comp.includes('/reader/${productId}?page='), 'reader route link present');
    ok('real route links present (/library, /reader/[productId], /orders)');
  }

  // 7. Accessibility and landmarks
  {
    const comp = read(COMP);
    assert.equal((comp.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(comp.includes('<main'), 'main landmark present');
    assert.ok(comp.includes('aria-label='), 'aria labels present');
    assert.ok(comp.includes('role="alert"'), 'error announced with alert role');
    assert.ok(comp.includes('aria-live="polite"') || comp.includes('role="status"'), 'live/status region present');
    ok('a11y: one h1, main landmark, aria labels, alert/status');
  }

  // 8. CSS tokens, breakpoints, safe-area, 44px targets
  {
    const css = read(CSS);
    for (const marker of [
      'var(--primary-color',
      'var(--accent-color',
      'var(--font-tenant',
      '#070d1a',
      'min-height: 44px',
      'env(safe-area-inset-bottom',
      '@media (max-width: 1024px)',
      '@media (max-width: 390px)',
      'max-width: 1440px',
    ]) {
      assert.ok(css.includes(marker), `missing CSS marker: ${marker}`);
    }
    ok('CSS uses required tokens, 3 breakpoints (1440/1024/390), safe-area, 44px targets');
  }

  // 9. No Tailwind / icon libs / no fake data markers
  {
    const comp = read(COMP);
    const css = read(CSS);
    const page = read(PAGE);
    for (const bad of ['tailwind', 'lucide-react', 'react-icons', '@fortawesome', 'fontawesome', 'className="flex ', 'className="grid ']) {
      assert.ok(!comp.toLowerCase().includes(bad.toLowerCase()), `comp must not include ${bad}`);
      assert.ok(!css.toLowerCase().includes(bad.toLowerCase()), `css must not include ${bad}`);
      assert.ok(!page.toLowerCase().includes(bad.toLowerCase()), `page must not include ${bad}`);
    }
    ok('no Tailwind or icon library usage');
  }

  // 10. Zero new dependencies (script is zero-dep; files use existing imports only)
  {
    const comp = read(COMP);
    // allow only react/next/react-dom and internal relative/alias imports
    const importLines = comp.split('\n').filter((l) => l.startsWith('import '));
    for (const line of importLines) {
      const isAllowed =
        line.includes("from 'react'") ||
        line.includes("from 'next/") ||
        line.includes("from '../../") ||
        line.includes("from '../") ||
        line.includes("from '@/") ||
        line.includes("from './");
      assert.ok(isAllowed, `unexpected import (possible new dep): ${line}`);
    }
    ok('no new dependency imports detected');
  }

  console.log(`\nPassed: ${passed}`);
}

main();
