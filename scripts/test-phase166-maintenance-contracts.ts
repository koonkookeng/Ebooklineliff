// SSOT screenshot/7_maintain/maintainance.md (page 7/92) + design.md §3 tokens.
// Run: npx tsx scripts/test-phase166-maintenance-contracts.ts
// Covers: thin page entry, the real readiness fetch, no fabricated ETA, the
// three breakpoint layouts, five states, safe-area, accessible live region,
// token-only styling, zero new dependencies and the spec assets.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/maintenance/page.tsx';
const COMPONENT_DIR = 'apps/frontend/components/maintenance';
const COMPONENT = `${COMPONENT_DIR}/MaintenanceStatus.tsx`;
const CSS = `${COMPONENT_DIR}/maintenance.module.css`;
const SPEC_DIR = 'screenshot/7_maintain';

function main(): void {
  const page = readFileSync(PAGE, 'utf8');
  const src = readFileSync(COMPONENT, 'utf8');
  const css = readFileSync(CSS, 'utf8');

  // 1. The route stays a thin entry that mounts the maintenance island.
  {
    assert.ok(page.includes("from '../../../components/maintenance/MaintenanceStatus'"), 'page imports the island');
    assert.ok(page.includes('<MaintenanceStatus'), 'page mounts MaintenanceStatus');
    assert.ok(page.includes('<Suspense') && page.includes('MaintenanceFallback'), 'branded Suspense fallback');
    assert.ok(page.includes('export default function MaintenancePage'), 'default route export');
    assert.ok(!page.includes('/api/v1/infra/golive'), 'no data fetching in the route file');
    assert.ok(!page.includes('<h1'), 'heading lives in the island (one h1 overall)');
    ok('page: thin entry mounts the maintenance island with a branded fallback');
  }

  // 2. The feed is the real public readiness BFF, never the replica-only health.
  {
    assert.ok(src.includes("fetch('/api/v1/infra/golive'"), 'fetches the public readiness BFF');
    assert.ok(src.includes("cache: 'no-store'"), 'no cached readiness verdict');
    assert.ok(src.includes('signal: controller.signal'), 'abortable in-flight probe');
    assert.ok(src.includes('new AbortController()'), 'AbortController used');
    assert.ok(src.includes('snapshot.database') && src.includes('snapshot.redis') && src.includes('snapshot.r2'), 'db/redis/r2 rows');
    assert.ok(src.includes('ProductionHealthStatus'), 'status typed from the shared contract');
    assert.ok(!src.includes('/api/v1/infra/health'), 'not the replica-routing health proxy');
    ok('readiness: real /api/v1/infra/golive probe with db/redis/r2 and abort');
  }

  // 3. No fabricated ETA: a countdown only exists for a backend window.
  {
    assert.ok(src.includes('ไม่ทราบเวลาสิ้นสุด'), 'honest unknown copy');
    assert.ok(src.includes('maintenanceWindowFrom') && src.includes('maintenanceWindow'), 'documented backend window is the only source');
    assert.ok(src.includes('endsAt') && src.includes('startsAt'), 'window is validated from start/end');
    assert.ok(src.includes('formatCountdown'), 'HH:MM:SS formatter');
    assert.ok(src.includes('remainingMs === null ?'), 'unknown branch is explicit');
    assert.ok(src.includes('formatCountdown(remainingMs)'), 'countdown only renders from the derived remaining time');
    assert.ok(!src.includes('00:42:15'), 'no screenshot countdown hardcoded');
    assert.ok(!src.includes('04:00'), 'no hardcoded completion time');
    assert.ok(!/2026-12-24/.test(src), 'no hardcoded incident date');
    assert.ok(!/Date\.now\(\)\s*\+/.test(src), 'no synthetic countdown arithmetic');
    assert.match(css, /\.countdownUnknown\s*\{/, 'unknown state has its own style');
    ok('ETA: honest "ไม่ทราบเวลาสิ้นสุด" unless the backend sends a window');
  }

  // 4. Three breakpoint layouts live in CSS only.
  {
    assert.match(css, /\.layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.08fr\)\s+minmax\(360px,\s*0\.92fr\)/s, 'desktop 2-column');
    assert.ok(css.includes('@media (min-width: 768px) and (max-width: 1279px)'), 'tablet breakpoint');
    assert.ok(css.includes('@media (max-width: 767px)'), 'mobile breakpoint');
    assert.match(css, /@media \(min-width: 768px\) and \(max-width: 1279px\)[\s\S]*?\.layout\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/, 'tablet single centred column');
    assert.match(css, /\.progressBlock\s*\{[^}]*display:\s*none/s, 'progress is tablet-only (hidden by default)');
    assert.match(css, /@media \(min-width: 768px\) and \(max-width: 1279px\)[\s\S]*?\.progressBlock\s*\{[\s\S]*?display:\s*flex/, 'tablet shows progress');
    assert.match(css, /@media \(max-width: 767px\)[\s\S]*?\.actions\s*\{[\s\S]*?flex-direction:\s*column/, 'mobile stacks CTAs');
    assert.match(css, /@media \(max-width: 767px\)[\s\S]*?\.primaryCta,[\s\S]*?\.secondaryCta\s*\{[\s\S]*?width:\s*100%/, 'mobile CTAs are full width');
    ok('responsive: desktop 2-col, tablet centred card + progress, mobile stacked CTAs');
  }

  // 5. Exactly the five mandatory states, wired end to end.
  {
    assert.ok(
      src.includes("type MaintenanceState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';"),
      'state union is exactly the five mandatory states',
    );
    assert.ok(src.includes("useState<MaintenanceState>('LIFF_INIT')"), 'starts in LIFF_INIT');
    assert.ok(src.includes("current === 'LIFF_INIT' ? 'IDLE' : current"), 'LIFF_INIT transitions to IDLE');
    assert.ok(src.includes("if (state === 'IDLE') void probe()"), 'IDLE enters the probe');
    assert.ok(src.includes("setState('LOADING')"), 'LOADING while probing');
    assert.ok(src.includes("setState('SUCCESS')"), 'SUCCESS on a valid envelope');
    assert.ok(src.includes("setState('ERROR')"), 'ERROR on failure');
    assert.ok(src.includes('data-state={state}'), 'state exposed for styling/tests');
    ok('states: LIFF_INIT → IDLE → LOADING → SUCCESS | ERROR');
  }

  // 6. Safe-area adaptive shell on mobile.
  {
    for (const edge of ['top', 'bottom', 'left', 'right']) {
      assert.ok(css.includes(`env(safe-area-inset-${edge})`), `safe-area ${edge}`);
    }
    assert.match(css, /@media \(max-width: 767px\)[\s\S]*?env\(safe-area-inset-bottom\)/, 'safe-area padding in the mobile shell');
    ok('safe-area: all four insets on the mobile shell');
  }

  // 7. Accessibility: one h1, main landmark, live region, 44px targets.
  {
    assert.equal((src.match(/<h1/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(src.includes('<main'), 'main landmark');
    assert.ok(src.includes('role="status"'), 'status live region');
    assert.ok(src.includes('aria-live="polite"'), 'polite announcements');
    assert.ok(src.includes('aria-atomic="true"'), 'announcement is atomic');
    assert.ok(src.includes('aria-busy={busy}'), 'busy state announced');
    assert.ok(src.includes('role="progressbar"') && src.includes('aria-valuetext='), 'accessible progress');
    assert.ok(src.includes('aria-hidden="true"'), 'decorative glyphs hidden');
    assert.match(css, /min-height:\s*44px/, '44px touch targets');
    assert.ok(src.includes('aria-busy={state ==='), 'refresh button exposes loading');
    ok('a11y: one h1, main, polite live region, labelled progress, 44px targets');
  }

  // 8. Token-only styling (no Tailwind, no raw hex in the TSX layer).
  {
    for (const marker of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    assert.ok(css.includes('prefers-reduced-motion'), 'reduced motion respected');
    const withoutComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(withoutComments), 'no raw hex in the TSX layer');
    assert.ok(!/className="[^"]*(?:\bbg-|\btext-|\bflex\b|\bgrid\b)/.test(src), 'no Tailwind utility classes');
    ok('styling: tenant tokens, reduced motion, CSS module only');
  }

  // 9. Zero new dependencies.
  {
    const allowed = new Set(['react', '@repo/shared']);
    for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const dep = match[1];
      assert.ok(
        dep.startsWith('.') || dep.startsWith('next/') || dep === 'next' || allowed.has(dep),
        `unexpected dependency ${dep}`,
      );
    }
    assert.ok(src.includes("import styles from './maintenance.module.css'"), 'own CSS module');
    assert.ok(existsSync(COMPONENT), 'component exists');
    assert.ok(existsSync(CSS), 'css module exists');
    ok('dependencies: React + shared types + own CSS module only');
  }

  // 10. The design spec and its screenshot are present.
  {
    assert.ok(existsSync(`${SPEC_DIR}/maintainance.md`), 'maintenance spec exists');
    const spec = readFileSync(`${SPEC_DIR}/maintainance.md`, 'utf8');
    assert.ok(spec.includes('Desktop (1440px)'), 'spec covers desktop');
    assert.ok(spec.includes('Tablet (1024px)'), 'spec covers tablet');
    assert.ok(spec.includes('Mobile (390px)'), 'spec covers mobile');
    assert.ok(
      readdirSync(SPEC_DIR).some((file) => file.endsWith('.jpeg')),
      'reference screenshot exists',
    );
    const allpage = readFileSync('screenshot/allpage.md', 'utf8');
    assert.ok(allpage.includes('หน้า 7 / 92: /maintenance'), 'page 7/92 in the master inventory');
    ok('spec: maintainance.md, screenshot and allpage 7/92 are present');
  }

  console.log(`\nPhase166-maintenance contracts: ${passed} groups passed`);
}

main();
