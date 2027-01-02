/**
 * SSOT Phase 170 — Admin HQ PWA contracts.
 * Run: node node_modules/tsx/dist/cli.mjs scripts/test-phase170-admin-hq-pwa-contracts.ts
 * Covers: 18 routes, deny-by-default RBAC, 5-tab nav (slip href fixed), 30s
 * PDPA unmask lease + audit, field masking, Step-Up/reason-code precheck,
 * 6 headers/idempotency, no sensitive persistence, virtualized grid 48px,
 * AuditDrawer, Quick Triage >=48px, push payload hygiene without PII,
 * NetworkOnly SW policy and existing admin markers preserved.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import {
  ADMIN_FORBIDDEN_PUSH_FIELDS,
  ADMIN_HQ_DB_PERSISTENCE,
  ADMIN_MUTATION_REASON_CODES,
  ADMIN_NAV_TABS,
  ADMIN_PUSH_TRIGGERS,
  ADMIN_ROUTE_GROUPS,
  ALL_ADMIN_HQ_ROUTES,
  PDPA_UNMASK_LEASE_MS,
  QUICK_TRIAGE_MIN_TARGET_PX,
  canAccessAdminRoute,
  hasForbiddenAdminPushFields,
  isAdminNetworkOnlyPath,
  isFinancialSensitivePath,
  maskAccountNumber,
  maskEmail,
  maskNationalId,
  maskPdpaField,
  maskPhoneNumber,
  requiresStepUp,
  validateReasonCode,
} from '../apps/frontend/domain/admin-hq/admin-hq.types';
import {
  clearSensitiveMemory,
  createAdminApi,
  holdSensitiveMemory,
  readSensitiveMemory,
  registerSensitiveMemoryCleaner,
  buildAdminHeaders,
} from '../apps/frontend/infrastructure/admin-hq/admin-api-client';
import { PdpaUnmaskLease, sha256Hex } from '../apps/frontend/application/admin-hq/pdpa-unmask-lease';
import {
  advanceTriageConfirmation,
  precheckAdminMutation,
} from '../apps/frontend/application/admin-hq/admin-step-up-policy';
import {
  CROSS_PERSONA_GROUP_COUNTS,
  CROSS_PERSONA_ROUTE_GROUPS,
  buildCrossPersonaHeaders,
  crossPersonaGroupForPath,
  resolveCrossPersonaInspection,
} from '../apps/frontend/domain/admin-hq/cross-persona-inspection';

let passed = 0;
function ok(label: string): void {
  passed += 1;
  console.log(`  ✓ ${label}`);
}
function read(path: string): string {
  const candidates = [path, `apps/frontend/${path}`];
  const full = candidates.find((candidate) => existsSync(candidate));
  assert.ok(full, `missing ${path}`);
  return readFileSync(full, 'utf8');
}

function testDomain(): void {
  const files = [
    'apps/frontend/domain/admin-hq/admin-hq.types.ts',
    'apps/frontend/application/admin-hq/pdpa-unmask-lease.ts',
    'apps/frontend/application/admin-hq/admin-step-up-policy.ts',
    'apps/frontend/infrastructure/admin-hq/admin-api-client.ts',
    'apps/frontend/presentation/admin-hq/AdminBottomNav.tsx',
    'apps/frontend/presentation/admin-hq/AdminDataGridPro.tsx',
    'apps/frontend/presentation/admin-hq/AuditDrawer.tsx',
    'apps/frontend/presentation/admin-hq/PdpaUnmaskField.tsx',
    'apps/frontend/presentation/admin-hq/QuickTriageCard.tsx',
    'apps/frontend/presentation/admin-hq/AdminCircuitBreakerControl.tsx',
    'apps/frontend/presentation/admin-hq/AdminHqShell.tsx',
    'apps/frontend/presentation/admin-hq/admin-hq.module.css',
  ];
  for (const file of files) assert.ok(existsSync(file), `missing ${file}`);
  assert.equal(ALL_ADMIN_HQ_ROUTES.length, 18);
  assert.equal(Object.keys(ADMIN_ROUTE_GROUPS).length, 3);
  for (const route of [
    '/sandbox',
    '/admin/users',
    '/admin/kyc-queue',
    '/admin/kyc',
    '/moderation',
    '/users/[id]/inspector',
    '/hr-dashboard',
    '/admin/finance/clearing',
    '/admin/reconciliation',
    '/finance/receiving-banks',
    '/finance/slip-review',
    '/financial-clearinghouse',
    '/admin/analytics',
    '/dashboard/audit-logs',
    '/dashboard/storage-management',
    '/fulfillment/batch-print',
    '/notifications',
    '/super-admin/tenants',
  ]) {
    assert.ok((ALL_ADMIN_HQ_ROUTES as readonly string[]).includes(route), `missing ${route}`);
  }
  assert.equal(ADMIN_HQ_DB_PERSISTENCE, 'FORBIDDEN_FOR_FINANCE_KYC_PDPA');
  assert.equal(PDPA_UNMASK_LEASE_MS, 30_000);
  assert.equal(QUICK_TRIAGE_MIN_TARGET_PX, 48);
  assert.equal(ADMIN_NAV_TABS.length, 5);
  assert.deepEqual(
    ADMIN_NAV_TABS.map((tab) => tab.href),
    [
      '/admin',
      '/finance/slip-review',
      '/admin/kyc-queue',
      '/dashboard/storage-management',
      '/dashboard/audit-logs',
    ],
  );
  assert.ok(ADMIN_MUTATION_REASON_CODES.length >= 5);
  assert.ok(ADMIN_MUTATION_REASON_CODES.includes('CIRCUIT_BREAKER_OPEN'));
  for (const action of ['APPROVE_SLIP', 'REJECT_SLIP', 'CIRCUIT_BREAKER_TOGGLE', 'PDPA_UNMASK']) {
    assert.equal(requiresStepUp(action), true);
    assert.equal(precheckAdminMutation({ action, stepUpVerified: false, reasonCode: 'PDPA_UNMASK_JUSTIFIED', idempotencyKey: 'idem-12345678', confirmed: true }).allowed, false);
  }
  assert.equal(validateReasonCode('UNKNOWN'), false);
  assert.equal(validateReasonCode('SLIP_MISMATCH_MANUAL_REVIEW'), true);
  const triage0 = advanceTriageConfirmation({ step: 'SELECT', decision: null }, 'APPROVE', false);
  assert.equal(triage0.step, 'CONFIRM');
  const triage1 = advanceTriageConfirmation(triage0, 'APPROVE', false);
  assert.equal(triage1.step, 'STEP_UP');
  ok('domain: 18 routes, 5-tab nav, Step-Up/reason-code policy');
}

function testRbacAndNetworkOnly(): void {
  // Deny by default.
  assert.equal(canAccessAdminRoute('MEMBER', '/admin/users'), false);
  assert.equal(canAccessAdminRoute('UNKNOWN_ROLE', '/admin'), false);
  assert.equal(canAccessAdminRoute('SUPER_ADMIN', '/admin/users'), true);
  assert.equal(canAccessAdminRoute('FINANCE_ADMIN', '/finance/slip-review'), true);
  assert.equal(canAccessAdminRoute('FINANCE_ADMIN', '/admin/users'), false);
  assert.equal(canAccessAdminRoute('KYC_ADMIN', '/admin/kyc-queue'), true);
  assert.equal(canAccessAdminRoute('KYC_ADMIN', '/admin/finance/clearing'), false);
  assert.equal(canAccessAdminRoute('AUDITOR', '/dashboard/audit-logs'), true);
  assert.equal(canAccessAdminRoute('AUDITOR', '/finance/slip-review'), false);
  assert.equal(canAccessAdminRoute('SUPPORT_ADMIN', '/admin/users'), true);

  for (const path of [
    '/admin/users',
    '/admin/finance/clearing',
    '/finance/slip-review',
    '/api/v1/admin/audit/logs',
    '/api/v1/payout/123',
    '/api/v1/kyc/doc',
    '/api/v1/clearing/queue',
  ]) {
    assert.equal(isAdminNetworkOnlyPath(path), true, `expected NetworkOnly ${path}`);
    assert.equal(isFinancialSensitivePath(path), true, `expected sensitive ${path}`);
  }
  for (const path of ['/wallet', '/receipt/1', '/checkout/payment', '/ledger', '/slip/1', '/kyc', '/pdpa']) {
    assert.equal(isFinancialSensitivePath(path), true, `expected sensitive ${path}`);
  }
  assert.equal(isAdminNetworkOnlyPath('/storefront'), false);
  ok('RBAC deny-by-default + Financial/Admin NetworkOnly classification');
}

function testPdpaAndMasking(): void {
  assert.ok(maskEmail('somchai@example.com').includes('•'));
  assert.ok(maskEmail('somchai@example.com').endsWith('@example.com'));
  assert.ok(maskPhoneNumber('0812345678').endsWith('5678'));
  assert.ok(maskAccountNumber('1234567890').endsWith('7890'));
  assert.ok(maskNationalId('1101700203451').endsWith('3451'));
  assert.ok(maskPdpaField('name', 'Somchai Jaidee').includes('•'));
  assert.equal(maskPdpaField('email', null), '—');

  // Push payload hygiene.
  assert.equal(hasForbiddenAdminPushFields({ amount: 100 }), true);
  assert.equal(hasForbiddenAdminPushFields({ slipImageUrl: 'https://x/y.png' }), true);
  assert.equal(hasForbiddenAdminPushFields({ accountNumber: '123' }), true);
  assert.equal(hasForbiddenAdminPushFields({ traceId: 't-1', caseRef: 'c-1' }), false);
  assert.ok(ADMIN_FORBIDDEN_PUSH_FIELDS.includes('amount'));
  assert.ok(ADMIN_FORBIDDEN_PUSH_FIELDS.includes('slipImageUrl'));
  for (const trigger of ADMIN_PUSH_TRIGGERS) {
    for (const field of ADMIN_FORBIDDEN_PUSH_FIELDS) {
      assert.equal(field in trigger, false, `trigger ${trigger.type} leaks ${field}`);
    }
    if (trigger.requiresRbacCheck) assert.equal(typeof trigger.requiresRbacCheck, 'boolean');
  }
  ok('field-level PDPA masking + push payload hygiene');
}

async function testUnmaskLeaseAndSensitiveMemory(): Promise<void> {
  const events: Array<{ action: string; traceId: string; sha256Digest: string }> = [];
  let now = 1_000_000;
  const lease = new PdpaUnmaskLease({
    now: () => now,
    audit: (event) => {
      events.push({ action: event.action, traceId: event.traceId, sha256Digest: event.sha256Digest });
    },
    traceIdFactory: () => 'trace-pdpa-1',
  });
  const { state, audit } = await lease.request({
    actorId: 'admin-1',
    targetUserId: 'user-1',
    field: 'account',
    reasonCode: 'PDPA_UNMASK_JUSTIFIED',
  });
  assert.equal(state.active, true);
  assert.equal(state.expiresAt, now + 30_000);
  assert.ok(state.watermark?.includes('admin-1'));
  assert.ok(audit.sha256Digest.length > 0);
  assert.equal(lease.isVisibleFor('user-1', 'account'), true);
  assert.equal(lease.isVisibleFor('user-2', 'account'), false);
  assert.equal(lease.remainingMs() <= 30_000, true);

  now += 29_999;
  assert.equal(lease.isVisibleFor('user-1', 'account'), true);
  now += 2;
  assert.equal(lease.tick(), false);
  assert.equal(lease.isVisibleFor('user-1', 'account'), false);
  assert.ok(events.some((e) => e.action === 'PDPA_UNMASK_REQUESTED'));
  assert.ok(events.some((e) => e.action === 'PDPA_UNMASK_EXPIRED'));

  // Manual clear before expiry records remask.
  now = 2_000_000;
  const lease2 = new PdpaUnmaskLease({
    now: () => now,
    audit: (event) => events.push({ action: event.action, traceId: event.traceId, sha256Digest: event.sha256Digest }),
    traceIdFactory: () => 'trace-pdpa-2',
  });
  await lease2.request({
    actorId: 'admin-2',
    targetUserId: 'user-2',
    field: 'email',
    reasonCode: 'PDPA_UNMASK_JUSTIFIED',
  });
  lease2.clear('TENANT_SWITCH');
  assert.equal(lease2.getState().active, false);
  assert.ok(events.some((e) => e.action === 'PDPA_REMASKED'));
  assert.equal((await sha256Hex('abc')).length, 64);

  // Sensitive memory is RAM-only and cleared on logout/switch.
  holdSensitiveMemory('unmask', { account: '123' });
  assert.deepEqual(readSensitiveMemory('unmask'), { account: '123' });
  let cleaned = 0;
  const unregister = registerSensitiveMemoryCleaner(() => {
    cleaned += 1;
  });
  clearSensitiveMemory('logout');
  assert.equal(readSensitiveMemory('unmask'), null);
  assert.equal(cleaned, 1);
  unregister();
  ok('30s PDPA unmask lease, auto re-mask, audit + sensitive memory clear');
}

async function testAdminApiAndUI(): Promise<void> {
  const headers = buildAdminHeaders({
    tenantId: 'tenant-a',
    idempotencyKey: 'admin-idem-1',
    stepUpVerified: true,
  });
  for (const header of [
    'X-Persona-Type',
    'X-2FA-Verified',
    'X-Locale',
    'X-Currency',
    'X-Country',
    'X-Idempotency-Key',
  ]) {
    assert.ok(headers[header], `missing header ${header}`);
  }
  assert.equal(headers['X-Idempotency-Key'], 'admin-idem-1');
  assert.equal(headers['X-Tenant-Id'], 'tenant-a');

  const api = createAdminApi({ tenantId: 'tenant-a' });
  const noStep = await api.toggleCircuitBreaker(
    { open: true, reasonCode: 'CIRCUIT_BREAKER_OPEN' },
    { idempotencyKey: 'idem-12345678', stepUpVerified: false },
  );
  assert.equal(noStep.ok, false);
  assert.equal(noStep.error, 'STEP_UP_REQUIRED');
  const noReason = await api.toggleCircuitBreaker(
    { open: true, reasonCode: 'BOGUS' },
    { idempotencyKey: 'idem-12345678', stepUpVerified: true },
  );
  assert.equal(noReason.ok, false);
  assert.equal(noReason.error, 'REASON_CODE_REQUIRED');

  const apiSource = read('apps/frontend/infrastructure/admin-hq/admin-api-client.ts');
  assert.ok(apiSource.includes('X-Persona-Type'));
  assert.ok(apiSource.includes('clearSensitiveMemory'));
  assert.ok(!/localStorage|indexedDB|caches\.open/.test(apiSource.replace(/\/\/.*$/gm, '')), 'admin API must not persist sensitive data');

  const grid = read('apps/frontend/presentation/admin-hq/AdminDataGridPro.tsx');
  assert.ok(grid.includes('data-admin-grid-pro'));
  assert.ok(/virtual/i.test(grid));
  assert.ok(grid.includes('maskPdpaField'));
  assert.ok(grid.includes('rowHeight'));
  assert.ok(grid.includes('onBulk') || grid.includes('selected'));

  const drawer = read('apps/frontend/presentation/admin-hq/AuditDrawer.tsx');
  for (const field of ['traceId', 'sha256Digest', 'beforeDiffHash', 'afterDiffHash', 'actorId', 'role', 'action', 'targetId']) {
    assert.ok(drawer.includes(field), `AuditDrawer missing ${field}`);
  }
  assert.ok(drawer.includes('data-audit-drawer'));
  assert.ok(/copy|คัดลอก/i.test(drawer));

  const triage = read('apps/frontend/presentation/admin-hq/QuickTriageCard.tsx');
  assert.ok(triage.includes('48'));
  assert.ok(triage.includes('StepUpAuthSheet'));
  assert.ok(triage.includes('CONFIRM') || triage.includes('ยืนยัน'));
  assert.ok(/APPROVE|REJECT|HOLD/.test(triage));
  const css = read('apps/frontend/presentation/admin-hq/admin-hq.module.css');
  assert.ok(css.includes('48px'));
  assert.ok(css.includes('safe-area-inset-bottom'));
  assert.ok(css.includes('#D4AF37'));

  const nav = read('apps/frontend/presentation/admin-hq/AdminBottomNav.tsx');
  assert.ok(nav.includes('/finance/slip-review'));
  assert.ok(nav.includes('data-admin-bottom-nav'));
  const adminTabBar = read('apps/frontend/components/app-shell/BottomTabBar.tsx');
  assert.ok(adminTabBar.includes('/finance/slip-review'));
  const templates = read('apps/frontend/components/main-template/PersonaMainTemplates.tsx');
  assert.ok(templates.includes('AdminCircuitBreakerControl'));
  assert.ok(templates.includes('AdminBottomNav'));
  assert.ok(templates.includes('BottomTabBar persona="ADMIN"'));

  const slipWorkbench = read('apps/frontend/components/finance/SlipAuditWorkbench.tsx');
  assert.ok(slipWorkbench.includes('StepUpAuthSheet'));
  assert.ok(slipWorkbench.includes('decideSlip'));

  const sw = read('apps/frontend/public/sw.js');
  for (const marker of [
    'ADMIN_PUSH_TRIGGERS',
    'CIRCUIT_BREAKER_OPEN',
    '/admin/',
    '/finance/',
    '/api/v1/admin',
    '/api/v1/kyc',
    '/api/v1/clearing',
    '/dashboard/storage-management',
    '/finance/slip-review',
    '/admin/kyc-queue',
  ]) {
    assert.ok(sw.includes(marker), `SW missing ${marker}`);
  }
  ok('admin API Step-Up guards, grid/drawer/triage/nav integrations + SW markers');
}

function testCrossPersonaInspection(): void {
  assert.ok(CROSS_PERSONA_ROUTE_GROUPS.A.length >= 49, 'group A inspection routes');
  assert.equal(CROSS_PERSONA_ROUTE_GROUPS.B.length, 20, 'group B inspection routes');
  assert.ok(CROSS_PERSONA_GROUP_COUNTS.A >= 49);
  assert.equal(CROSS_PERSONA_GROUP_COUNTS.B, 20);

  assert.equal(crossPersonaGroupForPath('/library'), 'A');
  assert.equal(crossPersonaGroupForPath('/wallet'), 'A');
  assert.equal(crossPersonaGroupForPath('/merchant/products'), 'B');
  assert.equal(crossPersonaGroupForPath('/admin/users'), null);

  // Deny by default for unknown roles.
  assert.equal(resolveCrossPersonaInspection('MEMBER', '/library').allowed, false);
  assert.equal(resolveCrossPersonaInspection('UNKNOWN', '/library').allowed, false);
  // Read-only vs Step-Up Override.
  const ro = resolveCrossPersonaInspection('CONTENT_MODERATOR', '/library');
  assert.equal(ro.allowed, true);
  assert.equal(ro.mode, 'READ_ONLY');
  assert.equal(resolveCrossPersonaInspection('CONTENT_MODERATOR', '/merchant/products').allowed, false);
  const override = resolveCrossPersonaInspection('SUPER_ADMIN', '/wallet');
  assert.equal(override.allowed, true);
  assert.equal(override.mode, 'STEP_UP_OVERRIDE');

  const headers = buildCrossPersonaHeaders({
    role: 'SUPER_ADMIN',
    pathname: '/orders',
    traceId: 'trace-cross-1',
    idempotencyKey: 'idem-cross-12345678',
  });
  assert.ok(headers);
  assert.equal(headers['X-Persona-Type'], 'ADMIN_HQ');
  assert.equal(headers['X-Trace-Id'], 'trace-cross-1');
  for (const name of ['X-2FA-Verified', 'X-Locale', 'X-Currency', 'X-Country', 'X-Idempotency-Key']) {
    assert.ok(headers[name], `cross-persona missing ${name}`);
  }
  assert.equal(
    buildCrossPersonaHeaders({
      role: 'MEMBER',
      pathname: '/orders',
      traceId: 't',
      idempotencyKey: 'idem-1',
    }),
    null,
  );
  ok('cross-persona RBAC/ABAC inspection (groups A/B, Read-Only / Step-Up Override, ADMIN_HQ + traceId)');
}

function testLayoutAndRuntimeContracts(): void {
  const adminLayout = read('apps/frontend/app/(admin)/layout.tsx');
  for (const marker of [
    "export const dynamic = 'force-dynamic'",
    'TenantShellProvider',
    'StepUpAuthProvider',
    'AdminHqShell',
    'PersonaMainTemplate persona="ADMIN"',
  ]) {
    assert.ok(adminLayout.includes(marker), `(admin)/layout missing ${marker}`);
  }
  for (const layout of [
    'apps/frontend/app/(dashboard)/admin/layout.tsx',
    'apps/frontend/app/(web)/admin/layout.tsx',
    'apps/frontend/app/(web)/hr-dashboard/layout.tsx',
    'apps/frontend/app/(liff)/sandbox/layout.tsx',
  ]) {
    const src = read(layout);
    assert.ok(src.includes("export const dynamic = 'force-dynamic'"), `${layout} force-dynamic`);
    assert.ok(src.includes('AdminHqProviders'), `${layout} AdminHqProviders`);
  }

  const providers = read('apps/frontend/presentation/admin-hq/AdminHqProviders.tsx');
  for (const marker of ['TenantShellProvider', 'StepUpAuthProvider', 'AdminHqShell']) {
    assert.ok(providers.includes(marker), `AdminHqProviders missing ${marker}`);
  }
  const stepUp = read('apps/frontend/presentation/admin-hq/StepUpAuthProvider.tsx');
  for (const marker of ['StepUpAuthContext', 'StepUpAuthSheet', 'useStepUpAuth', 'openStepUp']) {
    assert.ok(stepUp.includes(marker), `StepUpAuthProvider missing ${marker}`);
  }
  const shell = read('apps/frontend/presentation/admin-hq/AdminHqShell.tsx');
  for (const marker of ['StateBoundary', 'clearSensitiveMemory', 'visibilitychange', 'pwa-tenant-switch', 'omni-apex-logout', 'idleContent']) {
    assert.ok(shell.includes(marker), `AdminHqShell missing ${marker}`);
  }

  // Route-segment no-store headers for finance/oversight + admin APIs.
  const nextConfig = read('apps/frontend/next.config.ts');
  for (const marker of [
    'async headers()',
    '/admin/:path*',
    '/finance/:path*',
    '/api/v1/admin/:path*',
    '/api/v1/kyc/:path*',
    '/api/v1/clearing/:path*',
    'no-store',
  ]) {
    assert.ok(nextConfig.includes(marker), `next.config missing ${marker}`);
  }

  const middleware = read('apps/frontend/middleware.ts');
  for (const marker of [
    'resolveCrossPersonaInspection',
    'ADMIN_HQ',
    'x-trace-id',
    'x-admin-inspection-mode',
    'isAdminRequest',
  ]) {
    assert.ok(middleware.includes(marker), `middleware missing ${marker}`);
  }

  // Real-time SLA pill wired to telemetry endpoint.
  const sla = read('apps/frontend/presentation/admin-hq/AdminSlaStatusPill.tsx');
  for (const marker of ['/api/v1/infra/health', 'Degraded', '99.9%+', "cache: 'no-store'", 'pollIntervalMs']) {
    assert.ok(sla.includes(marker), `SLA pill missing ${marker}`);
  }
  const templates = read('apps/frontend/components/main-template/PersonaMainTemplates.tsx');
  assert.ok(templates.includes('AdminSlaStatusPill'), 'Admin template uses real-time SLA pill');
  assert.ok(templates.includes('/api/notifications/badge'), 'Admin template loads server badge counts');
  assert.ok(templates.includes('badges={navBadges}'), 'Admin nav consumes server badges');

  // Responsive parity: 1024 icon rail + hybrid bottom nav, 1440 sidebar/drawer.
  const css = read('apps/frontend/presentation/admin-hq/admin-hq.module.css');
  assert.ok(css.includes('min-width: 1440px'));
  assert.ok(!/min-width: 1024px\)\s*\{[^}]*\.adminBottomNav\s*\{\s*display:\s*none/s.test(css));
  const personaCss = read('apps/frontend/components/main-template/persona-templates.module.css');
  for (const marker of ['64px', '240px', 'min-width: 1440px', 'max-width: 1439px']) {
    assert.ok(personaCss.includes(marker), `persona css missing ${marker}`);
  }

  // PDPA unmask: reason selection, visibilitychange auto-mask, audit digest.
  const field = read('apps/frontend/presentation/admin-hq/PdpaUnmaskField.tsx');
  for (const marker of ['visibilitychange', 'VISIBILITY_HIDDEN', 'ADMIN_MUTATION_REASON_CODES', 'StepUpAuthSheet', 'requestUnmask']) {
    assert.ok(field.includes(marker), `PdpaUnmaskField missing ${marker}`);
  }
  const leaseSource = read('apps/frontend/application/admin-hq/pdpa-unmask-lease.ts');
  assert.ok(leaseSource.includes('fallbackSha256Hex'), 'expiry/remask digests present');

  // Slip + KYC mutations: reason code + note + Step-Up + variance.
  const slip = read('apps/frontend/components/finance/SlipAuditWorkbench.tsx');
  for (const marker of ['ADMIN_MUTATION_REASON_CODES', 'reasonCode', 'variance', 'validateReasonCode', 'newAdminTraceId']) {
    assert.ok(slip.includes(marker), `SlipAuditWorkbench missing ${marker}`);
  }
  const kycControls = read('apps/frontend/presentation/admin-hq/KycDecisionControls.tsx');
  for (const marker of ['CreateAdmin', 'ADMIN_MUTATION_REASON_CODES', 'StepUpAuthSheet', 'decideKyc', 'reasonCode']) {
    assert.ok(kycControls.toLowerCase().includes(marker.toLowerCase()), `KycDecisionControls missing ${marker}`);
  }
  for (const page of [
    'apps/frontend/app/(admin)/admin/kyc-queue/page.tsx',
    'apps/frontend/app/(web)/admin/kyc/page.tsx',
  ]) {
    const src = read(page);
    assert.ok(src.includes('KycDecisionControls'), `${page} uses KycDecisionControls`);
    assert.ok(!src.includes('window.prompt'), `${page} has no window.prompt`);
  }

  // Admin headers identify as ADMIN_HQ and always carry a traceId.
  const adminHeaders = buildAdminHeaders({
    tenantId: 'tenant-a',
    idempotencyKey: 'idem-admin-hq',
    stepUpVerified: true,
  });
  assert.equal(adminHeaders['X-Persona-Type'], 'ADMIN_HQ');
  assert.ok(adminHeaders['X-Trace-Id'], 'admin headers missing traceId');

  // Mutations BFF forwards the 6 context headers.
  for (const route of [
    'apps/frontend/app/api/v1/admin/audit/append/route.ts',
    'apps/frontend/app/api/v1/admin/kyc/decide/route.ts',
    'apps/frontend/app/api/v1/admin/finance/[...path]/route.ts',
    'apps/frontend/app/api/v1/admin/clearing/settle/route.ts',
    'apps/frontend/app/api/v1/admin/reconciliation/approve/route.ts',
  ]) {
    assert.ok(read(route).includes('forwardContextHeaders'), `${route} forwards context headers`);
  }
  ok('layout/providers/force-dynamic/no-store/SLA/responsive/PDPA/KYC/ADMIN_HQ contracts');
}

async function main(): Promise<void> {
  console.log('Phase 170 — Admin HQ PWA contracts');
  testDomain();
  testRbacAndNetworkOnly();
  testPdpaAndMasking();
  await testUnmaskLeaseAndSensitiveMemory();
  await testAdminApiAndUI();
  testCrossPersonaInspection();
  testLayoutAndRuntimeContracts();
  console.log(`\n✅ Phase 170 contracts passed (${passed} groups)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
