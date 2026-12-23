// SSOT Phase 166 + screenshot/5_scanlogin/5_scanlogin.md (allpage.md หน้า 5/92).
// Canonical: scripts/test-phase166-scanlogin-contracts.ts
// Run: npx tsx scripts/test-phase166-scanlogin-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/scan-login/page.tsx';
const FLOW = 'apps/frontend/components/auth/ScanLoginFlow.tsx';
const CSS = 'apps/frontend/components/auth/scan-login.module.css';
const SPEC = 'screenshot/5_scanlogin/5_scanlogin.md';

function main(): void {
  assert.ok(existsSync(PAGE), 'scan-login page exists');
  assert.ok(existsSync(FLOW), 'scan-login flow exists');
  assert.ok(existsSync(CSS), 'scan-login css exists');

  const page = readFileSync(PAGE, 'utf8');
  const flow = readFileSync(FLOW, 'utf8');
  const css = readFileSync(CSS, 'utf8');

  // 1. Thin server page mounts the client flow.
  {
    assert.ok(page.includes('import { ScanLoginFlow }'), 'page imports the flow');
    assert.ok(page.includes('<ScanLoginFlow'), 'page mounts the flow');
    assert.ok(page.includes('await searchParams'), 'page reads the deep-link params');
    assert.ok(page.includes('params.qrToken'), 'qrToken comes from the URL');
    assert.ok(page.includes('first(params.e)'), 'envelope comes from ?e=');
    assert.ok(page.includes('first(params.tenant)'), 'tenant comes from the URL/header');
    assert.ok(page.includes('await headers()'), 'server reads request headers');
    assert.ok(page.includes('x-forwarded-for') && page.includes('x-real-ip'), 'client IP is available for masking');
    assert.ok(!page.includes("'use client'"), 'page stays a server component');
    assert.ok(flow.startsWith('// SSOT') && flow.includes("'use client'"), 'flow is the client component');
    ok('page: thin server shell mounts ScanLoginFlow with qrToken/e/tenant');
  }

  // 2. Five mandatory states.
  {
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(flow.includes(`'${state}'`), `state ${state}`);
    }
    assert.ok(flow.includes('aria-live="polite"'), 'status is announced');
    assert.ok(flow.includes('role="status"'), 'status region');
    assert.ok(flow.includes('role="alert"'), 'errors are announced');
    assert.ok(flow.includes('aria-busy={status ==='), 'busy state exposed');
    assert.ok(flow.includes('aria-pressed={camera.torchOn}'), 'flash is a toggle');
    ok('states: LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR with live regions');
  }

  // 3. Mobile camera + upload fallback that never crashes.
  {
    assert.ok(flow.includes('navigator.mediaDevices?.getUserMedia'), 'camera feature-detected');
    assert.ok(flow.includes('getUserMedia('), 'camera requested on demand');
    assert.ok(flow.includes('BarcodeDetector'), 'native QR detection, no new lib');
    assert.ok(flow.includes('type="file"'), 'file input fallback');
    assert.ok(flow.includes('accept="image/*"'), 'image picker');
    assert.ok(flow.includes("'UNSUPPORTED'"), 'unsupported camera state');
    assert.ok(flow.includes('applyConstraints') && flow.includes('torch'), 'flash control');
    assert.ok(flow.includes('facingMode'), 'camera switch');
    assert.ok(flow.includes('catch'), 'camera + detector failures handled');
    ok('mobile: camera preview, flash/switch, upload fallback, unsupported-safe');
  }

  // 4. Approve / deny wired to the real intents.
  {
    assert.ok(flow.includes('confirmQrSessionAuth'), 'confirm mutation');
    assert.ok(flow.includes('rejectQrSessionAuth'), 'reject mutation');
    assert.ok(flow.includes('/api/graphql'), 'GraphQL endpoint');
    assert.ok(flow.includes('Authorization: `Bearer ${accessToken}`'), 'session token only in the header');
    assert.ok(flow.includes('/auth/qr/'), 'desktop scan notify + PIN step-up kept');
    assert.ok(flow.includes('deviceFingerprint'), 'device fingerprint sent with the intent');
    assert.ok(!flow.includes('>{accessToken}'), 'token never rendered');
    ok('actions: approve/deny via GraphQL, token header-only, scan + PIN kept');
  }

  // 5. Masked data only.
  {
    assert.ok(flow.includes('function maskIp('), 'IP masker');
    assert.ok(flow.includes('function maskToken('), 'token masker');
    assert.ok(flow.includes('function sessionLabel('), 'session label');
    assert.ok(flow.includes('maskIp(clientIp)'), 'IP rendered masked');
    assert.ok(flow.includes('maskToken(activeToken)'), 'token rendered masked');
    assert.ok(!flow.includes('{clientIp}'), 'raw IP never rendered');
    assert.ok(!flow.includes('{qrToken}'), 'raw QR token never rendered');
    ok('privacy: IP + token masked, no raw PII in JSX');
  }

  // 6. Three breakpoint layouts + Sovereign tokens.
  {
    for (const marker of [
      '.mobileStage',
      '.tabletCard',
      '.desktopCard',
      '@media (min-width: 768px)',
      '@media (min-width: 1200px)',
    ]) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    assert.ok(
      css.indexOf('.mobileStage') < css.indexOf('@media (min-width: 768px)'),
      'mobile is the primary (mobile-first) layout',
    );
    for (const marker of [
      'var(--primary-color',
      'var(--accent-color',
      'var(--font-tenant',
      'env(safe-area-inset-top)',
      'env(safe-area-inset-bottom)',
      'prefers-reduced-motion',
      'min-height: 44px',
    ]) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    assert.ok(css.includes('.corner'), 'glowing corner frame');
    assert.ok(css.includes('@keyframes scanSweep'), 'scan sweep animation');
    ok('css: mobile camera / tablet approval / desktop explainer, tokens, safe-area, 44px');
  }

  // 7. Token-only styling.
  {
    assert.ok(css.includes('.monoToken'), 'mono token class');
    const block = css.slice(css.indexOf('.monoToken'));
    assert.ok(block.includes('font-family: var(--font-mono'), 'monospace token');
    assert.ok(block.includes('text-overflow: ellipsis'), 'token truncates');
    assert.ok(block.includes('overflow: hidden'), 'token never overflows');
    assert.ok(block.includes('white-space: nowrap'), 'token never wraps');
    assert.ok(flow.includes('className={styles.monoToken}'), 'token uses the mono class');
    ok('tokens: monospace + ellipsis + nowrap, never raw');
  }

  // 8. Accessible structure + Thai copy.
  {
    assert.equal((flow.match(/<h1/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(flow.includes('<main'), 'main landmark');
    assert.ok(flow.includes('สแกน QR'), 'Thai heading');
    assert.ok(flow.includes('อนุมัติเข้าสู่ระบบ'), 'Thai approve copy');
    assert.ok(flow.includes('ปฏิเสธคำขอ'), 'Thai deny copy');
    assert.ok(flow.includes('อัปโหลดรูป QR'), 'Thai upload copy');
    assert.ok(flow.includes('<h2'), 'card sub-headings');
    ok('a11y: one h1, main landmark, Thai copy');
  }

  // 9. Zero new dependencies.
  {
    for (const [file, src] of [
      [PAGE, page],
      [FLOW, flow],
    ] as const) {
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const dep = match[1];
        assert.ok(
          dep.startsWith('.') || dep === 'react' || dep === 'next' || dep.startsWith('next/'),
          `${file} imports ${dep}`,
        );
      }
    }
    ok('zero new dependencies');
  }

  // 10. Design spec exists and covers all three breakpoints.
  {
    assert.ok(existsSync(SPEC), 'scan-login spec exists');
    const spec = readFileSync(SPEC, 'utf8');
    for (const marker of ['Mobile (390px)', 'Tablet (1024px)', 'Desktop (1440px)']) {
      assert.ok(spec.includes(marker), `spec covers ${marker}`);
    }
    ok('spec: 5_scanlogin.md covers mobile/tablet/desktop');
  }

  console.log(`\nPhase166-scanlogin contracts: ${passed} groups passed`);
}

main();
