<!-- SSOT: Phases/phase_149.md (retrospective record; implementation already merged) -->
# **Atomic Phase 149: Playwright E2E Harness Enabled in CI**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-149-E2E
* **PHASE_NAME:** End-to-End Browser Harness (Playwright) + CI Workflow
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ทำให้ชุดทดสอบ E2E ที่มีอยู่ (Playwright config + specs) รันได้จริงทั้งในเครื่องและใน CI โดยไม่กระทบ runtime dependencies, บังคับให้ spec compile ทุก push และรัน browser suite แบบ on-demand พร้อมฐานข้อมูลที่ seed แล้ว
* **RELATED STANDARD:** `phasestandard.md` (AN-HDS V4.0), 9 Gatekeepers

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
package.json                                  # test:e2e / test:e2e:list + @playwright/test (root dev)
pnpm-lock.yaml
playwright.config.ts                          # Phase 020 SSOT (ไม่ต้องเขียนใหม่)
e2e/checkout-flow.spec.ts
e2e/low-network-throttling.spec.ts
e2e/fixtures/valid-sample-slip.png
.github/workflows/e2e.yml                      # ใหม่
.github/workflows/quality-gate.yml             # เพิ่มขั้น compile specs
scripts/test-phase149-contracts.ts             # ใหม่
scripts/test-phase137-contracts.ts             # ปรับจำนวน step
README.md
memory.md
```

**OUT_OF_SCOPE**
* เปลี่ยน runtime dependency ของ frontend/backend
* รัน browser suite ทุก push (ต้องมี DB seeded, server, browser และ secret)
* Deploy หรือแก้ business logic

## **3. BDD Behavioral Contracts**

```gherkin
Feature: E2E harness is real and gated

  Scenario: Spec compilation on every push
    Given a push or pull request
    When the Quality Gate runs
    Then `pnpm test:e2e:list` compiles every spec
    And no browser is downloaded

  Scenario: Full suite on demand
    Given the workflow is dispatched manually or a PR has the `e2e` label
    Then Playwright runs against a seeded pgvector Postgres and Redis
    And only the chromium project runs in CI

  Scenario: Missing prerequisites
    Given E2E_USER_JWT / E2E_ORDER_ID / TEST_PRODUCT_SLUG is absent
    Then the job fails before running tests
    And the values are never echoed

  Scenario: Failure diagnostics
    Given a test fails
    Then the Playwright HTML report is uploaded as an artifact (7 days)
```

## **4. SSOT & Contracts**

| Contract | รายละเอียด |
|---|---|
| `playwright.config.ts` | `testDir: ./e2e`, `baseURL: E2E_BASE_URL ?? http://localhost:3000`, `forbidOnly`/`retries: 2`/`workers: 1` เมื่อ CI, `webServer: pnpm run dev`, projects: chromium, Mobile Chrome (Pixel 5), Mobile Safari (iPhone 12) |
| Root scripts | `test:e2e` = `playwright test`; `test:e2e:list` = `playwright test --list` |
| Dependency | `@playwright/test` เป็น **root devDependency เท่านั้น** (ไม่แตะ runtime packages) |
| Auth fixture | `extraHTTPHeaders.cookie = E2E_USER_JWT` |
| CI env | `DATABASE_URL`, `REDIS_URL`, `REDIS_CLUSTER_NODES`, `REDIS_MODE=standalone`, `JWT_SECRET`, `FRONTEND_URL`, `BACKEND_URL`, `NEXT_PUBLIC_API_URL`, `E2E_BASE_URL` |

## **5. CI Workflow Design (`.github/workflows/e2e.yml`)**

* **Triggers:** `workflow_dispatch` และ `pull_request: labeled`
* **Condition:** dispatch หรือ label ชื่อ `e2e`
* **Permissions:** `contents: read`
* **Concurrency:** group `e2e-${ref}` + cancel-in-progress
* **Timeout:** 45 นาที
* **Services:**
  * `pgvector/pgvector:pg16` (user/password/db `ebook`/`ebook`/`ebook_liff`) พร้อม healthcheck `pg_isready`
  * `redis:7-alpine` พร้อม healthcheck `redis-cli ping`
