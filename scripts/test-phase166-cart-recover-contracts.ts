/**
 * SSOT Phase 166 — /cart/recover (Sovereign Apex Abandoned Cart Recovery) contracts.
 * Run: npx tsx scripts/test-phase166-cart-recover-contracts.ts
 * Covers: thin server page, client island wiring, 5 states, recovery wiring, 3+ breakpoints,
 * token-only styling, no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/cart/recover/page.tsx';
const COMP = 'apps/frontend/components/cart/CartRecoverExperience.tsx';
const CSS = 'apps/frontend/components/cart/cart-recover.module.css';
const HOOK = 'apps/frontend/hooks/useAbandonedCartRecovery.ts';
const CLIENT = 'apps/frontend/lib/messaging/recovery-client.ts';
const SHEET = 'apps/frontend/components/messaging/RecoverySheet.tsx';

function main(): void {
  {
    for (const f of [PAGE, COMP, CSS, HOOK, CLIENT, SHEET]) assert.ok(existsSync(f), `missing ${f}`);
    ok('cart recover page, component, css, hook, client, and sheet exist');
  }

  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import CartRecoverExperience") || page.includes('CartRecoverExperience'), 'page imports CartRecoverExperience');
    assert.ok(page.includes('<CartRecoverExperience'), 'page mounts CartRecoverExperience');
    assert.ok(page.includes('export const metadata'), 'page exports metadata');
    assert.ok(!page.includes("'use client'"), 'page is a server entry');
    assert.ok(!page.includes('fetch('), 'page does not fetch directly');
    ok('page.tsx is a thin server entry mounting client island');
  }

  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("'use client'"), 'component is client island');
    assert.ok(comp.includes('useAbandonedCartRecovery'), 'uses real abandoned cart recovery hook');
    assert.ok(comp.includes('recoveryApi'), 'references real recovery client');
    assert.ok(comp.includes('RecoverySheet'), 'renders real RecoverySheet');
    assert.ok(comp.includes("useSearchParams"), 'reads search params');
    assert.ok(comp.includes("params.get('tenant')"), 'reads tenant param');
    assert.ok(comp.includes("params.get('token')"), 'reads token param');
    assert.ok(comp.includes('retry'), 'retry wired');
    assert.ok(!comp.includes('mock'), 'no mock data');
    assert.ok(!comp.includes('FAKE'), 'no fake data');
    const hook = readFileSync(HOOK, 'utf8');
    assert.ok(hook.includes('recoveryApi'), 'hook uses recoveryApi');
    const client = readFileSync(CLIENT, 'utf8');
    assert.ok(client.includes('/api/v1/abandoned-cart/recover'), 'client hits real recovery endpoint');
    ok('real data wiring preserved (hook + recoveryApi + token/tenant params)');
  }

  {
    const comp = readFileSync(COMP, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(comp.includes(state), `state ${state} present`);
    }
    assert.ok(comp.includes("data-state={viewState}"), 'data-state marker present');
    assert.ok(comp.includes('role="alert"'), 'error uses alert role');
    assert.ok(comp.includes('aria-live="polite"'), 'status uses aria-live');
    assert.ok(comp.includes('ลองใหม่'), 'retry CTA present');
    assert.ok(comp.includes('กู้คืนตะกร้าแล้ว'), 'success copy present');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  {
    const comp = readFileSync(COMP, 'utf8');
    for (const marker of ['กู้คืนตะกร้าที่ค้างไว้', 'ชำระเงินต่อ', '/cart', '/checkout', '/storefront']) {
      assert.ok(comp.includes(marker), `marker/link ${marker} present`);
    }
    assert.ok(comp.includes('data-tone="error"'), 'error tone marker');
    assert.ok(comp.includes('data-tone="success"'), 'success tone marker');
    ok('recovery/restore/cart markers and real route links present');
  }

  {
    const css = readFileSync(CSS, 'utf8');
    for (const token of ['--primary-color', '--accent-color', '--font-tenant']) {
      assert.ok(css.includes(token), `token ${token} present`);
    }
    assert.ok(css.includes('safe-area-inset-bottom'), 'safe-area bottom present');
    assert.ok(css.includes('@media (max-width: 390px)'), '390px breakpoint present');
    assert.ok(css.includes('@media (min-width: 1024px)'), '1024px breakpoint present');
    assert.ok(css.includes('@media (min-width: 1440px)'), '1440px breakpoint present');
    assert.ok(css.includes('min-height: 44px') || css.includes('44px'), '44px touch target present');
    ok('3+ breakpoints, safe-area, 44px targets, and tenant tokens in CSS');
  }

  {
    const comp = readFileSync(COMP, 'utf8');
    const css = readFileSync(CSS, 'utf8');
    assert.ok(!comp.includes('className="flex'), 'no Tailwind in component');
    assert.ok(!css.includes('@tailwind'), 'no Tailwind in css');
    assert.ok(!comp.includes('lucide-react') && !comp.includes('@heroicons'), 'no icon libs');
    assert.ok(comp.includes('<svg'), 'inline SVG used');
    ok('token-only styling, inline SVG, no Tailwind/icon libs');
  }

  {
    const comp = readFileSync(COMP, 'utf8');
    assert.ok(comp.includes("from 'react'") || comp.includes('from "react"'), 'react import');
    assert.ok(comp.includes("from 'next/") || comp.includes('from "next/'), 'next import');
    const banned = ['@mui', 'antd', 'chakra-ui', 'tailwind', 'lucide-react', 'react-icons'];
    for (const b of banned) assert.ok(!comp.includes(b), `banned import ${b}`);
    ok('zero new deps (local/react/next/shared only)');
  }

  console.log(`\nPASS ${passed} checks`);
}

main();
