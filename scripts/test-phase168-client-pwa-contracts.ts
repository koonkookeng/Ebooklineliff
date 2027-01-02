/**
 * SSOT Phase 168 — Client PWA App contracts.
 * Run: node node_modules/tsx/dist/cli.mjs scripts/test-phase168-client-pwa-contracts.ts
 * Covers: 4-layer DDD modules, 6 context headers/traceId, IDB stores,
 * SlidingWindowCanvasReader memory/watermark/offline, mini player, step-up auth,
 * install/banner/nav, seller grouping + Drift Re-quote Guard, attribution lock,
 * zero stale finance offline fallback, SW matrix + 5 push triggers/deep links,
 * logout cache purge, and zero-new-dependency guardrails.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}
function read(path: string): string {
  const full = existsSync(path) ? path : `apps/frontend/${path}`;
  assert.ok(existsSync(full), `missing ${full}`);
  return readFileSync(full, 'utf8');
}

import {
  ALL_CLIENT_ROUTES,
  CACHE_POLICIES,
  CLIENT_PWA_DB_NAME,
  CLIENT_PWA_DB_VERSION,
  HR06_TOLERANCE_META,
  ROUTE_GROUPS,
} from '../apps/frontend/domain/client-pwa/constants/client-pwa.constants';
import {
  CartQuoteSchema,
  EntitlementSchema,
  ProgressSyncEventSchema,
  SellerTypeEnum,
  SlipStatusEnum,
} from '../apps/frontend/domain/client-pwa/schemas/client-pwa.schema';
import { clientFetch } from '../apps/frontend/infrastructure/client-pwa/api-client';

const FILES = {
  layout: 'apps/frontend/app/(client)/layout.tsx',
  liffLayout: 'apps/frontend/app/(liff)/layout.tsx',
  constants: 'apps/frontend/domain/client-pwa/constants/client-pwa.constants.ts',
  schema: 'apps/frontend/domain/client-pwa/schemas/client-pwa.schema.ts',
  installHook: 'apps/frontend/application/client-pwa/use-install-prompt.ts',
  progressHook: 'apps/frontend/application/client-pwa/use-progress-sync.ts',
  stepUpHook: 'apps/frontend/application/client-pwa/use-step-up-auth.ts',
  idb: 'apps/frontend/infrastructure/client-pwa/idb-client.ts',
  api: 'apps/frontend/infrastructure/client-pwa/api-client.ts',
  push: 'apps/frontend/infrastructure/client-pwa/push-client.ts',
  shell: 'apps/frontend/presentation/client-pwa/ClientAppShell.tsx',
  banner: 'apps/frontend/presentation/client-pwa/InstallBanner.tsx',
  nav: 'apps/frontend/presentation/client-pwa/BottomNavBar.tsx',
  reader: 'apps/frontend/presentation/client-pwa/SlidingWindowCanvasReader.tsx',
  mini: 'apps/frontend/presentation/client-pwa/StickyMiniVideoPlayer.tsx',
  stepSheet: 'apps/frontend/presentation/client-pwa/StepUpAuthSheet.tsx',
  pushHost: 'apps/frontend/presentation/client-pwa/PushAlertHost.tsx',
  css: 'apps/frontend/presentation/client-pwa/client-pwa.module.css',
  drift: 'apps/frontend/lib/checkout-drift.ts',
  cart: 'apps/frontend/components/cart/CartPageClient.tsx',
  cartStore: 'apps/frontend/stores/useCartStore.ts',
  checkout: 'apps/frontend/components/checkout/checkout-screen.tsx',
  address: 'apps/frontend/components/checkout/address-screen.tsx',
  payment: 'apps/frontend/app/(liff)/checkout/payment/payment-client.tsx',
  slip: 'apps/frontend/app/(liff)/checkout/slip-upload/slip-upload-client.tsx',
  dispute: 'apps/frontend/app/(liff)/dispute/page.tsx',
  disputeLib: 'apps/frontend/lib/dispute/dispute-client.ts',
  slipHook: 'apps/frontend/hooks/useSlipVerification.ts',
  checkoutLib: 'apps/frontend/lib/checkout.ts',
  preview: 'apps/frontend/components/preview/PreviewVaultClient.tsx',
  securePlayer: 'apps/frontend/components/learning/SecurePlayerWorkspace.tsx',
  courseLesson: 'apps/frontend/components/learning/CourseLessonClient.tsx',
  resolver: 'apps/frontend/lib/resolver.ts',
  resolveExp: 'apps/frontend/components/resolve/ResolveExperience.tsx',
  purge: 'apps/frontend/lib/pwa/cache-purge.ts',
  sw: 'apps/frontend/public/sw.js',
};

function testFilesAndDomain(): void {
  for (const file of Object.values(FILES)) assert.ok(existsSync(file), `missing ${file}`);
  assert.equal(CLIENT_PWA_DB_NAME, 'omni-apex-client-v1');
  assert.equal(CLIENT_PWA_DB_VERSION, 1);
  assert.equal(HR06_TOLERANCE_META.tolerancePercent, 0.05);
  assert.equal(CACHE_POLICIES.STATIC_ASSETS, 'CacheFirst');
  assert.equal(CACHE_POLICIES.CATALOG, 'StaleWhileRevalidate');
  assert.equal(CACHE_POLICIES.LIBRARY, 'NetworkFirst');
  assert.equal(CACHE_POLICIES.ORDERS, 'NetworkFirst');
  for (const key of ['CART', 'CHECKOUT', 'WALLET', 'RECEIPT', 'FINANCE'] as const) {
    assert.equal(CACHE_POLICIES[key], 'NetworkOnly', `${key} NetworkOnly`);
  }
  assert.ok(Object.keys(ROUTE_GROUPS).length >= 6, 'route groups present');
  assert.ok(ALL_CLIENT_ROUTES.length >= 49, `expected >=49 routes, got ${ALL_CLIENT_ROUTES.length}`);
  for (const route of [
    '/',
    '/storefront',
    '/catalog',
    '/pdp/[slug]',
    '/cart',
    '/checkout',
    '/checkout/payment',
    '/checkout/slip-upload',
    '/library',
    '/reader/[productId]',
    '/preview/[productId]',
    '/player/[lessonId]',
    '/dispute',
    '/profile',
    '/security/unusual-activity',
    '/flash-sale',
    '/live/[sessionId]',
    '/verify/certificate/[certificateNo]',
  ]) {
    assert.ok((ALL_CLIENT_ROUTES as readonly string[]).includes(route), `missing route ${route}`);
  }
  assert.ok(CartQuoteSchema.parse({
    quoteId: 'q1',
    items: [{ id: 'i1', productId: 'p1', title: 'Book', price: 100, quantity: 1 }],
    subtotal: 100,
    discount: 0,
    shipping: 0,
    tax: 0,
    total: 100,
    expiresAt: Date.now() + 1000,
  }).total === 100);
  assert.deepEqual(SlipStatusEnum.options, ['PENDING', 'APPROVED', 'REJECTED', 'HR06_REVIEW']);
  assert.deepEqual(SellerTypeEnum.options, ['1P_PLATFORM', '3P_BRAND', '3P_CREATOR']);
  assert.ok(EntitlementSchema, 'Entitlement schema re-exported');
  assert.equal(ProgressSyncEventSchema.parse({
    id: '00000000-0000-4000-8000-000000000001',
    tenantId: 'default',
    productId: 'p1',
    kind: 'EBOOK_PAGE',
    position: 12,
    idempotencyKey: 'idem-1',
    createdAt: Date.now(),
    retryCount: 0,
  }).position, 12);
  ok('domain schemas, constants, cache policies and client route groups');
}

async function testApiClient(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let capturedInit: RequestInit | undefined;
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    capturedInit = init;
    return new Response(JSON.stringify({ data: { ok: true }, traceId: 'trace-168' }), {
      status: 200,
      headers: { 'content-type': 'application/json', 'x-trace-id': 'trace-header' },
    });
  }) as typeof fetch;
  try {
    const res = await clientFetch<{ ok: boolean }>('/api/v1/test', {
      method: 'POST',
      body: JSON.stringify({ a: 1 }),
      idempotencyKey: 'idem-fixed',
      is2faVerified: true,
    });
    assert.equal(res.ok, true);
    assert.equal(res.data?.ok, true);
    assert.equal(res.traceId, 'trace-168');
    assert.ok(res.traceId);
    const headers = new Headers(capturedInit?.headers);
    for (const header of [
      'X-Persona-Type',
      'X-2FA-Verified',
      'X-Locale',
      'X-Currency',
      'X-Country',
      'X-Idempotency-Key',
    ]) {
      assert.ok(headers.get(header), `missing header ${header}`);
    }
    assert.equal(headers.get('X-Idempotency-Key'), 'idem-fixed');
    assert.equal(headers.get('X-2FA-Verified'), 'true');
  } finally {
    globalThis.fetch = originalFetch;
  }
  const src = read(FILES.api);
  for (const header of [
    'X-Persona-Type',
    'X-2FA-Verified',
    'X-Locale',
    'X-Currency',
    'X-Country',
    'X-Idempotency-Key',
  ]) assert.ok(src.includes(header), `api-client missing ${header}`);
  assert.ok(src.includes('traceId'));
  ok('clientFetch injects all 6 context headers and parses traceId');
}

function testInfrastructure(): void {
  const idb = read(FILES.idb);
  for (const marker of [
    'progress_queue',
    'preview_pages',
    'ui_prefs',
    'savePreviewPage',
    'getPreviewPage',
    'expiresAt',
    '86400000',
    'clearClientDb',
    'export async function clear',
    'setUiPref',
    'getUiPref',
  ]) assert.ok(idb.includes(marker), `idb-client missing ${marker}`);
  assert.ok(!idb.includes("from 'idb'"), 'no idb dependency');

  const push = read(FILES.push);
  for (const marker of [
    'NEXT_PUBLIC_VAPID_PUBLIC_KEY',
    'subscribeToPush',
    'unsubscribeFromPush',
    'setAppBadge',
    'clearAppBadge',
    'Notification.permission',
  ]) assert.ok(push.includes(marker), `push-client missing ${marker}`);
  assert.ok(!/Notification\.requestPermission\s*\(/.test(push), 'push never auto-prompts permission');
  assert.ok(!push.includes("from 'idb'"));
  ok('IndexedDB stores with 24h preview TTL/clear and VAPID push/badging bridge');
}

function testApplicationHooks(): void {
  const install = read(FILES.installHook);
  for (const marker of [
    'beforeinstallprompt',
    'display-mode: standalone',
    '7 * 24 * 60 * 60 * 1000',
    'localStorage',
    'promptInstall',
    'isIos',
  ]) assert.ok(install.includes(marker), `install hook missing ${marker}`);
  assert.ok(!/Notification\.requestPermission/.test(install));

  const progress = read(FILES.progressHook);
  for (const marker of [
    'enqueueProgress',
    'getProgressQueue',
    'removeProgressRecord',
    '/api/v1/progress/sync',
    'progress-sync',
    'CLIENT_PROGRESS_SYNC',
    'idempotencyKey',
    'flushQueue',
  ]) assert.ok(progress.includes(marker), `progress hook missing ${marker}`);
  assert.ok(progress.includes('clientFetch'), 'progress sync uses context-header client');

  const stepUp = read(FILES.stepUpHook);
  for (const marker of [
    '15 * 60 * 1000',
    'X-2FA-Verified',
    'requestOtp',
    'requestWebAuthn',
    'PublicKeyCredential',
    'navigator.credentials',
    '/api/v1/auth/2fa/otp/verify',
    'markVerified',
    'needsStepUp',
    'headerVerified === false',
  ]) assert.ok(stepUp.includes(marker), `step-up hook missing ${marker}`);
  ok('install prompt, progress queue/background sync and 15-min step-up hooks');
}

function testPresentation(): void {
  const layout = read(FILES.layout);
  for (const marker of ['TenantShellProvider', 'ClientAppShell', 'MiniPlayerHost']) {
    assert.ok(layout.includes(marker), `client layout missing ${marker}`);
  }
  assert.ok(read(FILES.liffLayout).includes('MiniPlayerHost'), 'liff layout mounts mini player host');

  const shell = read(FILES.shell);
  for (const marker of ['390,1024,1440', 'InstallBanner', 'BottomNavBar', 'ClientAppShell']) {
    assert.ok(shell.includes(marker), `ClientAppShell missing ${marker}`);
  }

  const banner = read(FILES.banner);
  for (const marker of ['useInstallPrompt', 'canInstall', 'data-install-banner', 'ติดตั้งแอป', 'dismiss']) {
    assert.ok(banner.includes(marker), `InstallBanner missing ${marker}`);
  }

  const nav = read(FILES.nav);
  for (const marker of [
    'หน้าแรก',
    'หมวดหมู่',
    'คลังของฉัน',
    'ตะกร้า',
    'โปรไฟล์',
    '/catalog',
    '/library',
    '/cart',
    '/profile',
    'navigator.vibrate',
    'vibrate(10)',
    'serverCartCount',
    'twoFaEnabled',
    'readerFullscreen',
    'fullscreenElement',
  ]) assert.ok(nav.includes(marker), `BottomNavBar missing ${marker}`);
  assert.ok(!nav.includes('/api/cart/items'), 'bottom nav never mutates local cart count');

  const reader = read(FILES.reader);
  for (const marker of [
    'currentPage - 1',
    'currentPage + 1',
    'URL.revokeObjectURL',
    'canvas.width = 0',
    'canvas.height = 0',
    '0.08',
    'maskUserId',
    'maskEmail',
    'trace',
    'new Date().toISOString()',
    'getPreviewPage',
    'savePreviewPage',
    '86_400_000',
    'previewLimit',
    'createImageBitmap',
    'new Set([center - 1, center + 1])',
  ]) assert.ok(reader.includes(marker), `SlidingWindowCanvasReader missing ${marker}`);

  const mini = read(FILES.mini);
  for (const marker of [
    'MiniPlayerHost',
    'broadcastMiniPlayerState',
    'closeMiniPlayerState',
    'enqueueProgress',
    'VIDEO_TIMESTAMP',
    '/player',
    'returnUrl',
    'progress',
    'sticky-mini-video-player',
    'state.tenantId',
  ]) assert.ok(mini.includes(marker), `mini player missing ${marker}`);
  assert.ok(read(FILES.securePlayer).includes('broadcastMiniPlayerState'), 'secure player broadcasts mini state');
  assert.ok(read(FILES.courseLesson).includes('broadcastMiniPlayerState'), 'course lesson broadcasts mini state');

  const sheet = read(FILES.stepSheet);
  for (const marker of [
    'StepUpAuthSheet',
    'requestWebAuthn',
    'requestOtp',
    'OTP',
    '6',
    'step-up-auth-sheet',
    'role="dialog"',
    'aria-modal="true"',
  ]) assert.ok(sheet.includes(marker), `StepUpAuthSheet missing ${marker}`);

  const pushHost = read(FILES.pushHost);
  for (const marker of [
    'pwa-push-received',
    'security_alert',
    '/security/unusual-activity',
    'data-push-alert="critical"',
    'payment_slip',
    'slip_result',
    'live_start',
    '/checkout/slip-upload',
    '/library',
    '/flash-sale',
  ]) assert.ok(pushHost.includes(marker), `PushAlertHost missing ${marker}`);
  assert.ok(read(FILES.shell).includes('PushAlertHost'), 'ClientAppShell mounts push host');
  assert.ok(read(FILES.liffLayout).includes('PushAlertHost'), 'liff layout mounts push host');

  const css = read(FILES.css);
  for (const marker of [
    '390px',
    '1024px',
    '1440px',
    '64px',
    'env(safe-area-inset-bottom',
    'min-height: 44px',
    'min-height: 48px',
    '280px',
    '158px',
    'height: 40px',
    'overflow-x: hidden',
  ]) assert.ok(css.includes(marker), `client-pwa CSS missing ${marker}`);
  assert.ok(!css.includes('@tailwind') && !css.includes('@apply'), 'no Tailwind in Phase 168 CSS');
  ok('shell, 40px install banner, 5-tab nav, sliding-window reader, mini player, step-up sheet + responsive CSS');
}

function testIntegrations(): void {
  const drift = read(FILES.drift);
  for (const marker of [
    '1P_PLATFORM',
    '3P_BRAND',
    '3P_CREATOR',
    'SELLER_GROUP_LABELS',
    'groupItemsBySeller',
    '/api/v1/checkout/re-quote',
    'serverTotal !== displayedTotal',
    'Math.abs(serverTotal - displayedTotal)',
  ]) assert.ok(drift.includes(marker), `checkout-drift missing ${marker}`);

  for (const [name, src] of [
    ['cart', read(FILES.cart)],
    ['checkout', read(FILES.checkout)],
    ['address', read(FILES.address)],
  ] as const) {
    assert.ok(src.includes('sellerType') || src.includes('SELLER_GROUP_LABELS') || src.includes('requoteOrder'), `${name} missing seller/drift wiring`);
  }

  const cart = read(FILES.cart);
  for (const marker of ['data-offline-fallback', 'OFFLINE', 'navigator.onLine', 'SELLER_GROUP_LABELS', 'data-seller-type']) {
    assert.ok(cart.includes(marker), `cart offline/seller marker missing ${marker}`);
  }
  const store = read(FILES.cartStore);
  for (const marker of ['isOfflineNow', "error: 'OFFLINE'", 'buildContextHeaders']) {
    assert.ok(store.includes(marker), `cart store marker missing ${marker}`);
  }
  const checkout = read(FILES.checkout);
  for (const marker of [
    'data-offline-fallback',
    'OFFLINE',
    'navigator.onLine',
    'SELLER_GROUP_LABELS',
    'data-drift-requote-guard',
    'requoteOrder',
    'setDrift',
    'ยืนยันยอดใหม่และดำเนินการต่อ',
  ]) assert.ok(checkout.includes(marker), `checkout marker missing ${marker}`);
  assert.ok((checkout.match(/<h1[\s>]/g) ?? []).length === 1, 'checkout keeps exactly one h1');
  const address = read(FILES.address);
  for (const marker of ['requoteOrder', 'data-drift-requote-guard', 'fetchSmartCart']) {
    assert.ok(address.includes(marker), `address drift guard marker missing ${marker}`);
  }

  // Step-up retries replay the pending mutation with the same idempotency key.
  const payment = read(FILES.payment);
  const slip = read(FILES.slip);
  const dispute = read(FILES.dispute);
  for (const [name, src] of [['payment', payment], ['slip', slip], ['dispute', dispute]] as const) {
    assert.ok(src.includes('StepUpAuthSheet'), `${name} mounts StepUpAuthSheet`);
    assert.ok(src.includes('useStepUpAuth'), `${name} uses useStepUpAuth`);
    assert.ok(src.includes('needsStepUp'), `${name} gates on needsStepUp`);
    assert.ok(src.includes('idempotencyKey'), `${name} tracks idempotency key`);
    assert.ok(src.includes('twoFactorVerified: true'), `${name} replays with 2FA verified`);
    assert.ok(src.includes('newIdempotencyKey'), `${name} mints idempotency key`);
  }
  assert.ok(payment.includes('pendingSlipRef'), 'payment holds pending slip for retry');
  assert.ok(slip.includes('pendingUploadRef'), 'slip upload holds pending file for retry');
  assert.ok(dispute.includes('pendingClaimRef'), 'dispute holds pending claim for retry');
  assert.ok(dispute.includes('runSubmit(pending.body, pending.idempotencyKey)'), 'dispute retries same key');

  const slipHook = read(FILES.slipHook);
  for (const marker of ['buildContextHeaders', 'idempotencyKey', 'twoFactorVerified', '/api/storage/upload-slip', '/api/v1/payment/verify-slip']) {
    assert.ok(slipHook.includes(marker), `useSlipVerification missing ${marker}`);
  }
  const disputeLib = read(FILES.disputeLib);
  for (const marker of ['buildContextHeaders', 'idempotencyKey', 'twoFactorVerified', 'fileClaim', 'cancelClaim']) {
    assert.ok(disputeLib.includes(marker), `dispute-client missing ${marker}`);
  }

  const preview = read(FILES.preview);
  for (const marker of ['getPreviewPage', 'savePreviewPage', 'maxPreviewPages', 'buildContextHeaders']) {
    assert.ok(preview.includes(marker), `PreviewVaultClient missing ${marker}`);
  }

  const resolver = read(FILES.resolver);
  for (const marker of ['ATTRIBUTION_LOCK_KEY', 'sessionStorage', 'persistAttributionLock', 'readAttributionLock', 'enroller', 'campaign']) {
    assert.ok(resolver.includes(marker), `resolver missing ${marker}`);
  }
  assert.ok(!resolver.includes('binary_placements'), 'attribution lock never writes binary placements');
  assert.ok(read(FILES.resolveExp).includes('persistAttributionLock'), 'resolve experience locks attribution');

  const purge = read(FILES.purge);
  for (const marker of ['purgeCacheNames', 'clearClientDb', 'unsubscribePwaPush', 'clearAppBadge']) {
    assert.ok(purge.includes(marker), `cache-purge missing ${marker}`);
  }
  ok('seller grouping, drift guard, offline fallbacks, step-up retry, attribution lock and purge');
}

function testServiceWorker(): void {
  const sw = read(FILES.sw);
  for (const marker of [
    'static-assets-v1',
    'tenant-catalog-v1',
    'tenant-user-data-v1',
    'offlineFallback',
    'cacheFirst',
    'staleWhileRevalidate',
    'networkFirst',
    'NetworkOnly',
    '/api/v1/catalog',
    '/pdp/',
    '/api/v1/library',
    '/api/v1/orders',
    '/api/v1/cart',
    '/api/v1/finance',
    '/checkout',
    '/wallet',
    '/receipt',
    '3000',
    'PUSH_TRIGGERS',
    'resolvePushTrigger',
    'SLIP_APPROVED',
    'SLIP_ACTION_REQUIRED',
    'FLASH_SALE_START',
    'LIVE_STARTING',
    'SECURITY_ALERT',
    '/library',
    '/receipt/',
    '/checkout/slip-upload?orderId=',
    '/flash-sale',
    '/live/',
    '/security/unusual-activity',
    'progress-sync',
    'CLIENT_PROGRESS_SYNC',
    'setAppBadge',
    'PURGE_PWA_CACHES',
  ]) assert.ok(sw.includes(marker), `sw missing ${marker}`);
  assert.ok(sw.indexOf('isNetworkOnlyPath(pathname)') < sw.indexOf('if (isCatalogPath(pathname))'), 'NetworkOnly gate first');
  for (const forbidden of ['workbox', 'serwist', "from 'idb'", 'importScripts']) {
    assert.ok(!sw.includes(forbidden), `sw forbidden ${forbidden}`);
  }
  ok('SW caching matrix, NetworkOnly gate, 5 push triggers/deep links and progress sync');
}

function testZeroNewDeps(): void {
  const pkg = JSON.parse(read('apps/frontend/package.json')) as { dependencies: Record<string, string> };
  const deps = Object.keys(pkg.dependencies);
  for (const forbidden of ['idb', 'workbox-*', 'serwist', 'lucide-react', '@heroicons/react', 'tailwindcss']) {
    assert.ok(!deps.some((d) => d === forbidden || d.startsWith(forbidden.replace('*', ''))), `forbidden dep ${forbidden}`);
  }
  const dirs = [
    'apps/frontend/domain/client-pwa',
    'apps/frontend/application/client-pwa',
    'apps/frontend/infrastructure/client-pwa',
    'apps/frontend/presentation/client-pwa',
  ];
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
    );
  for (const file of dirs.flatMap(walk).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))) {
    const src = readFileSync(file, 'utf8');
    for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const dep = match[1];
      const allowed =
        dep.startsWith('.') ||
        dep === 'react' ||
        dep === 'next' ||
        dep.startsWith('next/') ||
        dep === '@repo/shared' ||
        dep === 'zod';
      assert.ok(allowed, `unexpected dependency ${dep} in ${file}`);
    }
    assert.ok(!src.includes('@tailwind') && !src.includes('lucide-react'), `forbidden style/icon in ${file}`);
  }
  ok('zero new dependencies and no Tailwind/icon libraries in new modules');
}

async function main(): Promise<void> {
  testFilesAndDomain();
  await testApiClient();
  testInfrastructure();
  testApplicationHooks();
  testPresentation();
  testIntegrations();
  testServiceWorker();
  testZeroNewDeps();
  console.log(`\nPhase168-client-pwa contracts: ${passed} groups passed`);
}

main().catch((err) => {
  console.error('\nPhase168-client-pwa contracts FAILED:', err);
  process.exit(1);
});
