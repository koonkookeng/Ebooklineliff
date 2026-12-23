// SSOT Phase 158 §10/§12.10 — content delivery & offline PWA contracts.
// Run: npx tsx scripts/test-phase158-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ChunkCacheEntrySchema,
  ReaderMemorySampleSchema,
  VIDEO_PLAYER_BACK_BUFFER_SEC,
  ramBudgetFor,
  viewportSlidingWindowPages,
} from '../packages/shared/src/index';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

function readerFiles(dir = 'apps/frontend/components/reader'): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...readerFiles(path));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(path);
  }
  return out;
}

function main(): void {
  // (a) Single RAM-budget source: strict 30MB on LIFF, 512MB on Web.
  {
    assert.equal(ramBudgetFor(true), 30);
    assert.equal(ramBudgetFor(false), 512);
    ok('ram budget: LIFF 30MB / Web 512MB');
  }

  // (b) Sliding window: LIFF [N-1,N,N+1], Web wider, no component radius copy.
  {
    assert.deepEqual(viewportSlidingWindowPages(5, true), [4, 5, 6]);
    const web = viewportSlidingWindowPages(5, false);
    assert.ok(web.length >= 3, 'web window has at least 3 pages');
    assert.ok(web.length > viewportSlidingWindowPages(5, true).length, 'web window is wider than LIFF');
    assert.ok(web.includes(5), 'web window contains the current page');
    assert.deepEqual(viewportSlidingWindowPages(1, true), [1, 2], 'window clamps at page 1');

    const windowLiteral =
      /\[\s*(?:currentPage|pageNumber|page)\s*-\s*1\s*,\s*(?:currentPage|pageNumber|page)\s*,\s*(?:currentPage|pageNumber|page)\s*\+\s*1\s*\]/;
    const radiusConst = /const\s+\w*(?:WINDOW_)?RADIUS\w*\s*=\s*\d+/;
    for (const path of readerFiles()) {
      const source = readFileSync(path, 'utf8');
      assert.ok(!windowLiteral.test(source), `${path} re-declares the sliding window literal`);
      assert.ok(!radiusConst.test(source), `${path} re-declares a sliding-window radius constant`);
    }
    assert.ok(
      readFileSync('apps/frontend/components/reader/CanvasReader.tsx', 'utf8').includes('readerWindowPages'),
      'CanvasReader delegates to the shared window helper',
    );
    assert.ok(
      readFileSync('apps/frontend/components/reader/r2-vector-fetcher.ts', 'utf8').includes('readerWindowPages'),
      'r2-vector-fetcher delegates to the shared window helper',
    );
    ok('sliding window: shared helper only, LIFF 3 pages / Web wider');
  }

  // (c) Offline chunk cache: TTL + quota + LRU eviction paths exist.
  {
    const cache = readFileSync('apps/frontend/lib/reader/offline-chunk-cache.ts', 'utf8');
    for (const token of [
      'OFFLINE_CHUNK_TTL_SEC',
      'OFFLINE_CHUNK_MAX_ENTRIES',
      'OFFLINE_CHUNK_QUOTA_BYTES',
      'expiresAt',
      'lastAccessAt',
      'byteSize',
      'isExpired',
      'evictOfflineChunks',
    ]) {
      assert.ok(cache.includes(token), `offline-chunk-cache missing ${token}`);
    }
    assert.ok(cache.includes('await evictOfflineChunks(now)'), 'save path runs eviction');
    assert.ok(cache.includes('isExpired(record, now)'), 'read path rejects expired entries');
    assert.ok(cache.includes('live.sort((a, b) => a.lastAccessAt - b.lastAccessAt)'), 'LRU ordering');
    ok('offline cache: TTL on read, quota/LRU eviction on write');
  }

  // (d) HLS player: back-buffer inside 10–30s and a quality cap.
  {
    assert.ok(VIDEO_PLAYER_BACK_BUFFER_SEC >= 10 && VIDEO_PLAYER_BACK_BUFFER_SEC <= 30);
    const player = readFileSync('apps/frontend/components/player/hls-video-player.tsx', 'utf8');
    assert.ok(player.includes('backBufferLength: VIDEO_PLAYER_BACK_BUFFER_SEC'), 'backBufferLength wired');
    assert.ok(player.includes('capLevelToPlayerSize: true'), 'quality capped to player size');
    assert.ok(player.includes('abr: { maxBitrate: HLS_QUALITY_CAP_BPS }'), 'ABR bitrate cap wired');
    assert.ok(player.includes('QUALITY_LADDER'), 'quality cap derives from the shared ladder');
    ok(`HLS: backBuffer ${VIDEO_PLAYER_BACK_BUFFER_SEC}s (10–30) + 720p quality cap`);
  }

  // (e) DRM chunk client refreshes the signed URL token at most once on 403.
  {
    const client = readFileSync('apps/frontend/lib/reader/drm-chunk-client.ts', 'utf8');
    assert.ok(client.includes('DRM_TOKEN_REFRESH_LIMIT = 1'), 'single refresh budget');
    assert.ok(client.includes('res.status === 403'), '403 triggers the refresh');
    assert.ok(client.includes('refreshes < DRM_TOKEN_REFRESH_LIMIT'), 'refresh is bounded');
    ok('drm chunk: 403 → refresh token once, then cache/error');
  }

  // (f) Reader/player surfaces keep the canonical five UI states.
  {
    const states = ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'];
    for (const path of [
      'apps/frontend/components/reader/CanvasReader.tsx',
      'apps/frontend/components/player/hls-video-player.tsx',
    ]) {
      const source = readFileSync(path, 'utf8');
      for (const state of states) assert.ok(source.includes(state), `${path} missing state ${state}`);
    }
    ok('UI states: LIFF_INIT → IDLE → LOADING → SUCCESS → ERROR');
  }

  // §3.2 additive contracts validate and reject bad input.
  {
    const entry = ChunkCacheEntrySchema.parse({
      productId: 'prod-1',
      page: 1,
      byteSize: 0,
      cachedAt: 0,
      expiresAt: 1,
    });
    assert.equal(entry.page, 1);
    assert.equal(ChunkCacheEntrySchema.safeParse({ ...entry, page: 0 }).success, false, 'page must be positive');
    assert.equal(ChunkCacheEntrySchema.safeParse({ ...entry, byteSize: -1 }).success, false, 'size nonnegative');

    const sample = ReaderMemorySampleSchema.parse({
      usedMB: 12.5,
      budgetMB: 30,
      window: [4, 5, 6],
      route: '/reader/abc',
    });
    assert.equal(sample.budgetMB, 30);
    assert.equal(ReaderMemorySampleSchema.safeParse({ ...sample, route: 'reader' }).success, false, 'route starts with /');
    assert.equal(
      ReaderMemorySampleSchema.safeParse({ ...sample, window: [1, 2, 3, 4, 5, 6] }).success,
      false,
      'window max 5',
    );
    assert.equal(ReaderMemorySampleSchema.safeParse({ ...sample, budgetMB: 0 }).success, false, 'budget positive');
    ok('contracts: ChunkCacheEntry + ReaderMemorySample validate/reject');
  }

  // (g) Documentation gate.
  {
    assert.ok(existsSync('docs/adr/ADR-158-content-delivery-offline.md'), 'ADR-158 exists');
    assert.ok(existsSync('Phases/phase_158:contentdelivery.md'), 'phase document exists');
    const adr = readFileSync('docs/adr/ADR-158-content-delivery-offline.md', 'utf8');
    for (const section of ['Status', 'Context', 'Decision', 'Consequences', 'Verification']) {
      assert.ok(adr.includes(section), `ADR-158 missing ${section}`);
    }
    ok('docs: ADR-158 (Status/Context/Decision/Consequences/Verification) + phase doc');
  }

  console.log(`\nPhase158 contracts: ${passed} groups passed`);
}

main();
