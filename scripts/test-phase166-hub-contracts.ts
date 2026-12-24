// SSOT screenshot/1_hub/hub.md + design.md §6 A1 — Hub page contracts.
// Run: npx tsx scripts/test-phase166-hub-contracts.ts
// Covers: 8 groups with the exact spec routes, route ownership (every link has
// a real page), token-only styling, responsive breakpoints, 5 states, a11y
// markers and zero new dependencies.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { HUB_LINK_COUNT, HUB_SECTIONS } from '../apps/frontend/components/hub/hub-sections';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const HUB_DIR = 'apps/frontend/components/hub';

function walkPages(root = 'apps/frontend/app'): Set<string> {
  const urls = new Set<string>();
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name === 'page.tsx') {
        const segments = relative(root, dirname(file))
          .split(sep)
          .filter((s) => s && !/^\(.*\)$/.test(s))
          .map((s) => (/^\[.*\]$/.test(s) ? '[]' : s));
        urls.add(`/${segments.join('/')}`.replace(/\/$/, '') || '/');
      }
    }
  };
  walk(root);
  return urls;
}

function main(): void {
  // 1. Exact 8 groups and every route from the specification.
  {
    const expected: Record<string, string[]> = {
      entry: ['/login', '/login/success', '/auth', '/auth/qr-login', '/scan-login', '/consent', '/maintenance', '/sandbox'],
      commerce: ['/storefront', '/catalog', '/search', '/pdp/[slug]', '/recommendations', '/flash-sale', '/campaigns', '/share', '/share/preview', '/resolve'],
      checkout: ['/cart', '/cart/recover', '/checkout', '/checkout/address', '/checkout/[orderId]', '/checkout/payment', '/checkout/slip-upload', '/wallet', '/receipt/[orderId]'],
      learning: ['/library', '/orders', '/orders/[id]/tracking', '/reader/[productId]', '/reader/[productId]/social', '/preview/[productId]', '/player/[lessonId]', '/course/[courseId]/lesson/[lessonId]', '/quiz/[lessonId]', '/ai-chat/[productId]', '/live/[sessionId]', '/verify/cert/[id]'],
      profile: ['/profile', '/profile/kyc', '/affiliate', '/gamification', '/squads', '/squads/[squadId]', '/support', '/dispute', '/security/unusual-activity', '/tax', '/b2b/claim', '/gift/send', '/gift/claim', '/group-buy/[roomId]', '/creator/appeals', '/creator/kyc'],
      creator: ['/merchant', '/merchant/products', '/merchant/orders', '/merchant/analytics', '/merchant/payouts', '/merchant/studio', '/inventory', '/inventory/batch', '/inventory/labels', '/fulfillment', '/fulfillment/print', '/seller/finance', '/seller/payout', '/payout-center', '/corporate', '/creator/co-pilot', '/builder', '/courses/[id]/builder'],
      admin: ['/admin/users', '/admin/kyc-queue', '/admin/kyc', '/admin/analytics', '/admin/finance/clearing', '/admin/reconciliation', '/dashboard/audit-logs', '/dashboard/storage-management', '/finance/receiving-banks', '/finance/slip-review', '/financial-clearinghouse', '/fulfillment/batch-print', '/moderation', '/notifications', '/super-admin/tenants', '/users/[id]/inspector', '/hr-dashboard'],
      public: ['/verify/certificate/[certificateNo]'],
    };
    assert.equal(HUB_SECTIONS.length, 8, 'eight groups');
    assert.equal(HUB_LINK_COUNT, 91, 'ninety-one routes');
    for (const [id, paths] of Object.entries(expected)) {
      const section = HUB_SECTIONS.find((s) => s.id === id);
      assert.ok(section, `missing group ${id}`);
      assert.deepEqual(section.links.map((l) => l.path).sort(), [...paths].sort(), `group ${id} route set`);
      assert.ok(section.title && section.shortTitle && section.subtitle && section.icon, `group ${id} has title/shortTitle/subtitle/icon`);
    }
    ok('8 groups with the exact route inventory from the spec');
  }

  // 2. Route ownership: every path exists as a real page; no duplicates.
  {
    const pages = walkPages();
    const seen = new Set<string>();
    for (const section of HUB_SECTIONS) {
      for (const link of section.links) {
        assert.ok(link.path.startsWith('/'), `${link.path} is absolute`);
        assert.ok(!seen.has(link.path), `duplicate route ${link.path}`);
        seen.add(link.path);
        const canonical = link.path
          .split('/')
          .map((segment) => (/^\[.*\]$/.test(segment) ? '[]' : segment))
          .join('/');
        assert.ok(pages.has(canonical), `no page for ${link.path} (looked for ${canonical})`);
        if (link.path.includes('[')) {
          assert.equal(link.href, undefined, `dynamic ${link.path} must not be a dead link`);
        } else {
          assert.equal(link.href, link.path, `static ${link.path} is navigable`);
        }
      }
    }
    ok('route ownership: every spec route maps to exactly one existing page');
  }

  // 3. Page stays thin and composes the storefront home island.
  // (screenshot/0_home/home.md replaces the Hub entry at `/`; the Hub island
  // remains available at its component path and passes its own contracts.)
  {
    const page = readFileSync('apps/frontend/app/page.tsx', 'utf8');
    assert.ok(
      page.includes('StorefrontHomepage') || page.includes('HubWorkspace'),
      'page renders a thin home island',
    );
    assert.ok(page.includes('export const metadata'), 'page keeps metadata');
    assert.ok(!page.includes('SECTIONS'), 'old inline link list removed');
    assert.ok(existsSync(`${HUB_DIR}/HubWorkspace.tsx`), 'HubWorkspace island remains present');
    ok('page.tsx is a thin server entry with metadata');
  }

  // 4. Design tokens + responsive breakpoints + safe area (CSS only).
  {
    const css = readFileSync(`${HUB_DIR}/hub.module.css`, 'utf8');
    for (const marker of [
      'var(--primary-color',
      'var(--accent-color',
      'var(--font-tenant',
      'env(safe-area-inset-bottom)',
      'prefers-reduced-motion',
      'max-width: 767px',
      'min-width: 768px) and (max-width: 1279px',
      'grid-template-columns: 244px minmax(0, 1fr)',
      'grid-template-columns: repeat(2, minmax(0, 1fr))',
      'grid-template-columns: minmax(0, 1fr) 320px',
    ]) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    // Desktop hides the mobile bar, mobile shows it.
    assert.match(css, /\.bottomNav\s*\{[^}]*display:\s*none/s, 'bottom nav hidden by default');
    assert.match(css, /@media \(max-width: 767px\)[\s\S]*\.bottomNav[\s\S]*?display:\s*flex/, 'mobile shows bottom nav');
    ok('tokens, 3 breakpoints, safe-area and reduced-motion in CSS');
  }

  // 5. Five states + real data wiring in the panel hook.
  {
    const hook = readFileSync(`${HUB_DIR}/use-hub-panel.ts`, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(hook.includes(`'${state}'`), `state ${state}`);
    }
    assert.ok(hook.includes("useState<HubPanelState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(hook.includes("fetch('/api/v1/infra/golive'"), 'reads the public readiness BFF');
    assert.ok(hook.includes("fetch('/api/v1/payment/receiving-banks'"), 'reads the bank whitelist');
    assert.ok(hook.includes('retry'), 'exposes retry');
    assert.ok(!/localStorage|sessionStorage/.test(hook), 'no token/persistence in client state');
    ok('5-state machine with real readiness + bank fetch and retry');
  }

  // 6. Accessibility markers and the three right-panel widgets.
  {
    const workspace = readFileSync(`${HUB_DIR}/HubWorkspace.tsx`, 'utf8');
    assert.equal((workspace.match(/<h1/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(workspace.includes('<main'), 'main landmark');
    assert.ok(workspace.includes('href="#hub-main"'), 'skip link');
    assert.ok(workspace.includes('aria-live="polite"'), 'results announce politely');
    assert.ok(workspace.includes('aria-label="ปิดเมนู"'), 'scrim is labelled');
    assert.ok(workspace.includes("event.key === '/'") && workspace.includes("toLowerCase() === 'k'"), 'keyboard shortcut');
    assert.ok(workspace.includes('data-state={panel.state}'), 'state exposed for styling/tests');

    const chrome = readFileSync(`${HUB_DIR}/HubChrome.tsx`, 'utf8');
    for (const marker of ['htmlFor="hub-search"', 'aria-label="หมวดของ Hub"', 'aria-label="เมนูลัด"', 'aria-current', 'role="group"']) {
      assert.ok(chrome.includes(marker), `chrome missing ${marker}`);
    }

    const panel = readFileSync(`${HUB_DIR}/HubInsightPanel.tsx`, 'utf8');
    for (const widget of ['Live Compliance Activity', 'Slip Approval Statistics', 'Annex Receiving Bank Whitelist']) {
      assert.ok(panel.includes(widget), `panel missing ${widget}`);
    }
    assert.ok(panel.includes('role="alert"'), 'error is announced');
    ok('a11y landmarks/labels/shortcuts + 3 right-panel widgets');
  }

  // 7. Zero new dependencies; no raw hex in the TSX layer (token-only).
  {
    const imports = new Set<string>();
    for (const file of readdirSync(HUB_DIR).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) {
      const src = readFileSync(join(HUB_DIR, file), 'utf8');
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) imports.add(match[1]);
      const withoutComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(withoutComments), `raw hex in ${file} (use CSS vars)`);
    }
    for (const dep of imports) {
      const allowed = dep.startsWith('.') || dep === 'react' || dep === 'next';
      assert.ok(allowed, `unexpected dependency ${dep}`);
    }
    assert.ok(!imports.has('@line/liff'), 'hub does not pull the LINE SDK');
    assert.ok(existsSync(`${HUB_DIR}/hub.module.css`), 'css module exists');
    ok('zero new dependencies and token-only component styling');
  }

  console.log(`\nPhase166-hub contracts: ${passed} groups passed`);
}

main();
