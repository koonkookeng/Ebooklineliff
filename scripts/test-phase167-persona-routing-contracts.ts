// SSOT — Persona-separated post-login routing contracts.
// Run: node node_modules/tsx/dist/cli.mjs --tsconfig apps/backend/tsconfig.json scripts/test-phase167-persona-routing-contracts.ts
//
// Verifies CLIENT / CREATOR / ADMIN accounts land on their own frontend:
//   MEMBER                          -> /storefront
//   SELLER / INSTRUCTOR             -> /merchant
//   SUPER_ADMIN / FINANCE_ADMIN ... -> /admin
// across shared resolver, LIFF handshake, QR handoff, email magic link and the
// frontend auth surfaces, plus that all three persona frontends exist.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolvePersonaNext, resolveRoleLanding } from '../packages/shared/src/schemas/web-auth.schema';
import { hashNonce } from '../apps/backend/src/modules/auth/qr-sync/domain/value-objects/ephemeral-nonce.vo';
import { AuthorizeQrSessionUseCase } from '../apps/backend/src/modules/auth/qr-sync/application/use-cases/authorize-qr-session.use-case';
import { LiffAuthService } from '../apps/backend/src/modules/auth/liff-auth.service';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const TENANT = '123e4567-e89b-12d3-a456-426614174000';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

