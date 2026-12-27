// SSOT — Persona main-template account menu + logout contracts.
// Run: node node_modules/tsx/dist/cli.mjs --tsconfig apps/backend/tsconfig.json scripts/test-phase170-main-template-account-contracts.ts
//
// Verifies every persona main template exposes a familiar top-right account
// indicator (avatar/initials + display name) and a logout control wired to the
// session BFF (/api/auth/logout), with accessible menu semantics and mobile
// responsive placement.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

async function main(): Promise<void> {
  const menuPath = 'apps/frontend/components/main-template/AccountMenu.tsx';
  assert.ok(existsSync(menuPath), 'missing AccountMenu component');
  const menu = read(menuPath);

  // 1. Session hydration + identity display.
  {
    assert.ok(menu.includes("fetch('/api/auth/me'"), 'hydrates user from /api/auth/me');
    assert.ok(menu.includes('displayName'), 'displays user display name');
    assert.ok(menu.includes('avatarUrl'), 'supports user avatar');
    assert.ok(menu.includes('initialFor(user.displayName)'), 'has initials fallback when no avatar');
    assert.ok(menu.includes('roleLabel(user.role, resolvedPersona)'), 'shows persona/role label');
    assert.ok(menu.includes('setMemoryUser('), 'syncs in-memory session user');
    ok('account menu fetches current user and renders name/avatar/initials/role');
  }

  // 2. Logout action wired to BFF + persona login destination.
  {
    assert.ok(menu.includes("fetch('/api/auth/logout'"), 'calls logout BFF route');
    assert.ok(menu.includes("method: 'POST'"), 'logout uses POST');
    assert.ok(menu.includes('setMemoryUser(null)'), 'clears in-memory user');
    assert.ok(menu.includes('clearSessionCookie()'), 'clears client cookie cache');
    assert.ok(menu.includes('personaLoginPath(resolvedPersona)'), 'redirects to persona login');
    assert.ok(menu.includes('window.location.replace('), 'replaces history after logout');
    ok('logout revokes session through BFF and redirects to persona login');
  }

  // 3. Familiar accessible account menu semantics.
  {
    assert.ok(menu.includes('aria-haspopup="menu"'), 'trigger declares menu popup');
    assert.ok(menu.includes('aria-expanded={open}'), 'trigger exposes expanded state');
    assert.ok(menu.includes('aria-controls={menuId}'), 'trigger controls menu id');
    assert.ok(menu.includes('role="menu"'), 'dropdown has menu role');
    assert.ok(menu.includes('role="menuitem"'), 'items have menuitem role');
    assert.ok(menu.includes('aria-label={`บัญชีของ ${user.displayName}'), 'trigger has accessible name');
    assert.ok(menu.includes("e.key === 'Escape'"), 'Escape closes the menu');
    assert.ok(menu.includes("e.key === 'ArrowDown'"), 'arrow-key navigation available');
    assert.ok(menu.includes('ออกจากระบบ'), 'Thai logout label present');
    assert.ok(menu.includes("href=\"/profile\""), 'profile link in account menu');
    ok('account menu uses standard ARIA menu + keyboard/focus behavior');
  }

  // 4. All three persona main templates use the shared menu in the top-right actions.
  {
    const templates = read('apps/frontend/components/main-template/PersonaMainTemplates.tsx');
    assert.ok(templates.includes('<AccountMenu persona="CLIENT" />'), 'client template has AccountMenu');
    assert.ok(templates.includes('<AccountMenu persona="CREATOR" />'), 'creator template has AccountMenu');
    assert.ok(templates.includes('<AccountMenu persona="ADMIN" />'), 'admin template has AccountMenu');
    assert.ok(!templates.includes('href="/login/creator">เข้าสู่ระบบ Creator'), 'creator login pill replaced by account menu');
    assert.ok(!templates.includes('href="/login/admin">เข้าสู่ระบบ Admin'), 'admin login pill replaced by account menu');
    assert.ok(
      templates.indexOf('<AccountMenu persona="CLIENT" />') > templates.indexOf('className={s.topActions}'),
      'client menu lives in top bar actions',
    );
    assert.ok(
      templates.indexOf('<AccountMenu persona="CREATOR" />') > templates.indexOf('data-persona-template="CREATOR"'),
      'creator menu lives in creator shell',
    );
    assert.ok(
      templates.indexOf('<AccountMenu persona="ADMIN" />') > templates.indexOf('data-persona-template="ADMIN"'),
      'admin menu lives in admin shell',
    );
    ok('client, creator and admin main templates mount the account menu top-right');
  }

  // 5. Secondary creator/admin shells include the same account menu.
  {
    const dashboardShell = read('apps/frontend/components/dashboard/DashboardShell.tsx');
    assert.ok(dashboardShell.includes('<AccountMenu persona="CREATOR" />'), 'merchant DashboardShell shows account menu');

    const sovereignFrame = read('apps/frontend/components/dashboard/SovereignFrame.tsx');
    assert.ok(sovereignFrame.includes('<AccountMenu />'), 'SovereignFrame shows account menu');
    const frameAccountPos = sovereignFrame.indexOf('<AccountMenu />');
    assert.ok(frameAccountPos > sovereignFrame.indexOf('className={s.topbarRight}'), 'SovereignFrame menu in topbar right');
    ok('merchant/seller/builder frames expose the shared account menu');
  }

  // 6. Responsive + theme-aware styling.
  {
    const css = read('apps/frontend/components/main-template/persona-templates.module.css');
    for (const marker of [
      '.accountWrap',
      '.accountTrigger',
      '.accountAvatar',
      '.accountMeta',
      '.accountMenu',
      '.accountMenuItem',
      '.accountLogout',
      ':focus-visible',
      'min-height: 44px',
    ]) {
      assert.ok(css.includes(marker), `missing account menu style ${marker}`);
    }
    assert.match(css, /@media\s*\(min-width:\s*720px\)\s*\{[^}]*\.accountMeta\s*\{[^}]*display:\s*flex/s, 'desktop shows user name beside avatar');
    assert.match(css, /@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*?\.accountMenu\s*\{[\s\S]*?position:\s*fixed/s, 'mobile menu adapts to a bottom sheet');
    ok('account menu is accessible, responsive and uses persona/sovereign tokens');
  }

  console.log(`\nPhase170-main-template-account contracts: ${passed} groups passed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
