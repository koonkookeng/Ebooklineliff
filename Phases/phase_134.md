<!-- SSOT: Phases/phase_134.md (retrospective record; implementation already merged) -->
# **Atomic Phase 134: Idempotent Database Seed Engine**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-134-SEED
* **PHASE_NAME:** Idempotent Database Seed Engine
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** เปลี่ยน `packages/db/prisma/seed.ts` จาก placeholder เป็น seed engine ที่รันซ้ำได้ ไม่สร้างข้อมูลซ้ำ และ fail-closed บน production

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
packages/db/prisma/seed.ts
package.json        # db:seed
README.md           # §11.8
```

**OUT_OF_SCOPE**
* การสร้างข้อมูลธุรกิจจริงทั้งหมด (products/orders) นอกเหนือ reference data + demo rewards
* การรัน seed บน production โดยปริยาย

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Safe, repeatable seeding

  Scenario: Rerun is idempotent
    Given the seed has run once
    When it runs again
    Then tenant/categories/badges are updated by natural key
    And no duplicate rows are created

  Scenario: Production is fail-closed
    Given NODE_ENV=production
    When the seed runs without --allow-production
    Then it aborts before any write

  Scenario: Demo data is opt-in
    Given the seed runs without --demo
    Then reward items are not written
    When --demo (or SEED_DEMO_DATA=true) is set
    Then the fixed-UUID reward catalog is upserted
```

## **4. SSOT Constants**

| Constant | ค่า |
|---|---|
| `SEED_TENANT` | slug `default`, name `Ebookline Default Tenant`, ACTIVE, `#00C300` |
| `SEED_CATEGORIES` | `books`, `ebooks`, `courses`, `live-classes` |
| `SEED_BADGES` | `FIRST_READ`, `STREAK_7`, `STREAK_30`, `COURSE_COMPLETE` |
| `SEED_REWARD_ITEMS` | 3 รายการ fixed UUIDv4 (discount coupon, ebook unlock, streak freeze) |

## **5. Design**

* `parseSeedArgs(argv, env)` — CLI flags ชนะ env ชนะ default; `--demo`, `--allow-production`; true flags: `true/1/yes`
* `assertSeedAllowed(options)` — production ต้องมี `--allow-production` หรือ `SEED_ALLOW_PRODUCTION=true`
* `seedPlan(options)` — สรุปแผนแบบ no-I/O สำหรับ log
* `SeedUpsertDelegate` / `SeedClient` — surface ขั้นต่ำเพื่อทดสอบโดยไม่ต้องมี DB
* `seed(client, options)` — upsert tenant/category/badge ตาม natural key; reward items ตาม id; คืน `SeedResult`
* Entrypoint สร้าง `PrismaClient`, `$disconnect` ใน finally และรันเฉพาะเมื่อเรียกไฟล์ตรง (ไม่รันตอน import)

## **6. Security & Operations**

* Production เขียนไม่ได้ถ้าไม่ได้รับอนุญาตชัดเจน
* ไม่มี credential ในไฟล์ seed (ใช้ `DATABASE_URL`)
* รันด้วย `pnpm db:seed` หลัง `pnpm db:push`

## **7. Verification**

`scripts/test-phase134-contracts.ts` (8 groups):
implemented/no placeholder, plan invariants, option precedence, production guard, counts, idempotent rerun, abort-before-write, docs/memory

## **8. Gatekeepers**

* [x] SSOT schema sync (Prisma enum parity)
* [x] Zero type violations
* [x] Production fail-closed
* [x] Idempotency ทุก side effect
* [x] ไม่มี secret ในโค้ด
* [x] Test ครอบ happy + guard + failure
* [x] Docs/memory อัปเดต

## **9. Definition of Done**

* `pnpm db:seed` รันซ้ำได้ผลลัพธ์เดิม
* Production ต้องขออนุญาตชัดเจน
* Demo data เปิดเฉพาะเมื่อสั่ง

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** seed/migration lane (production abort guard, seed runner), README §11.8, ADR-134, memory record — present as real implementation.
* **FIXES:** none required. Reviewed: the production abort happens before any write, an allowed run proceeds, and docs are current.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase134-contracts.ts` 8 checks (guard, docs) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
