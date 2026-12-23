// SSOT screenshot/2_login/login.md + design.md §3/§6 A1 — Auth surfaces contracts.
// Run: npx tsx scripts/test-phase166-auth-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const LOGIN_DIR = 'apps/frontend/app/login';

function main(): void {
  // 1. Providers: real flows only, no fake password grant.
  {
    const panel = readFileSync(`${LOGIN_DIR}/login-panel.tsx`, 'utf8');
    assert.ok(panel.includes("provider: 'line'"), 'LINE provider');
    assert.ok(panel.includes("provider: 'google'"), 'Google provider');
    assert.ok(panel.includes("fetch('/api/auth/email/start'"), 'email magic link endpoint');
    assert.ok(panel.includes('/auth/qr-login'), 'QR cross-login shortcut');
    assert.ok(!/type="password"/.test(panel), 'no fake password field (backend has no password grant)');
    assert.ok(!panel.includes('accessToken') && !panel.includes('refreshToken'), 'no token handling in UI');
    ok('login: LINE + Google + email OTP + QR, no fake password');
  }

  // 2. Five-state email form.
  {
    const panel = readFileSync(`${LOGIN_DIR}/login-panel.tsx`, 'utf8');
    for (const state of ['IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(panel.includes(`'${state}'`), `email state ${state}`);
    }
    assert.ok(panel.includes("role=\"status\""), 'status announced');
    assert.ok(panel.includes("role=\"alert\""), 'provider error announced');
    assert.ok(panel.includes('disabled={state ==='), 'loading/success disable the form');
    ok('login form: IDLE/LOADING/SUCCESS/ERROR with live regions');
  }

  // 3. Success page: session metadata only, never the token.
  {
    const page = readFileSync(`${LOGIN_DIR}/success/page.tsx`, 'utf8');
    assert.ok(page.includes('SESSION_COOKIE'), 'reads the session cookie server-side');
    assert.ok(page.includes('redirect(\'/login\')'), 'missing session redirects');
    assert.ok(page.includes('Authorization: `Bearer ${token}`'), 'token only in the server fetch header');
    assert.ok(!/\{token\}|token\}|JSON\.stringify\(token/.test(page.replace('${token}', '')), 'token value never rendered');
    assert.ok(page.includes('HttpOnly cookie'), 'storage metadata only');
    assert.ok(page.includes('ACCESS_MAX_AGE_SEC') && page.includes('REFRESH_MAX_AGE_SEC'), 'lifetimes from the SSOT constants');
    assert.ok(page.includes('maskEmail'), 'account is masked');
    assert.equal((page.match(/<h1/g) ?? []).length, 1, 'exactly one h1');

    const redirect = readFileSync(`${LOGIN_DIR}/success/success-redirect.tsx`, 'utf8');
    assert.ok(redirect.includes("router.replace('/')"), 'progress bar leads to the Hub');
    assert.ok(redirect.includes('role="progressbar"') && redirect.includes('aria-valuenow'), 'accessible progress');
    assert.ok(redirect.includes('clearInterval'), 'timer cleanup');
    assert.ok(readFileSync(`${LOGIN_DIR}/success/logout-button.tsx`, 'utf8').includes("fetch('/api/auth/logout'"), 'sign-out wired');
    ok('success: masked account, SSOT lifetimes, progress to Hub, no token leak');
  }

  // 4. Dark Sovereign theme + responsive breakpoints.
  {
    const css = readFileSync(`${LOGIN_DIR}/login.module.css`, 'utf8');
    for (const marker of [
      'var(--primary-color',
      'var(--accent-color',
      'var(--font-tenant',
      'grid-template-columns: minmax(0, 1.04fr) minmax(380px, 0.96fr)',
      '@media (max-width: 1024px)',
      '@media (max-width: 480px)',
      'env(safe-area-inset-top)',
      'env(safe-area-inset-bottom)',
      'prefers-reduced-motion',
    ]) {
      assert.ok(css.includes(marker), `css missing ${marker}`);
    }
    ok('theme tokens + desktop split / tablet card / mobile safe-area');
  }

  // 5. Zero new dependencies in the auth surfaces.
  {
    for (const file of ['login-panel.tsx', 'success/page.tsx', 'success/success-redirect.tsx', 'success/logout-button.tsx']) {
      const src = readFileSync(`${LOGIN_DIR}/${file}`, 'utf8');
      for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const dep = match[1];
        assert.ok(dep.startsWith('.') || dep === 'react' || dep === 'next' || dep.startsWith('next/'), `${file} imports ${dep}`);
      }
    }
    assert.ok(existsSync(`${LOGIN_DIR}/login.module.css`), 'css module exists');
    ok('zero new dependencies');
  }

  console.log(`\nPhase166-auth contracts: ${passed} groups passed`);
}

main();
