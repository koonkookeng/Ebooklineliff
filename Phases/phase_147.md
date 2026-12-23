<!-- SSOT: Phases/phase_147.md (retrospective record; implementation already merged) -->
# **Atomic Phase 147: Production Seed Content (Config-Driven) + Real Badge/Reward Icons**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-147-SEED-CONTENT
* **PHASE_NAME:** Seed Data Moved to a Validated Content File with Inline SVG Assets
* **STATUS:** DONE (documented retrospectively 2026-12-22; current values approved by the owner as production defaults)
* **BUSINESS_GOAL:** ให้ฝ่ายเนื้อหาแก้ badge/reward/category ได้โดยไม่แตะโค้ด และไม่มี path รูปที่ชี้ไปยังไฟล์ที่ไม่มีอยู่

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
packages/db/prisma/seed.ts
packages/db/prisma/seed-data/content.json
apps/frontend/public/badges/*.svg
apps/frontend/public/rewards/*.svg
scripts/test-phase147-contracts.ts
```

**OUT_OF_SCOPE**
- การเปลี่ยนราคา/แต้มจริงของธุรกิจ (เจ้าของสินค้าเป็นผู้ตัดสิน)
- การ import จาก CMS ภายนอก

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Seed content is data, not code

  Scenario: Content file drives the seed
    Given seed-data/content.json is valid
    When the seed module loads
    Then SEED_CATEGORIES/SEED_BADGES/SEED_REWARD_ITEMS come from the file

  Scenario: Invalid content
    Given a duplicate badge code / unknown enum / non-UUID reward id / external icon URL
    Then loading fails with a clear error
    And no partial seed runs

  Scenario: Assets
    Then every iconUrl/imageUrl resolves to a real SVG under apps/frontend/public
```

## **4. Implementation**

`seed-data/content.json`: 4 categories, 4 badges, 3 reward items (demo catalog)

`seed.ts`:
* `parseSeedContent(raw)` fail-fast:
  * arrays ต้องเป็น array และไม่ว่าง
  * slug/code/reward id ไม่ซ้ำ; reward id ต้องเป็น UUIDv4
  * `BadgeCategory` / `RewardType` ต้องตรง enum ที่ mirror Prisma
  * `iconUrl`/`imageUrl` ต้องเป็น public path (`/…`)
  * threshold/points ต้องมากกว่า 0
* `loadSeedContent(path)` อ่านไฟล์; `SEED_CONTENT`, `SEED_CATEGORIES`, `SEED_BADGES`, `SEED_REWARD_ITEMS` export คงชื่อเดิม (Phase 134 contracts 8/8 ยังผ่าน)
* ไม่มีข้อมูล inline ในโค้ดอีก

Assets: 7 inline SVG (64×64 viewBox, `aria-label`, ไม่มี external URL)

## **5. Security & Quality**

* ไฟล์ SVG เป็น inline shape/text เท่านั้น (ไม่มี script/foreignObject/external ref)
* Validation กันข้อมูลครึ่ง ๆ กลาง ๆ
* ไม่มี secret/PII

## **6. Verification**

`scripts/test-phase147-contracts.ts` (5 groups):
loaded config counts + uniqueness, assets exist/valid (viewBox, aria-label, no external refs), fail-fast validation + enum parity กับ Prisma, no inline data, memory

Regression: Phase 134 seed contracts 8/8

## **7. Gatekeepers**

* [x] SSOT: content file เดียว
* [x] Validation ก่อนเขียน DB
* [x] ทุก asset มีจริง
* [x] Phase 134 surface เดิมไม่หัก
* [x] ค่าธุรกิจต้องรีวิว (ไม่กล่าวอ้างว่ายืนยันแล้ว)

## **8. Follow-up**

* เจ้าของเนื้อหายืนยันชื่อ/คำอธิบาย/แต้ม/ราคา
* เพิ่ม badge/reward ได้โดยแก้ JSON เท่านั้น

## **9. Definition of Done**

* เปลี่ยนเนื้อหาได้โดยไม่แตะ TypeScript
* ข้อมูลผิดหยุดก่อนถึงฐานข้อมูล
* ไม่มี asset path ตาย

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** seed data externalization (`seed-data/content.json`, `seed.ts`), docs, memory record, ADR-147 — present as real implementation.
* **FIXES:** none required. Reviewed: no inline seed data remains; `seed.ts` reads the JSON content file only.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase147-contracts.ts` 5 checks (no inline data, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
