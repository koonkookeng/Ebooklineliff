// SSOT screenshot/8_sandbox/sandbox.md + screenshot/allpage.md page 8/92.
// Contracts for the LINE review sandbox redesign.
// Run: npx tsx scripts/test-phase166-sandbox-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  CONTEXT_HEADERS,
  LINE_REVIEW_CHECKLIST,
  SANDBOX_BANNER,
  SANDBOX_SCENARIOS,
  SANDBOX_SHELLS,
  SANDBOX_STATES,
  buildReviewBundle,
  createTraceId,
  maskTenantId,
  sanitizeDiagnostics,
  simulateScenario,
} from '../apps/frontend/components/sandbox/sandbox-model';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const SANDBOX_DIR = 'apps/frontend/components/sandbox';
const PAGE = 'apps/frontend/app/(liff)/sandbox/page.tsx';
const WORKBENCH = `${SANDBOX_DIR}/SandboxWorkbench.tsx`;
const CSS = `${SANDBOX_DIR}/sandbox.module.css`;
const MODEL = `${SANDBOX_DIR}/sandbox-model.ts`;

function main(): void {
  const workbench = readFileSync(WORKBENCH, 'utf8');
  const page = readFileSync(PAGE, 'utf8');
  const css = readFileSync(CSS, 'utf8');
  const model = readFileSync(MODEL, 'utf8');

  // 1. Sandbox banner on every breakpoint.
  {
    for (const part of ['SANDBOX', 'LINE REVIEW ENVIRONMENT', 'MOCK/ISOLATED']) {
      assert.ok(SANDBOX_BANNER.includes(part), `banner missing ${part}`);
    }
    assert.ok(workbench.includes('{SANDBOX_BANNER}'), 'workbench renders the banner');
    assert.equal((workbench.match(/<h1/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(workbench.includes('<main'), 'main landmark');
    ok('banner: SANDBOX • LINE REVIEW ENVIRONMENT • MOCK/ISOLATED, one h1, main landmark');
  }

  // 2. Six scenarios.
  {
    assert.equal(SANDBOX_SCENARIOS.length, 6, 'six scenarios');
    const ids = new Set(SANDBOX_SCENARIOS.map((scenario) => scenario.id));
    assert.equal(ids.size, 6, 'scenario ids are unique');
    for (const label of [
      'LIFF Handshake',
      'Flex/Service Msg',
      'Slip Dual-Layer Mock',
      'HR-06 Tolerance',
      'QR Login Bridge',
      'PDPA Consent',
    ]) {
      assert.ok(
        SANDBOX_SCENARIOS.some((scenario) => scenario.label === label),
        `missing scenario ${label}`,
      );
    }
    assert.ok(workbench.includes('SANDBOX_SCENARIOS.map'), 'nav renders every scenario');
    assert.ok(SANDBOX_SCENARIOS.every((scenario) => scenario.payload.mock === true), 'payloads labelled mock');
    ok('6 scenarios: handshake, flex, slip, HR-06, QR bridge, PDPA (all mock payloads)');
  }

  // 3. Five-state switch.
  {
    assert.deepEqual([...SANDBOX_STATES], ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']);
    assert.ok(workbench.includes('SANDBOX_STATES.map'), 'state buttons map the 5 states');
    assert.ok(workbench.includes('data-tone={STATE_TONES[option]}'), 'state tones wired');
    assert.ok(workbench.includes('aria-live="polite"'), 'state announced');
    for (const state of SANDBOX_STATES) {
      assert.ok(workbench.includes(`state === '${state}'`), `preview renders ${state}`);
    }
    assert.ok(model.includes('simulateScenario'), 'local simulation lives in the model');
    ok('5 states: LIFF_INIT / IDLE / LOADING / SUCCESS / ERROR switch + live region');
  }

  // 4. Six context headers.
  {
    assert.equal(CONTEXT_HEADERS.length, 6, 'six headers');
    assert.deepEqual(
      CONTEXT_HEADERS.map((header) => header.key),
      ['X-Persona-Type', 'X-2FA-Verified', 'X-Locale', 'X-Currency', 'X-Country', 'X-Idempotency-Key'],
    );
    assert.ok(workbench.includes('headers.map'), 'header editor renders every header');
    assert.ok(workbench.includes('updateHeader'), 'header values are editable');
    ok('6 context headers rendered and editable');
  }

  // 5. Web portal / LINE Mini App shell switch.
  {
    assert.deepEqual([...SANDBOX_SHELLS], ['WEB_PORTAL', 'LINE_MINI_APP']);
    assert.ok(workbench.includes('SANDBOX_SHELLS.map'), 'shell switch maps both shells');
    assert.ok(workbench.includes("shell === 'WEB_PORTAL'"), 'web chrome branch');
    assert.ok(workbench.includes('LINE Mini App'), 'LINE chrome branch');
    assert.ok(workbench.includes('aria-pressed={shell === option}'), 'shell switch is a toggle');
    ok('shell switch: Web Portal ↔ LINE Mini App preview');
  }

  // 6. Review bundle copy.
  {
    const bundle = buildReviewBundle({
      scenarioId: 'hr06-tolerance',
      state: 'SUCCESS',
      shell: 'LINE_MINI_APP',
      payload: { mock: true },
      headers: [{ key: 'X-Locale', value: 'th-TH' }],
      traceId: 'trace-test-1',
      circuitBreaker: { layer1: 'CLOSED', layer2: 'CLOSED' },
      exportedAt: '2026-01-01T00:00:00.000Z',
    });
    const parsed = JSON.parse(bundle) as {
      meta: { banner: string; mode: string };
      scenario: string;
      request: { headers: Record<string, string> };
      observability: { traceId: string; circuitBreaker: { layer2: string } };
    };
    assert.equal(parsed.meta.banner, SANDBOX_BANNER);
    assert.equal(parsed.meta.mode, 'MOCK/ISOLATED');
    assert.equal(parsed.scenario, 'hr06-tolerance');
    assert.equal(parsed.request.headers['X-Locale'], 'th-TH');
    assert.equal(parsed.observability.traceId, 'trace-test-1');
    assert.equal(parsed.observability.circuitBreaker.layer2, 'CLOSED');
    assert.ok(workbench.includes('Copy Review Bundle'), 'copy button present');
    assert.ok(workbench.includes('navigator.clipboard'), 'copies to the clipboard');
    ok('review bundle: scenario + headers + trace + circuit, copied from the inspector');
  }

  // 7. Diagnostics sanitizer masks secrets.
  {
    const raw = {
      accessToken: 'mock-access-token-9f2c1d',
      nested: { clientSecret: 'super-secret-value', bankAccountNumber: '1234567890' },
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.signature',
      log: 'token eyJhbGciOiJIUzI1NiJ9.payload.signature',
      note: 'card 4111111111111111',
      safe: 'hello-tenant',
    };
    const safe = sanitizeDiagnostics(raw) as typeof raw;
    const serialized = JSON.stringify(safe);
    assert.ok(!serialized.includes('mock-access-token-9f2c1d'), 'access token masked');
    assert.ok(!serialized.includes('super-secret-value'), 'client secret masked');
    assert.ok(!serialized.includes('1234567890'), 'bank account masked');
    assert.ok(!serialized.includes('4111111111111111'), 'card number masked');
    assert.ok(!serialized.includes('eyJhbGciOiJIUzI1NiJ9'), 'jwt masked');
    assert.equal(safe.safe, 'hello-tenant', 'non-sensitive values preserved');
    assert.ok(safe.nested.bankAccountNumber.endsWith('7890'), 'last 4 kept for support');
    assert.equal(raw.nested.bankAccountNumber, '1234567890', 'input is not mutated');
    assert.ok(workbench.includes('sanitizeDiagnostics'), 'export runs the sanitizer');
    assert.ok(workbench.includes('Export Diagnostics (Sanitized)'), 'export button present');
    ok('diagnostics: token / secret / bank account / card / jwt masked, input untouched');
  }

  // 8. Production guard (server-side).
  {
    assert.ok(page.includes('NEXT_PUBLIC_ENABLE_REVIEW_SANDBOX'), 'feature flag checked');
    assert.ok(page.includes("process.env.NODE_ENV !== 'production'"), 'non-production is open');
    assert.ok(page.includes("'PLATFORM_EXEC_OPS'") && page.includes("'SYSTEM_OPERATOR_SUPPORT'"), 'allowed roles');
    assert.ok(page.includes('cookies()'), 'reads the session server-side');
    assert.ok(page.includes('auth/web/me'), 'resolves the role from the backend');
    assert.ok(page.includes('โหมดทดสอบถูกปิด'), 'friendly denied card');
    assert.ok(page.includes('กลับหน้าหลัก'), 'denied card offers a way back');
    assert.ok(!page.includes("'use client'"), 'page stays a server component');
    ok('guard: production blocked unless flag or allowed role, server-side denied card');
  }

  // 9. Three breakpoint layouts.
  {
    assert.ok(css.includes('grid-template-columns: 244px minmax(0, 1fr) 360px'), 'desktop 3-zone grid');
    assert.ok(css.includes('@media (max-width: 1024px)'), 'tablet breakpoint');
    assert.ok(css.includes('@media (max-width: 767px)'), 'mobile breakpoint');
    assert.ok(css.includes('.drawerToggle') && css.includes(".inspector[data-open='true']"), 'tablet drawer');
    assert.ok(workbench.includes('x-sandbox-mode') && workbench.includes('circuit-breaker'), 'drawer shows response headers + circuit');
    assert.ok(css.includes('.bottomSheet') && css.includes(".bottomSheet[data-open='true']"), 'mobile bottom sheet');
    assert.ok(css.includes('.pill') && css.includes('.mobileDock'), 'floating sandbox pill');
    assert.ok(css.includes('env(safe-area-inset-top)') && css.includes('env(safe-area-inset-bottom)'), 'safe-area frame');
    assert.ok(css.includes('prefers-reduced-motion'), 'reduced motion respected');
    ok('layouts: desktop workbench / tablet tabs+drawer / mobile safe-area + sheet + pill');
  }

  // 10. Token-only styling.
  {
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `css missing ${token}`);
    }
    assert.ok(css.includes('min-height: 44px'), '44px touch targets');
    assert.ok(!/className="[^"]*(bg-|text-|flex |grid |p-\d|w-\d)/.test(workbench), 'no Tailwind utilities in the workbench');
    assert.ok(!/<img\b/.test(workbench), 'inline SVG only, no raster assets');
    assert.ok(workbench.includes('<svg'), 'icons are inline svg');
    ok('tokens: primary/accent/font-tenant, 44px targets, no Tailwind, inline SVG');
  }

  // 11. Zero new dependencies.
  {
    for (const file of [MODEL, WORKBENCH, PAGE]) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const dep = match[1];
        assert.ok(
          dep.startsWith('.') ||
            dep === 'react' ||
            dep === 'next' ||
            dep.startsWith('next/') ||
            dep === '@repo/shared',
          `${file} imports ${dep}`,
        );
      }
    }
    assert.ok(existsSync(CSS), 'css module exists');
    assert.ok(model.includes('Zero new deps'), 'documented');
    ok('zero new dependencies (react / next / @repo/shared / relative only)');
  }

  // 12. Spec file exists.
  {
    const spec = 'screenshot/8_sandbox/sandbox.md';
    assert.ok(existsSync(spec), 'sandbox spec exists');
    const text = readFileSync(spec, 'utf8');
    assert.ok(text.includes('SANDBOX'), 'spec covers the banner');
    assert.ok(text.includes('1440px') && text.includes('1024px') && text.includes('390px'), 'spec covers 3 breakpoints');
    assert.ok(LINE_REVIEW_CHECKLIST.length >= 6, 'checklist has the LINE review items');
    assert.ok(maskTenantId('ebook-liff').includes('••••'), 'tenant id is masked for the pill');
    assert.match(createTraceId('hr06-tolerance', 0), /^trace-[a-z0-9]+-0$/);
    assert.equal(simulateScenario('hr06-tolerance', { hr06: { score: 0.99, threshold: 0.95 } }).state, 'SUCCESS');
    assert.equal(simulateScenario('hr06-tolerance', { hr06: { score: 0.5, threshold: 0.95 } }).state, 'ERROR');
    assert.equal(simulateScenario('pdpa-consent', { consent: { granted: false } }).circuitBreaker.layer2, 'HALF_OPEN');
    ok('spec exists (3 breakpoints), masked tenant, trace id, HR-06/PDPA simulation');
  }

  console.log(`\nPhase166-sandbox contracts: ${passed} groups passed`);
}

main();