* **Env:** ค่า dev/CI ข้างต้น + `E2E_USER_JWT`, `E2E_ORDER_ID`, `EASYSLIP_API_KEY` จาก secrets และ `TEST_PRODUCT_SLUG` จาก vars
* **Steps:**
  1. checkout → pnpm 9 → Node 20 + cache
  2. **Prerequisite guard** (fail-closed, ไม่ echo ค่า)
  3. `pnpm install --frozen-lockfile`
  4. `pnpm db:generate`
  5. `pnpm exec prisma db push --schema packages/db/prisma/schema.prisma --skip-generate`
  6. `pnpm db:seed -- --demo`
  7. `pnpm exec playwright install --with-deps chromium`
  8. `pnpm test:e2e --project=chromium`
  9. upload `playwright-report/` เมื่อ failure (retention 7 วัน)

## **6. Quality Gate Integration**

`.github/workflows/quality-gate.yml` เพิ่มขั้นที่ 4 (หลัง `pnpm verify:all`):
```bash
pnpm test:e2e:list
```
ทำให้ spec ที่ syntax ผิดหรือ import พังทำให้ push/PR แดงทันที โดยไม่ต้องโหลด browser และไม่ต้องมี secret

`scripts/test-phase137-contracts.ts` ถูกปรับให้คาดหวัง 4 ขั้น (3 actions + 4 commands) แทน 6 steps เดิม

## **7. Test Specs**

* `e2e/checkout-flow.spec.ts` — เส้นทาง checkout จริงด้วย URL/env ที่กำหนด
* `e2e/low-network-throttling.spec.ts` — พฤติกรรมเมื่อเครือข่ายช้า
* `e2e/fixtures/valid-sample-slip.png` — fixture รูปสลิป
* รวม **15 tests ใน 2 ไฟล์ × 3 projects** (ตรวจด้วย `playwright test --list` จริง)

## **8. Security**

* `permissions: contents: read` และไม่มี deploy step
* Secret/vars มาจาก GitHub secrets/vars เท่านั้น และ guard ก่อนใช้งานโดยไม่พิมพ์ค่า
* `webServer` ใช้ dev server เฉพาะในเครื่อง; CI ใช้ services ที่ควบคุมได้
* ไม่เพิ่ม dependency ที่สัมผัส runtime bundle (root devDependency เท่านั้น)

## **9. Verification**

`scripts/test-phase149-contracts.ts` (8 groups):
dependency + scripts + lockfile, config (testDir/baseURL/CI flags/webServer/3 projects), specs (2 ไฟล์, env-driven), quality gate compile โดยไม่โหลด browser, workflow (gated, services, seeded env, ordered steps, prerequisite guard), isolation (root devDependency only), real `--list` discovery, memory record

* รันซ้ำ 3 รอบ: 8/8 ผ่านทุกรอบ
* `pnpm verify:all` ณ ตอนนั้น: **153/153 gates**

## **10. Gatekeepers**

* [x] SSOT: config เดียว, scripts เดียว
* [x] Zero type violations (spec compile ผ่าน `--list`)
* [x] UI states: ครอบด้วย specs ที่มีอยู่
* [x] Security: secret ผ่าน GitHub secrets, ไม่ echo, permissions read-only
* [x] LIFF memory: ไม่แตะ reader runtime
* [x] Zero-egress: ไม่แตะสื่อ
* [x] Database: ใช้ service ที่ seed ได้ ไม่แตะ production
* [x] Observability: failure artifact
* [x] Docs/memory: README + memory อัปเดต

## **11. Definition of Done**

* `pnpm test:e2e:list` ผ่านโดยไม่ต้องมี browser
* `pnpm test:e2e --project=chromium` รันได้เมื่อมี seeded env + browser
* CI workflow ทำงาน on-demand/label และ fail-closed เมื่อขาด prerequisite
* ไม่มี runtime dependency ใหม่

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** test strategy (unit/integration/e2e projects, vitest config), sample suites, docs, memory record, ADR-149 — present as real implementation.
* **FIXES:** none required. Reviewed: the real run (15 tests in 2 files across 3 projects) and project separation.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase149-contracts.ts` 8 checks (real run, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
