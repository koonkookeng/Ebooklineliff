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
    assert.ok(panel.includes("provider: 'line'") || panel.includes("requestOAuthStart('line')"), 'LINE provider');
    assert.ok(panel.includes("provider: 'google'") || panel.includes("requestOAuthStart('google')"), 'Google provider');
    assert.ok(panel.includes("fetch('/api/auth/email/start'") || panel.includes('/api/auth/email/start'), 'email magic link endpoint');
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

    assert.ok(page.includes('personaForRole') && page.includes('personaHomePath'), 'success routes by account role');
    assert.ok(page.includes('destination={destination}'), 'role destination passed to the countdown');

    const redirect = readFileSync(`${LOGIN_DIR}/success/success-redirect.tsx`, 'utf8');
    assert.ok(redirect.includes('router.replace(destination)'), 'progress bar leads to the role persona frontend');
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

  // 5. /auth LINE handshake card.
  {
    const page = readFileSync('apps/frontend/app/(liff)/auth/page.tsx', 'utf8');
    assert.ok(page.includes('LineAuthFlow') && page.includes('Suspense'), 'auth page keeps the flow');
    assert.ok(page.includes('liff-splash'), 'branded fallback persists (no white screen)');
    assert.ok(page.includes('resolvedParams.tenant ??'), 'tenant query overrides the header hint');

    const flow = readFileSync('apps/frontend/components/auth/LineAuthFlow.tsx', 'utf8');
    assert.ok(flow.includes('LineAuthStatusCard') && flow.includes('LineOAPromptModal'), 'card + OA modal');

    const card = readFileSync('apps/frontend/components/auth/LineAuthStatusCard.tsx', 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(card.includes(`  ${state}:`), `progress map covers ${state}`);
    }
    assert.ok(card.includes('role="img"') && card.includes('aria-label={`ความคืบหน้า'), 'ring is labelled');
    assert.ok(card.includes('aria-live="polite"') && card.includes('aria-busy={busy}'), 'card announces state');
    assert.ok(card.includes("href: '/consent'"), 'PDPA links to consent');
    assert.ok(card.includes('maskUserId') && !/\{profile\.userId\}/.test(card), 'LINE id is masked');
    assert.ok(!card.includes('accessToken') && !card.includes('idToken'), 'no tokens in the card');

    const hook = readFileSync('apps/frontend/hooks/useLineAuthAndFriendship.ts', 'utf8');
    assert.ok(hook.includes('profile: LineAuthProfile') && hook.includes('captureProfile'), 'profile is exposed, not discarded');
    assert.ok(/isInClient[\s\S]{0,300}setStatus\('IDLE'\)/.test(hook), 'external browser does not bounce to LIFF login');

    const css = readFileSync('apps/frontend/components/auth/line-auth.module.css', 'utf8');
    for (const marker of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant', 'env(safe-area-inset-bottom)', 'prefers-reduced-motion', '@media (max-width: 480px)']) {
      assert.ok(css.includes(marker), `auth css missing ${marker}`);
    }
    ok('/auth: 5-state handshake card, masked profile, PDPA link, no LIFF bounce outside LINE');
  }

  // 6. QR cross-login surface.
  {
    const page = readFileSync('apps/frontend/app/(web)/auth/qr-login/page.tsx', 'utf8');
    assert.ok(page.includes('DesktopQrLogin'), 'page mounts the QR container');
    assert.ok(page.includes('href="/login"') && page.includes('href="/scan-login"'), 'email + scan fallbacks');
    assert.ok(page.includes('styles.shell') && page.includes('styles.mobileCta'), 'split shell + mobile approval CTA');

    const display = readFileSync('apps/frontend/components/auth/qr-code-display.tsx', 'utf8');
    for (const state of ['INIT', 'PENDING', 'SCANNED', 'SUCCESS', 'EXPIRED', 'ERROR']) {
      assert.ok(display.includes(`'${state}'`), `display state ${state}`);
    }
    assert.ok(display.includes('strokeDashoffset'), 'countdown ring');
    assert.ok(display.includes('aria-live="polite"') && display.includes('role="status"'), 'status announced');
    assert.ok(display.includes('pinDisplay'), 'PIN step-up block');
    assert.ok(!/className="[^"]*(bg-white|text-gray|flex )/.test(display), 'no Tailwind classes (plain CSS module)');

    const container = readFileSync('apps/frontend/components/auth/desktop-qr-login.tsx', 'utf8');
    assert.ok(container.includes('EventSource') && container.includes('doneRef'), 'SSE + one-time completion kept');
    assert.ok(container.includes('onRefresh'), 'refresh wired');

    const css = readFileSync('apps/frontend/components/auth/qr-login.module.css', 'utf8');
    for (const marker of ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant', 'env(safe-area-inset-bottom)', 'prefers-reduced-motion', '@media (max-width: 767px)']) {
      assert.ok(css.includes(marker), `qr css missing ${marker}`);
    }
    ok('/auth/qr-login: split shell, 6 display states, countdown ring, PIN, fallbacks, tokens');
  }

  // 7. Zero new dependencies in the auth surfaces.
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