async function main(): Promise<void> {
  // 1. Shared role -> landing resolver.
  {
    assert.equal(resolveRoleLanding('MEMBER'), '/storefront');
    assert.equal(resolveRoleLanding('SELLER'), '/merchant');
    assert.equal(resolveRoleLanding('INSTRUCTOR'), '/merchant');
    assert.equal(resolveRoleLanding('SUPER_ADMIN'), '/admin');
    assert.equal(resolveRoleLanding('FINANCE_ADMIN'), '/admin');
    assert.equal(resolveRoleLanding('CONTENT_MODERATOR'), '/admin');
    assert.equal(resolveRoleLanding('SUPPORT_STAFF'), '/admin');
    assert.equal(resolveRoleLanding(null), '/storefront');
    assert.equal(resolveRoleLanding(undefined), '/storefront');

    // Generic rich-menu / root defaults never keep creators/admins on client home.
    assert.equal(resolveRoleLanding('MEMBER', '/storefront'), '/storefront');
    assert.equal(resolveRoleLanding('SELLER', '/storefront'), '/merchant');
    assert.equal(resolveRoleLanding('SUPER_ADMIN', '/storefront'), '/admin');
    assert.equal(resolveRoleLanding('SELLER', '/'), '/merchant');
    assert.equal(resolveRoleLanding('SUPER_ADMIN', '/library'), '/admin');
    assert.equal(resolveRoleLanding('SELLER', '/library'), '/merchant');
    assert.equal(resolveRoleLanding('MEMBER', '/library'), '/library');

    // Same-persona deep links are preserved; cross-persona ones fall home.
    assert.equal(resolveRoleLanding('SELLER', '/merchant/products?tab=1'), '/merchant/products?tab=1');
    assert.equal(resolveRoleLanding('SUPER_ADMIN', '/admin/users'), '/admin/users');
    assert.equal(resolveRoleLanding('MEMBER', '/merchant'), '/storefront');
    assert.equal(resolveRoleLanding('SELLER', '/admin/users'), '/merchant');
    assert.equal(resolveRoleLanding('SUPER_ADMIN', '/merchant'), '/admin');

    // Open-redirect / auth-loop guards (including query variants).
    assert.equal(resolveRoleLanding('SELLER', '//evil.example'), '/merchant');
    assert.equal(resolveRoleLanding('SELLER', 'https://evil.example'), '/merchant');
    assert.equal(resolveRoleLanding('SELLER', '/login'), '/merchant');
    assert.equal(resolveRoleLanding('SELLER', '/auth/line'), '/merchant');
    assert.equal(resolveRoleLanding('SUPER_ADMIN', '/storefront?tenant=x'), '/admin?tenant=x');
    assert.equal(resolveRoleLanding('SELLER', '/?tenant=x'), '/merchant?tenant=x');
    assert.equal(resolveRoleLanding('MEMBER', '/storefront?tenant=x'), '/storefront?tenant=x');
    assert.equal(resolveRoleLanding('SELLER', '/auth/line?next=/x'), '/merchant');
    ok('shared resolveRoleLanding maps roles, preserves same-persona deep links, blocks open redirects');

    // Explicit persona tabs use the same scoping (no cross-persona storefront).
    assert.equal(resolvePersonaNext('CLIENT', '/storefront'), '/storefront');
    assert.equal(resolvePersonaNext('CREATOR', '/storefront'), '/merchant');
    assert.equal(resolvePersonaNext('ADMIN', '/storefront?tenant=x'), '/admin?tenant=x');
    assert.equal(resolvePersonaNext('ADMIN', '/?tenant=x'), '/admin?tenant=x');
    assert.equal(resolvePersonaNext('CREATOR', undefined), '/merchant');
    assert.equal(resolvePersonaNext('CREATOR', '/merchant/products?tab=1'), '/merchant/products?tab=1');
    assert.equal(resolvePersonaNext('CREATOR', '/admin'), '/merchant');
    assert.equal(resolvePersonaNext('CLIENT', '/library'), '/library');
    assert.equal(resolvePersonaNext('ADMIN', '/library'), '/admin');
    ok('resolvePersonaNext keeps explicit persona tabs on their own frontend');
  }

  // 2. Backend LIFF handshake returns role-based next + user.role.
  {
    const makeService = (role: string) => {
      const session = {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        sessionId: 'session-id',
        expiresIn: 900,
        user: {
          id: 'user-1',
          displayName: 'Test',
          avatarUrl: null,
          email: null,
          role,
          tenantId: TENANT,
        },
      };
      const auth = {
        provisionWebIdentity: async () => ({
          user: {
            id: 'user-1',
            displayName: 'Test',
            avatarUrl: null,
            email: null,
            lineUserId: 'U123',
            role,
            tenantId: TENANT,
          },
          isNew: false,
          linked: false,
        }),
        createSessionForUser: async () => session,
      };
      const webAuth = { resolveTenantId: async () => TENANT };
      const adapter = {
        verifyIdToken: async () => ({
          sub: 'U123',
          aud: 'CH-TEST',
          name: 'Test',
          picture: null,
          email: null,
        }),
      };
      const prisma = {};
      return new LiffAuthService(
        prisma as never,
        auth as never,
        webAuth as never,
        adapter as never,
      );
    };

    const cases: Array<[string, string]> = [
      ['MEMBER', '/storefront'],
      ['SELLER', '/merchant'],
      ['INSTRUCTOR', '/merchant'],
      ['SUPER_ADMIN', '/admin'],
      ['FINANCE_ADMIN', '/admin'],
      ['CONTENT_MODERATOR', '/admin'],
      ['SUPPORT_STAFF', '/admin'],
    ];
    for (const [role, expected] of cases) {
      const res = await makeService(role).processLiffHandshake(
        { idToken: 'x'.repeat(32), tenantId: TENANT },
        { clientIp: '127.0.0.1', userAgent: 'test' },
      );
      assert.equal(res.user.role, role);
      assert.equal(res.next, expected, `LIFF next for ${role}`);
    }
    ok('LIFF handshake next follows MEMBER/CREATOR/ADMIN role');
  }

  // 3. QR desktop handoff carries role + next.
  {
    for (const [role, expected] of [
      ['MEMBER', '/storefront'],
      ['SELLER', '/merchant'],
      ['SUPER_ADMIN', '/admin'],
    ] as const) {
      const code = 'one-time-code';
      const state = {
        status: 'AUTHORIZED',
        tenantId: TENANT,
        oneTimeCodeHash: hashNonce(code),
        authorizedUserId: 'user-1',
      };
      const cache = {
        consume: async () => state,
        read: async () => state,
        writeRaw: async () => undefined,
        transition: async () => state,
      };
      const prisma = {
        user: {
          findUnique: async () => ({
            id: 'user-1',
            lineUserId: 'U123',
            email: 'u@example.com',
            role,
          }),
        },
        session: { create: async () => ({ id: 'session-1', refreshToken: 'r' }) },
        userDeviceSession: { create: async () => ({}) },
        authAuditLog: { create: async () => ({}) },
        qrSessionNonce: { updateMany: async () => ({}) },
      };
      const tokens = {
        issueDualToken: () => ({ accessToken: 'a', refreshToken: 'r', expiresIn: 900 }),
      };
      const gateway = { broadcast: async () => undefined };
      const useCase = new AuthorizeQrSessionUseCase(
        prisma as never,
        cache as never,
        tokens as never,
        gateway as never,
      );
      const result = await useCase.complete({
        qrToken: 'qr-token',
        code,
        deviceFingerprint: 'fp',
        ipAddress: '127.0.0.1',
        userAgent: 'test',
      });
      assert.equal(result.role, role);
      assert.equal(result.next, expected, `QR next for ${role}`);
    }
    ok('QR desktop completion returns role + persona next');
  }

  // 4. Backend source wiring: email magic link generic next + QR response fields.
  {
    const emailService = read('apps/backend/src/modules/auth/services/email-auth.service.ts');
    assert.ok(emailService.includes('resolveRoleLanding(provisioned.user.role, record.next)'), 'magic link role landing');

    const webAuthService = read('apps/backend/src/modules/auth/services/web-auth.service.ts');
    assert.ok(
      webAuthService.includes('resolveRoleLanding(provisioned.user.role, record.next)'),
      'generic OAuth callback role landing',
    );

    const controller = read(
      'apps/backend/src/modules/auth/qr-sync/presentation/controllers/qr-auth-webhook.controller.ts',
    );
    assert.ok(controller.includes('role: result.role') && controller.includes('next: result.next'), 'QR response exposes role/next');

    const richMenu = read('scripts/ops/line-rich-menu.mjs');
    assert.ok(richMenu.includes('https://miniapp.line.me/${liffId}?next='), 'rich menu opens LIFF root with next');
    assert.ok(richMenu.includes("liffUrl('/storefront')"), 'rich menu links client storefront home');
    assert.ok(richMenu.includes("liffUrl('/library')"), 'rich menu links client library');
    ok('Rich Menu URLs target client home + library through LIFF auto-login');
  }

  // 5. Frontend flows route by role instead of hard-coded /storefront or /admin.
  {
    const liff = read('apps/frontend/components/auth/LiffAutoLogin.tsx');
    assert.ok(liff.includes('resolveRoleLanding(session?.user?.role'), 'root LIFF auto-login role routing');
    assert.ok(!liff.includes("params.get('next') ?? '/storefront'"), 'root LIFF no longer forces storefront');

    const lineAuto = read('apps/frontend/app/auth/line/auto-login.tsx');
    assert.ok(lineAuto.includes('resolveRoleLanding(session?.user?.role'), 'rich-menu LIFF auto-login role routing');
    assert.ok(lineAuto.includes('const requestedNext = next ? safeDestination(next) : null'), 'explicit next optional');
    assert.ok(!lineAuto.includes("persona: 'client'"), 'rich-menu external-browser fallback is not forced to client');
    assert.ok(!lineAuto.includes('`/login/client?'), 'rich-menu fallback login page is generic');

    const emailVerify = read('apps/frontend/app/api/auth/email/verify/route.ts');
    assert.ok(emailVerify.includes('resolveRoleLanding(session.user?.role, session.next)'), 'magic link role routing');

    const lineFlow = read('apps/frontend/components/auth/LineAuthFlow.tsx');
    assert.ok(lineFlow.includes('resolveRoleLanding(role)'), 'auth page role routing');

    const qr = read('apps/frontend/components/auth/desktop-qr-login.tsx');
    assert.ok(qr.includes('resolveRoleLanding(handoff?.role'), 'QR desktop role routing');
    assert.ok(!qr.includes("window.location.href = '/admin'"), 'QR no longer hardcodes admin');

    const success = read('apps/frontend/app/login/success/page.tsx');
    assert.ok(success.includes('personaForRole(profile?.role)'), 'success page derives persona from role');
    assert.ok(success.includes('destination={destination}'), 'success passes destination');

    const loginPage = read('apps/frontend/app/login/page.tsx');
    assert.ok(loginPage.includes('personaExplicit={Boolean(params.persona)}'), 'generic login marked non-explicit');

    const panel = read('apps/frontend/app/login/login-panel.tsx');
    assert.ok(panel.includes('if (personaExplicit) params.set(\'persona\', persona)'), 'generic OAuth omits forced persona');
    assert.ok(panel.includes('persona={personaExplicit ? persona : undefined}'), 'generic password omits forced persona');

    const callback = read('apps/frontend/app/api/auth/callback/[provider]/route.ts');
    assert.ok(callback.includes('resolveRoleLanding(session.user?.role, session.next)'), 'OAuth callback role fallback');

    const password = read('apps/frontend/app/api/auth/password/login/route.ts');
    assert.ok(password.includes('resolveRoleLanding(session.user?.role, session.next)'), 'password BFF role fallback');
  }

  // 6. All three persona frontends (and their login/signup entries) exist.
  {
    for (const path of [
      'apps/frontend/app/(liff)/storefront/page.tsx',
      'apps/frontend/app/(dashboard)/merchant/page.tsx',
      'apps/frontend/app/(admin)/admin/page.tsx',
      'apps/frontend/app/(liff)/layout.tsx',
      'apps/frontend/app/(dashboard)/layout.tsx',
      'apps/frontend/app/(admin)/layout.tsx',
      'apps/frontend/app/login/[persona]/page.tsx',
      'apps/frontend/app/signup/[persona]/page.tsx',
    ]) {
      assert.ok(existsSync(path), `missing persona frontend file: ${path}`);
    }
    ok('Client /storefront, Creator /merchant, Admin /admin + persona login/signup surfaces exist');
  }

  console.log(`\nPhase167-persona-routing contracts: ${passed} groups passed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
