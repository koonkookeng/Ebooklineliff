import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/verify/cert/[id]/page.tsx';
const CLIENT = 'apps/frontend/components/learning/VerifyCertClient.tsx';
const CSS = 'apps/frontend/components/learning/verify-cert.module.css';
const API = 'apps/frontend/app/api/certificate/verify/route.ts';

function main(): void {
  assert.ok(existsSync(PAGE), 'verify cert page exists');
  assert.ok(existsSync(CLIENT), 'verify cert client island exists');
  assert.ok(existsSync(CSS), 'verify cert css module exists');
  assert.ok(existsSync(API), 'certificate verify API proxy exists');

  const page = readFileSync(PAGE, 'utf8');
  const client = readFileSync(CLIENT, 'utf8');
  const css = readFileSync(CSS, 'utf8');
  const api = readFileSync(API, 'utf8');

  // 1. Thin server entry mounts client island.
  {
    assert.ok(page.includes("import { VerifyCertClient } from '../../../../../components/learning/VerifyCertClient'"), 'page imports client island');
    assert.ok(page.includes('<VerifyCertClient id={id} />'), 'page mounts VerifyCertClient');
    assert.ok(page.includes('await params'), 'page reads params on server');
    assert.ok(!page.includes("'use client'"), 'page stays a server component');
    assert.ok(client.startsWith("'use client'"), 'client island is a client component');
    assert.ok(page.includes('<main'), 'server missing-id fallback has main landmark');
    assert.ok(page.includes('<h1'), 'server missing-id fallback has h1');
    ok('page: thin server entry mounts VerifyCertClient (missing-id handled)');
  }

  // 2. Real backend wiring (no fake data).
  {
    assert.ok(client.includes('/api/certificate/verify?certNo='), 'client calls real certificate verify API');
    assert.ok(client.includes('encodeURIComponent(id)'), 'cert id encoded in query');
    assert.ok(client.includes("cache: 'no-store'"), 'verification fetch is no-store');
    assert.ok(client.includes('fetchCertData'), 'real fetch helper present');
    assert.ok(client.includes('void load()'), 'auto-loads verification');
    assert.ok(api.includes('/api/v1/certificate/verify?certNo='), 'API proxy forwards to backend verify endpoint');
    assert.ok(api.includes("process.env.BACKEND_URL ?? 'http://localhost:4000'"), 'API proxy uses BACKEND_URL');
    assert.ok(!client.includes('MOCK'), 'no mock data');
    assert.ok(!client.includes('FAKE'), 'no fake data');
    ok('wiring: real /api/certificate/verify proxy + backend forwarding, no fake data');
  }

  // 3. Certificate/verification/status markers.
  {
    for (const marker of [
      'certificateNo',
      'recipientName',
      'courseTitle',
      'issuedAt',
      'digitalSignatureHash',
      'isValid',
      'ตรวจสอบใบรับรองดิจิทัล',
      'ผลการตรวจสอบ',
      'VERIFIED',
      'INVALID',
      'Certificate No',
      'ลายเซ็นดิจิทัล',
      'data-ui-state={state}',
    ]) {
      assert.ok(client.includes(marker), `missing marker ${marker}`);
    }
    ok('markers: certificate/verification/status fields and Thai labels present');
  }

  // 4. Five mandatory states.
  {
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(client.includes(`'${state}'`), `state ${state} present`);
    }
    assert.ok(client.includes("setState('LOADING')"), 'loading transition present');
    assert.ok(client.includes("setState(result ? 'SUCCESS' : 'ERROR')"), 'success/error transition present');
    assert.ok(client.includes("aria-busy=\"true\""), 'busy state exposed');
    assert.ok(client.includes('role="alert"'), 'error announced');
    assert.ok(client.includes('aria-live="polite"'), 'status announced politely');
    assert.ok(client.includes('ลองตรวจสอบอีกครั้ง'), 'retry action present');
    assert.ok(client.includes('พร้อมตรวจสอบใบรับรอง'), 'IDLE state copy present');
    ok('states: LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR with transitions and aria');
  }

  // 5. Responsive 3 breakpoints in CSS.
  {
    const widthQueries = (css.match(/@media\s*\((?:min|max)-width:[^)]+\)/g) ?? []);
    assert.ok(widthQueries.length >= 3, `expected >=3 width breakpoints, got ${widthQueries.length}`);
    assert.ok(css.includes('min-width: 1440px'), 'desktop breakpoint 1440');
    assert.ok(css.includes('max-width: 1024px'), 'tablet breakpoint 1024');
    assert.ok(css.includes('max-width: 390px'), 'mobile breakpoint 390');
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area bottom inset');
    assert.ok(css.includes('env(safe-area-inset-left'), 'safe-area left inset');
    ok('css: 3 breakpoints (1440/1024/390) + safe-area');
  }

  // 6. Token-only styling + no Tailwind/icon libs.
  {
    for (const token of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant']) {
      assert.ok(css.includes(token), `css uses ${token}`);
    }
    assert.ok(css.includes('#070d1a'), 'deep navy slate present');
    assert.ok(css.includes('min-height: 44px'), '44px touch targets');
    assert.ok(!/\bclassName="[^"]*(?:mx-auto|flex|grid|grid-cols|text-lg|font-bold|bg-white|rounded-xl|p-4|mt-\d|px-|py-)/.test(client), 'client has no Tailwind utility class strings');
    assert.ok(!/\bclassName="[^"]*(?:mx-auto|flex|grid|grid-cols|text-lg|font-bold|bg-white|rounded-xl|p-4|mt-\d|px-|py-)/.test(page), 'page has no Tailwind utility class strings');
    assert.ok(!/lucide-react|@heroicons|react-icons|@mui\/icons|@iconify/.test(client), 'no icon libs in client');
    assert.ok(!/lucide-react|@heroicons|react-icons|@mui\/icons|@iconify/.test(page), 'no icon libs in page');
    assert.ok(client.includes("from './verify-cert.module.css'"), 'client uses CSS module');
    assert.ok(page.includes("from '../../../../../components/learning/verify-cert.module.css'"), 'page uses CSS module');
    ok('styling: token-based CSS vars, deep navy, 44px targets, no Tailwind/icon libs');
  }

  // 7. A11y + Thai copy + real routes.
  {
    assert.equal((client.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1 in client');
    assert.ok(client.includes('<main'), 'main landmark');
    assert.ok(client.includes('aria-label="เส้นทางนำทาง"'), 'breadcrumb nav label');
    assert.ok(client.includes('href="/library"'), 'real library link');
    assert.ok(client.includes('href="/support"'), 'real support link');
    assert.ok(client.includes('href="/dispute"'), 'real dispute link');
    assert.ok(!client.includes('href="/checkout"'), 'no unrelated checkout link');
    ok('a11y/copy: one h1, main landmark, Thai labels, real routes only');
  }

  // 8. Zero new dependencies.
  {
    for (const [file, src] of [[PAGE, page], [CLIENT, client]] as const) {
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const dep = match[1];
        const allowed =
          dep.startsWith('.') ||
          dep.startsWith('@/') ||
          dep === 'react' ||
          dep === 'next' ||
          dep.startsWith('next/') ||
          dep.startsWith('@repo/');
        assert.ok(allowed, `${file} imports unexpected dep ${dep}`);
      }
    }
    const pkg = JSON.parse(readFileSync('apps/frontend/package.json', 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    assert.ok(Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }).includes('next'), 'sanity: next exists');
    ok('zero new dependencies (local/react/next/@repo imports only)');
  }

  console.log(`\nPhase166-verify-cert contracts: ${passed} groups passed`);
}

main();
