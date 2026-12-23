# ADR-158 — Unified Content Delivery Engine & Offline PWA

- Status: Accepted
- Phase: PHASE-158-CNT
- Date: 2026-12-23
- Extends: ADR-141 (dual-shell), ADR-123 (R2 lifecycle budget), ADR-157 (LINE native)

## Context
The E-Book canvas and the HLS player already had working engines, but the
memory and offline rules were spread across several components: two reader
files re-declared the `[N-1, N, N+1]` window by hand, the offline chunk cache
never expired or evicted entries, the DRM chunk client gave up on the first
403, and the HLS player had a back-buffer cap but no quality cap. Phase 158
makes the delivery path one memory-safe, offline-first engine on both LINE
Mini App and Web without touching the database schema or the media origin.

## Decision
- **One window source.** Reader components no longer build the sliding window
  themselves: `CanvasReader` and `r2-vector-fetcher` call the shared
  `readerWindowPages()`, while the adaptive readers keep using
  `viewportSlidingWindowPages(page, isLiff)`. LIFF stays `[N-1, N, N+1]`;
  Web gets the wider `N-2..N+2` window.
- **One RAM budget source.** `ramBudgetFor(true) === 30` MB and
  `ramBudgetFor(false) === 512` MB from `viewport-contract.ts`; the reader
  memory manager keeps using `READER_RAM_BUDGET_MB` (30) and its warn line
  (28 MB).
- **Offline cache is TTL + quota + LRU.** `lib/reader/offline-chunk-cache.ts`
  stores each page with `cachedAt`, `expiresAt`, `lastAccessAt` and
  `byteSize`. Reads drop expired pages, reads bump recency, and writes run
  `evictOfflineChunks()` against `OFFLINE_CHUNK_MAX_ENTRIES` (300) and
  `OFFLINE_CHUNK_QUOTA_BYTES` (50 MB), evicting least-recently-used first.
  Legacy raw payloads are adopted into the envelope on read.
- **Signed media fails once, then falls back.** `drm-chunk-client` re-mints
  the short-lived signed URL at most once on a 403
  (`DRM_TOKEN_REFRESH_LIMIT = 1`) before serving the IndexedDB copy or the
  error state. The HLS player keeps its 8s token renewal.
- **HLS buffer + quality are bounded.** `backBufferLength` is
  `VIDEO_PLAYER_BACK_BUFFER_SEC` (20s, inside the 10–30s target),
  `maxBufferLength`/`maxMaxBufferLength` cap the forward buffer, and
  `capLevelToPlayerSize` plus `abr.maxBitrate` (720p rung) cap quality.
- **Additive contracts only.** `chunk-cache.schema.ts` gains
  `ChunkCacheEntrySchema` and `ReaderMemorySampleSchema` (and their inferred
  types), re-exported through the shared barrel. No Prisma change.
- **Five UI states stay canonical.** Reader and player surfaces use
  `LIFF_INIT → IDLE → LOADING → SUCCESS → ERROR` (degraded paths documented
  in-file).

## Consequences
- LINE readers keep a 3-page window and a strict 30 MB budget; Web readers
  can prefetch five pages under the 512 MB budget.
- Offline storage cannot grow without bound: expired pages disappear on read
  and quota pressure evicts cold pages instead of failing the reader.
- An expired signed URL costs one extra request, never a retry loop; the
  user sees the cached page or a single error state.
- Long lessons stay flat in RAM because played segments are dropped and ABR
  cannot select a rendition above the 720p cap.
- No database migration or new dependency is required.

## Alternatives considered
- **Keep per-component window math:** rejected (drift between readers, the
  exact bug Phase 158 fixes).
- **Delete the whole IndexedDB cache on quota pressure:** rejected (loses
  warm pages the user is about to read; LRU keeps the hot window).
- **Unlimited retries on 403:** rejected (entitlement failures would hammer
  the gatekeeper; one refresh distinguishes expiry from denial).
- **Cap by resolution string only:** rejected (ABR works in bits per second;
  the ladder rung is the single source).

## Verification
- `npx tsx scripts/test-phase158-contracts.ts` — budget constants, LIFF/Web
  window, no duplicated radius, cache TTL/quota/LRU paths, HLS back-buffer and
  quality cap, single 403 refresh, five UI states, docs.
- `npx tsc --noEmit -p apps/frontend/tsconfig.json`
- `npx tsc --noEmit -p apps/backend/tsconfig.json`
