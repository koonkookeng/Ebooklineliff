/**
 * SSOT Phase 169 — Creator / Merchant PWA contracts.
 * Run: node node_modules/tsx/dist/cli.mjs scripts/test-phase169-creator-pwa-contracts.ts
 * Covers: 4-layer DDD modules, 20 routes, 5-tab nav, resumable chunk upload +
 * Background Sync + IDB tenant isolation, tenant switch purge, Split-Screen
 * Grading Annotator, Thermal Label PDPA mask, server-only payout math,
 * creator push triggers/deep links, SW markers, and zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import {
  ALL_CREATOR_ROUTES,
  CREATOR_CHUNK_STORE,
  CREATOR_DEFAULT_CHUNK_SIZE,
  CREATOR_GUARDRAILS,
  CREATOR_NAV_TABS,
  CREATOR_PWA_DB_NAME,
  CREATOR_PUSH_TRIGGERS,
  CREATOR_ROUTE_GROUPS,
  CREATOR_SYNC_TAG,
  canRequestPayout,
  canSwitchTenant,
  maskAddress,
  maskName,
  maskPhone,
  maskThermalLabelAddress,
} from '../apps/frontend/domain/creator/creator.types';
import {
  ChunkUploadOrchestrator,
  chunkPartCount,
  computeBackoffMs,
  createChunkManifest,
  firstIncompletePart,
  type ChunkStorePort,
  type PartUploader,
  type PresignFn,
  type PresignPartsFn,
} from '../apps/frontend/application/studio-upload/chunk-upload-orchestrator';
import {
  filterTenantRecords,
  switchTenant,
} from '../apps/frontend/application/studio-upload/tenant-switch-guard';
import { buildCreatorHeaders, createCreatorApi } from '../apps/frontend/infrastructure/chunk-storage/creator-api-client';
import { chunkManifestKey } from '../apps/frontend/infrastructure/chunk-storage/indexed-db-chunk-store';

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

const FILES = [
  'apps/frontend/domain/creator/creator.types.ts',
  'apps/frontend/application/studio-upload/chunk-upload-orchestrator.ts',
  'apps/frontend/application/studio-upload/tenant-switch-guard.ts',
  'apps/frontend/infrastructure/chunk-storage/indexed-db-chunk-store.ts',
  'apps/frontend/infrastructure/chunk-storage/creator-api-client.ts',
  'apps/frontend/presentation/creator-shell/CreatorAppShell.tsx',
  'apps/frontend/presentation/creator-shell/CreatorBottomNav.tsx',
  'apps/frontend/presentation/creator-shell/SplitScreenAnnotator.tsx',
  'apps/frontend/presentation/creator-shell/ThermalLabelSheet.tsx',
  'apps/frontend/presentation/creator-shell/UploadQueuePanel.tsx',
  'apps/frontend/presentation/creator-shell/creator-shell.module.css',
  'apps/frontend/public/sw.js',
];

function testFilesAndDomain(): void {
  for (const file of FILES) assert.ok(existsSync(file), `missing ${file}`);
  assert.equal(CREATOR_PWA_DB_NAME, 'omni-apex-chunk-v1');
  assert.equal(CREATOR_CHUNK_STORE, 'chunk_manifests');
  assert.equal(CREATOR_SYNC_TAG, 'sync-chunk-upload');
  assert.equal(CREATOR_DEFAULT_CHUNK_SIZE, 5 * 1024 * 1024);
  assert.equal(ALL_CREATOR_ROUTES.length, 20);
  for (const route of [
    '/merchant',
    '/merchant/products',
    '/merchant/orders',
    '/merchant/analytics',
    '/merchant/payouts',
    '/merchant/studio',
    '/inventory',
    '/inventory/batch',
    '/inventory/labels',
    '/fulfillment',
    '/fulfillment/print',
    '/seller/finance',
    '/seller/payout',
    '/payout-center',
    '/corporate',
    '/creator/co-pilot',
    '/builder',
    '/courses/[id]/builder',
    '/creator/appeals',
    '/creator/kyc',
  ]) {
    assert.ok((ALL_CREATOR_ROUTES as readonly string[]).includes(route), `missing route ${route}`);
  }
  assert.ok(Object.keys(CREATOR_ROUTE_GROUPS).length >= 6);
  assert.equal(CREATOR_NAV_TABS.length, 5);
  assert.deepEqual(
    CREATOR_NAV_TABS.map((tab) => tab.href),
    ['/merchant', '/merchant/products', '/merchant/studio', '/fulfillment', '/seller/finance'],
  );
  assert.equal(CREATOR_GUARDRAILS.clientComputesFees, false);
  assert.equal(CREATOR_GUARDRAILS.clientComputesWht, false);
  assert.equal(CREATOR_GUARDRAILS.clientComputesCvPv, false);
  assert.deepEqual([...CREATOR_GUARDRAILS.networkOnlyPrefixes], ['/seller/finance', '/seller/payout', '/payout-center']);
  assert.ok(CREATOR_PUSH_TRIGGERS.some((t) => t.deepLink === '/fulfillment'));
  assert.ok(CREATOR_PUSH_TRIGGERS.some((t) => t.deepLink === '/courses/[id]/builder'));
  assert.ok(CREATOR_PUSH_TRIGGERS.some((t) => t.deepLink === '/seller/finance'));
  assert.ok(CREATOR_PUSH_TRIGGERS.some((t) => t.deepLink === '/inventory'));
  assert.ok(CREATOR_PUSH_TRIGGERS.some((t) => t.deepLink === '/creator/appeals'));
  for (const trigger of CREATOR_PUSH_TRIGGERS) {
    assert.ok(!('address' in trigger), 'push trigger must not include address');
    assert.ok(!('phone' in trigger), 'push trigger must not include phone');
  }
  ok('domain: 20 routes, 5-tab nav, guardrails and push trigger matrix');
}

function testPayoutAndPdpaPolicies(): void {
  assert.equal(canRequestPayout({ kycActive: true, stepUpVerified: true, serverSaysAvailable: true }).allowed, true);
  assert.equal(canRequestPayout({ kycActive: false, stepUpVerified: true, serverSaysAvailable: true }).allowed, false);
  assert.equal(canRequestPayout({ kycActive: true, stepUpVerified: false, serverSaysAvailable: true }).allowed, false);
  assert.equal(canRequestPayout({ kycActive: true, stepUpVerified: true, serverSaysAvailable: false }).allowed, false);
  assert.equal(canSwitchTenant('a', 'a'), false);
  assert.equal(canSwitchTenant('a', 'b'), true);

  const masked = maskThermalLabelAddress({
    recipientName: 'Somchai Jaidee',
    phone: '0812345678',
    addressLine: '123/45 Sukhumvit Road Bangkok 10110',
  });
  assert.notEqual(masked.recipientName, 'Somchai Jaidee');
  assert.ok(masked.recipientName.includes('•'));
  assert.equal(masked.phone.slice(-4), '5678');
  assert.ok(masked.phone.includes('•'));
  assert.ok(masked.addressLine.includes('•'));
  assert.ok(!masked.addressLine.includes('Sukhumvit'));
  assert.ok(maskName('A').length <= 1);
  assert.equal(maskPhone('12').includes('•'), true);
  assert.ok(maskAddress('').includes('•'));

  // D5/D7: payout UI must not import client-side preview math.
  const payoutForm = read('apps/frontend/components/payout/PayoutRequestForm.tsx');
  const walletCard = read('apps/frontend/components/finance/RealTimeWalletCard.tsx');
  assert.ok(!/previewPayout\s*\(/.test(payoutForm), 'PayoutRequestForm must not call previewPayout');
  assert.ok(!/previewWithholding\s*\(/.test(walletCard), 'RealTimeWalletCard must not call previewWithholding');
  assert.ok(/server|เซิร์ฟเวอร์|ledger|StepUp|stepUp/i.test(payoutForm));
  ok('server-only payout math + thermal label PDPA masking');
}

async function testChunkOrchestrator(): Promise<void> {
  assert.equal(chunkPartCount(11, 4), 3);
  assert.equal(chunkPartCount(0, 4), 0);
  assert.ok(computeBackoffMs(0, () => 0.5) >= 500);
  assert.ok(computeBackoffMs(3, () => 1) >= computeBackoffMs(0, () => 0));
  assert.ok(computeBackoffMs(10, () => 1) <= 15_000 * 1.25);

  const manifest = createChunkManifest({
    uploadId: 'u1',
    tenantId: 'tenant-a',
    fileName: 'lesson.mp4',
    fileSize: 10,
    contentType: 'video/mp4',
    chunkSize: 4,
  });
  assert.equal(manifest.totalParts, 3);
  assert.equal(manifest.key, 'tenant-a:u1');
  assert.equal(manifest.parts.length, 3);
  assert.equal(firstIncompletePart(manifest)?.partIndex, 0);
  assert.equal(chunkManifestKey('t', 'u'), 't:u');

  const storeMap = new Map<string, typeof manifest>();
  const store: ChunkStorePort = {
    async saveManifest(m) {
      storeMap.set(chunkManifestKey(m.tenantId, m.uploadId), JSON.parse(JSON.stringify(m)));
    },
    async loadManifest(tenantId, uploadId) {
      return storeMap.get(chunkManifestKey(tenantId, uploadId)) ?? null;
    },
    async deleteManifest(tenantId, uploadId) {
      storeMap.delete(chunkManifestKey(tenantId, uploadId));
    },
  };
  const uploaded: number[] = [];
  const uploader: PartUploader = async (part) => {
    uploaded.push(part.partIndex);
    return { etag: `etag-${part.partIndex}` };
  };
  const presign: PresignFn = async () => ({ uploadId: 'u1' });
  const presignParts: PresignPartsFn = async ({ partNumbers }) =>
    partNumbers.map((partNumber) => ({ partNumber, url: `https://storage.test/part/${partNumber}` }));

  const orchestrator = new ChunkUploadOrchestrator('tenant-a', {
    store,
    uploader,
    presign,
    presignParts,
    sleep: async () => {},
    isOnline: () => true,
    chunkSize: 4,
  });
  const begun = await orchestrator.begin({
    fileName: 'lesson.mp4',
    fileSize: 10,
    contentType: 'video/mp4',
  });
  const blob = new Blob([new Uint8Array(10)]);
  const finished = await orchestrator.upload(blob, begun);
  assert.deepEqual(uploaded, [0, 1, 2]);
  assert.equal(finished.parts.every((p) => p.status === 'COMMITTED'), true);
  assert.equal(finished.transcodeStatus === 'NOT_QUEUED' || finished.transcodeStatus === 'QUEUED', true);

  // Resume must not re-upload COMMITTED parts.
  uploaded.length = 0;
  const resumeOrchestrator = new ChunkUploadOrchestrator('tenant-a', {
    store,
    uploader,
    presign,
    presignParts,
    sleep: async () => {},
    isOnline: () => true,
    chunkSize: 4,
  });
  const resumed = await resumeOrchestrator.begin({
    fileName: 'lesson.mp4',
    fileSize: 10,
    contentType: 'video/mp4',
    existingUploadId: 'u1',
  });
  await resumeOrchestrator.upload(blob, resumed);
  assert.deepEqual(uploaded, []);
  assert.equal(resumed.uploadId, 'u1');

  // Offline pauses instead of losing progress.
  const offlineOrch = new ChunkUploadOrchestrator('tenant-a', {
    store,
    uploader,
    presign,
    presignParts,
    sleep: async () => {},
    isOnline: () => false,
  });
  const offlineManifest = createChunkManifest({
    uploadId: 'u2',
    tenantId: 'tenant-a',
    fileName: 'a.mp4',
    fileSize: 8,
    contentType: 'video/mp4',
    chunkSize: 4,
  });
  const pausedResult = await offlineOrch.upload(blob, offlineManifest);
  assert.equal(pausedResult.parts.every((p) => p.status !== 'COMMITTED'), true);

  // Cross-tenant access is denied.
  const foreignManifest = createChunkManifest({
    uploadId: 'u3',
    tenantId: 'tenant-b',
    fileName: 'b.mp4',
    fileSize: 4,
    contentType: 'video/mp4',
    chunkSize: 4,
  });
  await assert.rejects(() => orchestrator.upload(blob, foreignManifest), /Cross-tenant/);

  // Tenant switch purges old tenant data before switching.
  const purged: string[] = [];
  let changedTo = '';
  const switched = await switchTenant('tenant-a', 'tenant-b', {
    purgeTenantData: async (tenantId) => {
      purged.push(tenantId);
    },
    onTenantChanged: async (next) => {
      changedTo = next;
    },
  });
  assert.equal(switched.switched, true);
  assert.deepEqual(purged, ['tenant-a']);
  assert.equal(changedTo, 'tenant-b');
  const same = await switchTenant('tenant-b', 'tenant-b', { purgeTenantData: async () => {} });
  assert.equal(same.switched, false);
  assert.equal(filterTenantRecords([{ tenantId: 'tenant-a' }], 'tenant-a', (r) => r.tenantId).length, 1);
  assert.throws(() => filterTenantRecords([{ tenantId: 'tenant-b' }], 'tenant-a', (r) => r.tenantId), /Cross-tenant/);

  ok('chunk orchestrator resume/offline/tenant isolation + tenant switch purge');
}

async function testCreatorApiAndUI(): Promise<void> {
  const headers = buildCreatorHeaders({
    tenantId: 'tenant-a',
    idempotencyKey: 'idem-169',
    is2faVerified: true,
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
  assert.equal(headers['X-Persona-Type'], 'CREATOR');
  assert.equal(headers['X-Idempotency-Key'], 'idem-169');

  const api = createCreatorApi({ tenantId: 'tenant-a' });
  const denied = await api.requestPayout(100, 'idem-1', false);
  assert.equal(denied.ok, false);
  assert.equal(denied.error, 'STEP_UP_REQUIRED');

  const apiSource = read('apps/frontend/infrastructure/chunk-storage/creator-api-client.ts');
  assert.ok(apiSource.includes('X-Persona-Type'));
  assert.ok(apiSource.includes('requestPayout'));
  assert.ok(!/withholding|wht\s*\*|0\.05\s*\*/i.test(apiSource.replace(/\/\/.*$/gm, '')));

  const idb = read('apps/frontend/infrastructure/chunk-storage/indexed-db-chunk-store.ts');
  assert.ok(idb.includes('omni-apex-chunk-v1') || idb.includes('CREATOR_PWA_DB_NAME'));
  assert.ok(idb.includes('tenantId'));
  assert.ok(idb.includes('sync-chunk-upload') || idb.includes('registerChunkUploadBackgroundSync'));

  const annotator = read('apps/frontend/presentation/creator-shell/SplitScreenAnnotator.tsx');
  assert.ok(/65%|Split|gridTemplateColumns|split/i.test(annotator));
  assert.ok(annotator.includes('pointerType'));
  assert.ok(annotator.includes('maskName'));
  assert.ok(annotator.includes('touchAction'));

  const thermal = read('apps/frontend/presentation/creator-shell/ThermalLabelSheet.tsx');
  assert.ok(thermal.includes('data-pdpa-masked'));
  assert.ok(thermal.includes('THERMAL_LABEL_PRINT_CONSENT') || thermal.includes('PDPA'));
  assert.ok(thermal.includes('maskThermalLabelAddress'));

  const uploadPanel = read('apps/frontend/presentation/creator-shell/UploadQueuePanel.tsx');
  assert.ok(uploadPanel.includes('ChunkUploadOrchestrator'));
  assert.ok(/PART_UPLOAD|Transcode|HLS/i.test(uploadPanel));

  const nav = read('apps/frontend/presentation/creator-shell/CreatorBottomNav.tsx');
  assert.ok(nav.includes('CreatorBottomNav'));
  assert.ok(nav.includes('/seller/finance'));
  assert.ok(nav.includes('creatorBottomNav'));

  const css = read('apps/frontend/presentation/creator-shell/creator-shell.module.css');
  assert.ok(css.includes('safe-area-inset-bottom'));
  assert.ok(css.includes('48px') || css.includes('44px'));
  assert.ok(css.includes('#D4AF37'));

  const layoutOrTemplate = read('apps/frontend/components/main-template/PersonaMainTemplates.tsx');
  assert.ok(layoutOrTemplate.includes('CreatorBottomNav'));
  assert.ok(layoutOrTemplate.includes('BottomTabBar persona="CREATOR"'));

  const builderPage = read('apps/frontend/app/(studio)/courses/[id]/builder/page.tsx');
  assert.ok(builderPage.includes('SplitScreenGradingAnnotator'));
  const printPage = read('apps/frontend/app/(dashboard)/fulfillment/print/page.tsx');
  assert.ok(printPage.includes('ThermalLabelSheet'));
  const studioPage = read('apps/frontend/app/(dashboard)/merchant/studio/page.tsx');
  assert.ok(studioPage.includes('UploadQueuePanel'));

  const sw = read('apps/frontend/public/sw.js');
  for (const marker of [
    'CREATOR_PUSH_TRIGGERS',
    'resolvePushTrigger',
    'HLS_READY',
    '/courses/',
    'sync-chunk-upload',
    'CREATOR_CHUNK_UPLOAD_SYNC',
    '/fulfillment',
    '/seller/finance',
    '/creator/appeals',
  ]) {
    assert.ok(sw.includes(marker), `SW missing ${marker}`);
  }
  assert.ok(!/workbox|serwist|from ['"]idb['"]|importScripts/i.test(sw));

  const pkg = JSON.parse(read('apps/frontend/package.json'));
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  for (const forbidden of ['workbox-window', 'serwist', 'idb', '@tanstack/react-virtual', 'lucide-react', 'tailwindcss']) {
    assert.ok(!(forbidden in deps), `forbidden dependency ${forbidden}`);
  }
  ok('creator API 6 headers, UI shell/grading/thermal/upload integration + SW markers');
}

async function main(): Promise<void> {
  console.log('Phase 169 — Creator PWA contracts');
  testFilesAndDomain();
  testPayoutAndPdpaPolicies();
  await testChunkOrchestrator();
  await testCreatorApiAndUI();
  console.log(`\n✅ Phase 169 contracts passed (${passed} groups)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
