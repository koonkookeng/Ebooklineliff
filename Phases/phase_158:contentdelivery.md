# **Atomic Phase 158: Unified Content Delivery Engine (E-Book Canvas + HLS) & Offline PWA**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 158: Content Delivery & Offline PWA**

> ต่อจาก Phase 157 โดยใช้ contracts และ engines เดิม ไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web Workspace → 157 LINE Native → **158 Content Delivery & Offline** → 159 Commerce/Payment → 160 Creator Economy → 161 AI/Social/B2B → 162 Live → 163 Security/DRM → 164 Observability/Load → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-158-CNT
* **PHASE_NAME:** Unified Content Delivery Engine (E-Book Canvas + HLS) & Offline PWA
* **BUSINESS_GOAL:** ทำให้การอ่าน E-Book และการดูคอร์สวิดีโอเสถียรทั้งใน LINE Mini App และ Web:
  1. Canvas reader ใช้ sliding window และ RAM ≤ 30MB บน LINE
  2. HLS player ปรับ bitrate, resume ข้ามอุปกรณ์ และคุม buffer
  3. Offline-first: IndexedDB chunk cache, service worker, background sync
  4. Signed URL / short-lived token ทุก segment และ chunk
* **SUCCESS_METRICS:**
  * LIFF E-Book page load < 800ms (p95), RAM ≤ 30MB
  * Video start < 1.5s, buffer memory คงที่ (backBufferLength 10–30s)
  * Progress sync accuracy ≤ 1 วินาที
  * Offline resume อ่าน/เรียนต่อได้ 100% ของที่แคชไว้
  * Zero-Egress: สื่อทั้งหมดผ่าน R2/CDN เดิม
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/components/reader/**
apps/frontend/components/player/**
apps/frontend/components/download-manager/**
apps/frontend/components/offline/**
apps/frontend/lib/offline/**
apps/frontend/lib/pwa/**
apps/frontend/lib/storage/**
apps/frontend/lib/reader/**
apps/frontend/lib/stream/**
apps/frontend/service-workers/**
apps/frontend/workers/**
apps/frontend/app/(liff)/reader/**
apps/frontend/app/(liff)/player/**
apps/frontend/app/(liff)/preview/**
apps/backend/src/modules/reader/**
apps/backend/src/modules/stream/**
apps/backend/src/modules/offline/**
apps/backend/src/modules/offline-sync/**
apps/backend/src/modules/offline-license/**
apps/backend/src/modules/storage/**
apps/backend/src/modules/drm/**
apps/backend/src/modules/watermark/**
packages/shared/src/schemas/reader.schema.ts
packages/shared/src/schemas/ebook-course-contract.ts
packages/shared/src/schemas/hls-stream-contract.ts
packages/shared/src/schemas/offline-sync.schema.ts
scripts/test-phase158-contracts.ts              # ใหม่
docs/adr/ADR-158-content-delivery-offline.md    # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_157:lineminiapp-native.md
packages/shared/src/schemas/viewport-contract.ts
packages/shared/src/schemas/chunk-cache.schema.ts
packages/shared/src/schemas/offline-license.schema.ts
packages/shared/src/schemas/drm-contract.ts
packages/shared/src/schemas/watermark-contract.ts
docs/adr/ADR-123-r2-lifecycle-budget.md
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration
* เปลี่ยน business logic ของ payment/order
* ลบ reader/player component ที่ผู้ใช้ยังใช้อยู่
* commit media หรือ secret

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Memory-safe content delivery on LINE and Web

  Scenario: Sliding window keeps RAM under budget
    Given the reader is open on page N in LINE
    When the window moves to N+2
    Then chunks for N-2 are revoked and cleared
    And the measured heap stays below 30MB

  Scenario: Web reader uses the richer budget
    Given the same book is opened in a desktop browser
    When the viewport is WEB_DESKTOP_WORKSPACE
    Then the Web RAM budget applies
    And the layout may render two pages side by side

  Scenario: HLS adapts and resumes
    Given a lesson previously watched to 04:12
    When the user opens it on another device
    Then playback resumes at 04:12 (±1s)
    And the player selects a bitrate matching the network

  Scenario: Offline read and sync
    Given pages 1-20 are cached in IndexedDB
    When the device goes offline and the user reads to page 12
    Then the page is served from cache
    And progress syncs automatically when the connection returns

  Scenario: Signed media only
    Given a chunk or segment request
    When the signed token is expired
    Then the edge returns 403
    And the client refreshes the token once before showing an error
```

---

## **2. UX/UI Design System**

### **2.1 Reader / Player Tokens**

| Token | LINE Mini App | Web App |
|---|---|---|
| Reader layout | single page, swipe, bottom sheet | two-page, keyboard, zoom |
| Player layout | 16:9 fixed + tabs | 70/30 split + playlist |
| RAM budget | 30MB (`ramBudgetFor(true)`) | 512MB (`ramBudgetFor(false)`) |
| Controls | touch ≥ 44px | hover + shortcuts |
| Watermark | floating foreground | floating foreground |

### **2.2 State Machine**

`LIFF_INIT`/`BOOT` → `IDLE` → `LOADING` (chunk/segment) → `SUCCESS` → `ERROR_FALLBACK` (offline cache → retry → support)

### **2.3 Capability Matrix**

| Capability | LINE | Web |
|---|---|---|
| Offline cache | IndexedDB (จำกัด) | IndexedDB + Background Sync |
| Download manager | จำกัด | รองรับเต็ม |
| Print/export notes | ไม่ | รองรับ (`canPrint`) |
| Keyboard | ไม่ | รองรับ |

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `reader.schema.ts` → chunk payload / watermark metadata
* `ebook-course-contract.ts` → EbookDetail / CourseLesson
* `hls-stream-contract.ts` → playlist / signed segment
* `chunk-cache.schema.ts` → cache key / TTL
* `offline-sync.schema.ts`, `offline-license.schema.ts` → offline state
* `drm-contract.ts`, `watermark-contract.ts` → DRM/watermark

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/chunk-cache.schema.ts`:
```ts
export const ChunkCacheEntrySchema = z.object({
  productId: z.string().min(1),
  page: z.number().int().positive(),
  byteSize: z.number().int().nonnegative(),
  cachedAt: z.number().int().nonnegative(),
  expiresAt: z.number().int().nonnegative(),
});
export const ReaderMemorySampleSchema = z.object({
  usedMB: z.number().nonnegative(),
  budgetMB: z.number().int().positive(),
  window: z.array(z.number().int().positive()).max(5),
  route: z.string().startsWith('/'),
});
```

**กฎ SSOT:** sliding window มาจาก `viewportSlidingWindowPages(page, isLiff)` เท่านั้น; ห้ามประกาศ radius ซ้ำใน component

---

## **4. Database & SDID Persistence Layer**

* ไม่มีการเปลี่ยน Schema
* progress อ่าน/เรียนใช้ตารางเดิม (`EbookReadingProgress`, `CourseLearningProgress`, `ViewportStateSync`)
* offline cache อยู่ที่เครื่อง (IndexedDB/OPFS) ไม่ใช่ DB กลาง
* platform/environment ส่งเป็น analytics dimension เท่านั้น

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `reader` | IN_SCOPE | chunk delivery + entitlement gate |
| `stream` | IN_SCOPE | signed HLS + progress |
| `offline` / `offline-sync` / `offline-license` | IN_SCOPE | license และ sync
| `drm` / `watermark` | IN_SCOPE | key และ forensic watermark
| `storage` | READ_ONLY | R2 presigned URL
| `entitlement` | READ_ONLY | ตรวจสิทธิ์ก่อนส่ง chunk

* ไม่สร้าง module ใหม่
* ทุก chunk/segment ต้องผ่าน entitlement gatekeeper และ rate limit

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
components/reader/         Canvas engine, sliding window, watermark overlay
components/player/         HLS player, quality selector, resume
lib/reader/                drm-chunk-client, offline-chunk-cache, retina-chunk
lib/stream/                lesson-stream-client, live-gatekeeper, scrubbing
lib/offline/               indexeddb-queue, offline-manager
lib/pwa/                   sw-register, background-sync, workbox-strategy
service-workers/           sw handlers
platform/domain/           capabilities + shell policy
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `components/reader/CanvasReaderEngine.tsx` | มีแล้ว | ตรวจ sliding window + revoke |
| `components/reader/hooks/useSlidingWindow.ts` | มีแล้ว | ใช้ shared helper เท่านั้น |
| `lib/reader/offline-chunk-cache.ts` | มีแล้ว | TTL + quota + eviction |
| `lib/pwa/background-sync.ts` | มีแล้ว | sync progress เมื่อออนไลน์ |
| `components/player/hls-video-player.tsx` | มีแล้ว | ตั้ง `backBufferLength` และ quality cap
| `components/download-manager/DownloadManagerDrawer.tsx` | มีแล้ว | quota และสถานะ offline
| `service-workers/**` | มีแล้ว | cache เฉพาะสื่อ signed |

### **6.3 Reader Memory Protocol**

1. เก็บเฉพาะ `[N-1, N, N+1]`
2. เปลี่ยนหน้า → `URL.revokeObjectURL()` + `canvasCtx.clearRect()` ของ N-2
3. watermark layer เป็น foreground canvas แยก ไม่เก็บสำเนา
4. วัด heap ทุก 15 วินาที (Phase 141 `MemoryBudgetReporter`) และยิง `liff_memory_sample`

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `reader_page_dwell` | `{ productId, page, ms }` | heatmap
| `video_dropoff` | `{ lessonId, atSec, quality }` | ปรับ content
| `liff_memory_sample` | `{ usedMB, budgetMB }` | RAM guard
| `offline_cache_hit` | `{ route, kind }` | วัด offline
| `progress_synced` | `{ kind, ok, ms }` | sync SLO

---

## **8. Security, Privacy & Compliance**

* Signed URL อายุสั้นต่อ segment/chunk; ห้าม hardcode R2 key
* Forensic watermark ฝัง user hash + timestamp
* ห้าม log เนื้อหาหนังสือ/วิดีโอหรือ token
* Offline license ผูก device fingerprint และมีวันหมดอายุ
* CSP อนุญาตเฉพาะ R2/CDN และ LINE domains ที่จำเป็น

---

## **9. Token Efficiency & Code Diff Policies**

* Reuse-first: engine เดิมก่อนสร้างใหม่
* Diff-only เฉพาะไฟล์ IN_SCOPE
* Contract-first: shared helper → test → component
* Zero redundant: ไม่มี sliding-window logic ซ้ำ

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | window pages, cache eviction, buffer config |
| Contract | `test-phase158-contracts.ts` | budget constants, no duplicate radius, signed URL |
| Integration | R2 mock / signed URL drill | 403 เมื่อ token หมดอายุ |
| E2E | Playwright + memory probe | reader เปลี่ยนหน้า, player resume |

**Gate Conditions:** typecheck, build, contract test, RAM sample ≤ budget, offline e2e

**Self-Healing:** RAM เกิน → revoke/clear/lด prefetch; buffer leak → ตั้ง backBufferLength; cache เกิน quota → LRU eviction; sync fail → queue retry

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine 5 states
* [ ] Gate 4: Security Audit (signed media, watermark, no token logs)
* [ ] Gate 5: LIFF Memory Check (< 30MB)
* [ ] Gate 6: Zero-Egress Routing (R2/CDN)
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification
* [ ] Gate 9: ADR & Documentation (`ADR-158`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Shared window helper | `viewportSlidingWindowPages` | unit test
| 2 | Reader revoke/clear audit | `CanvasReaderEngine` | heap ไม่โต
| 3 | Offline cache eviction | `offline-chunk-cache` | quota + TTL
| 4 | Background sync | `pwa/background-sync` | progress กลับมา
| 5 | HLS buffer tuning | `hls-video-player` | backBuffer 10–30s
| 6 | Quality selector | `QualitySelector` | adaptive ทำงาน
| 7 | Resume toast | `VideoResumeToast` | ±1s
| 8 | Signed URL refresh | `drm-chunk-client` | 403 → refresh 1 ครั้ง
| 9 | Download manager quota | `DownloadManagerDrawer` | offline ใช้ได้
| 10 | QA & docs | `test-phase158`, ADR-158 | gate ครบ

---

## **13. Rollout, Rollback & Risk**

**Rollout:** flag `NEXT_PUBLIC_CONTENT_ENGINE_V2=false` → LIFF mock → real LINE sandbox → production

**Rollback:** ปิด flag; cache เดิมยังใช้ได้; ล้าง cache version เมื่อ rollback

| Risk | Impact | Mitigation |
|---|---|---|
| Blob URL leak | LINE crash | revoke audit + heap test
| HLS buffer โต | RAM สูง | backBufferLength + quality cap
| Offline cache โตเกิน | storage เต็ม | quota + LRU
| Signed URL หมดอายุ | เล่นไม่ต่อ | refresh 1 ครั้ง + error state
| Watermark ถูกลบ | DRM อ่อน | foreground layer + forensic |

---

## **14. Definition of Done**

* Reader RAM ≤ 30MB บน LINE, Web ใช้ budget ที่เหมาะสม
* HLS เล่นต่อข้ามอุปกรณ์ได้ ±1s และ buffer คงที่
* Offline อ่าน/เรียนได้และ sync progress กลับ
* สื่อทุกชิ้นผ่าน signed URL + entitlement gate
* `test-phase158-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-158 + README อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 158 รวม E-Book Canvas และ HLS Player เป็น content engine เดียวที่คุม memory, offline และสิทธิ์ได้ทั้ง LINE Mini App และ Web โดยไม่เพิ่ม schema หรือ business rule ใหม่
