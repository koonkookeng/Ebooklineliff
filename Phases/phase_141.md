<!-- SSOT: Phases/phase_141.md (retrospective record; implementation already merged) -->
# **Atomic Phase 141: Dual-Shell Frontend (LINE MINI App / LIFF + Web App)**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-141-WLF
* **PHASE_NAME:** Capability-Driven Dual Shell for LINE MINI App and Responsive Web
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** แยก presentation shell ระหว่าง LINE MINI App (touch-first, RAM < 30MB) และ Web workspace (multi-pane, keyboard, print) โดยใช้ business core เดียวกัน และหยุดโหลด LINE SDK ในเบราว์เซอร์ปกติ

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
packages/shared/src/schemas/frontend-platform.schema.ts
packages/shared/src/index.ts
apps/frontend/platform/domain/capabilities.ts
apps/frontend/platform/domain/shell-policy.ts
apps/frontend/platform/application/platform-context.ts
apps/frontend/platform/application/use-shell.ts
apps/frontend/platform/infrastructure/platform-detector.ts
apps/frontend/platform/infrastructure/liff-adapter.ts
apps/frontend/platform/presentation/platform-provider.tsx
apps/frontend/hooks/use-liff.ts
apps/frontend/app/layout.tsx
apps/frontend/app/(liff)/storefront/page.tsx   # moved from (liff)/page.tsx
apps/backend/src/modules/health/api-root.controller.ts
docs/adr/ADR-141-frontend-dual-shell.md
scripts/test-phase141-contracts.ts
```

**OUT_OF_SCOPE**
* Business logic ของ e-commerce / reader / payment (ไม่แตะ)
* การแยกเป็นสอง frontend repo

## **3. BDD Behavioral Contracts**

```gherkin
Feature: One frontend, two shells

  Scenario: Web browser never pays for LINE
    Given a visitor opens the app in a normal browser
    When the shell is resolved
    Then the platform is WEB
    And @line/liff is never imported
    And liff.init() is never attempted

  Scenario: LINE MINI App keeps native capabilities
    Given the app runs inside LINE
    Then the platform is LINE_LIFF
    And the shell exposes share, native image picker, camera, keep-alive
    And the RAM budget is 30MB

  Scenario: Exclusive URL ownership
    Given route groups are layout concerns only
    Then "/" has exactly one owner
    And the LIFF storefront home lives at "/storefront"
```

## **4. Architecture**

* **Zod SSOT (`frontend-platform.schema.ts`):** `PlatformKindEnum` (`LINE_LIFF`/`WEB`), `CapabilityFlagsSchema` (share, image picker, camera, clipboard, PWA install, multi-pane, print, keyboard shortcuts, keep-alive, RAM/JS budgets), `PlatformContextSchema`, และ `platformKindForEnvironment()`. `RuntimeEnvironmentEnum` ถูก reuse จาก Phase 056 viewport contract (ไม่ประกาศ enum ซ้ำ)
* **Pure capability resolver (`platform/domain/capabilities.ts`):** ใช้ `detectRuntimeEnvironment()` + `ramBudgetFor()` เดิม; component ตัดสินใจจาก capability flags เท่านั้น ไม่แตะ `navigator.userAgent` หรือ `window.liff`
* **Shell policy (`platform/domain/shell-policy.ts`):** เลือก layout/feature set ตาม platform แบบ pure function
* **Adapter boundary:** user-agent อ่านได้เฉพาะ `platform/infrastructure/platform-detector.ts`; `@line/liff` มี dynamic import site เดียวและเข้าถึงผ่าน `liff-adapter.ts`
* **`hooks/use-liff.ts`:** ถ้าอยู่นอก LINE จะ set state `EXTERNAL_BROWSER` ทันทีโดยไม่ import SDK และไม่ retry `liff.init()`
* **`PlatformProvider` / `use-shell.ts`:** context เดียวสำหรับทุกหน้า; `app/layout.tsx` mount ครั้งเดียว
* **Route ownership:** `/` เป็นของ root hub, storefront home ย้ายไป `/storefront` (แก้ Next.js route shadowing)
* **API root metadata:** `ApiRootController` ตอบ `GET /api/v1` พร้อม endpoint map (health, readiness, graphql, storefront) แทน bare 404
* **Budgets:** LIFF initial JS ≤ 180KB, Web ≤ 250KB (gzip); RAM 30MB/512MB ตาม Phase 056

## **5. Security & Constraints**

* ไม่มี dependency ใหม่ (ใช้ `@line/liff` เดิมแบบ dynamic)
* Capability flags เป็น allow-list: UI ต้องประกาศ capability ก่อนใช้ native feature
* Rollout อยู่หลัง `NEXT_PUBLIC_PLATFORM_SHELL_V2` พร้อม rollback ด้วยการปิด flag
* ไม่เก็บ PII ลง context; `liffId`/`tenantId` เท่านั้น

## **6. Verification**

`scripts/test-phase141-contracts.ts` (6 groups):
platform schema parity, capability resolver (LIFF vs Web budgets/flags), shell policy, provider/adapter wiring (SDK import site เดียว), route ownership (`/storefront` + root hub), barrel export

Regression: `scripts/test-phase010-contracts.ts` และ `scripts/verify-phase010.ts` อัปเดตตาม route ที่ย้าย

## **7. Gatekeepers**

* [x] SSOT schema sync (Zod ↔ shared barrel)
* [x] Zero type violations (strict tsc)
* [x] 5-state UI contract ยังใช้เดิม
* [x] Security: ไม่มี SDK import นอก adapter
* [x] LIFF RAM budget ไม่เพิ่ม
* [x] Zero-egress/R2 ไม่เกี่ยวข้อง
* [x] ไม่มี DB migration
* [x] ADR-141 บันทึก
* [x] ไม่มี dependency ใหม่

## **8. Follow-up**

* ยืนยัน flag rollout บน LINE MINI App sandbox จริง (ต้องใช้ channel จริง)
* วัด initial JS จริงจาก production build เทียบ budget 180/250KB

## **9. Definition of Done**

* Web ไม่โหลด LINE SDK และไม่เห็น LIFF retry errors
* LINE users ได้ flow auth/keep-alive เดิม
* Route ทุก path มี owner เดียว
* Capability contract ถูกใช้แทนการเช็ค platform กระจัดกระจาย

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** frontend dual shell (platform capability provider/adapter, LIFF and Web shells), `apps/frontend/platform/**`, barrel, ADR-141, phase document — present as real implementation.
* **FIXES:** none required. Reviewed: the capability rule (user-agent access confined to the adapter), provider wiring, and shell selection.
* **DOCS:** `docs/adr/ADR-141-frontend-dual-shell.md` already existed; this status block records the pass-4 verification.
* **CONTRACTS:** `scripts/test-phase141-contracts.ts` 6 groups (capability rule, docs) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
