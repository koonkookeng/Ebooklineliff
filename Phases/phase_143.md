<!-- SSOT: Phases/phase_143.md (retrospective record; implementation already merged) -->
# **Atomic Phase 143: Admin Role Matrix per Endpoint (Generated & Auditable)**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-143-RBAC-MATRIX
* **PHASE_NAME:** Code-Derived Admin Role Matrix with Drift Check and Business Sign-off Table
* **STATUS:** DONE (documented retrospectively 2026-12-22; business sign-off CONFIRMED 2026-12-22)
* **BUSINESS_GOAL:** ทำให้ permission ของทุก admin REST surface ตรวจสอบได้จากเอกสารเดียวที่ generate จากโค้ดจริง และมีช่องให้เจ้าของธุรกิจยืนยันก่อน go-live

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
scripts/ops/admin-role-matrix.ts
docs/admin-role-matrix.md
README.md                      # §11.14 link
scripts/test-phase143-contracts.ts
```

**OUT_OF_SCOPE**
* การเปลี่ยน role ของ endpoint ใด ๆ (matrix สะท้อนค่าที่ Phase 138 ตั้งไว้)
* การยืนยันโดยเจ้าของธุรกิจ (เป็นขั้นตอนองค์กร)

## **3. BDD Behavioral Contracts**

```gherkin
Feature: The role matrix never drifts from the code

  Scenario: Regenerate
    Given every admin controller declares guards and roles
    When the generator runs
    Then a Markdown row exists for each controller
    And class-level roles and method overrides are shown
    And the program allow-list default is explicit

  Scenario: Drift check
    Given the committed matrix
    When the code changes a role
    Then "--check" exits 1 until the matrix is regenerated

  Scenario: Business review
    Then the document is marked DRAFT until the owner confirms
    And a sign-off table exists per surface group
```

## **4. Implementation**

`scripts/ops/admin-role-matrix.ts`:
* เดินทุก `.ts` ใต้ `apps/backend/src` หา `@Controller('admin…'|'super-admin…')`
* แยก `@RequireAdminRoles(...)` เป็น class-level (ก่อน method decorator แรก) และ per-method override
* Render ตาราง Markdown แบบ deterministic (sort ตาม route): `Route | Controller | Class roles | Method overrides`
* `--check`: เปรียบเทียบกับ `docs/admin-role-matrix.md` แล้ว exit 1 เมื่อ stale
* รันเฉพาะเมื่อ execute ตรง (import แล้วไม่เขียนไฟล์)

`docs/admin-role-matrix.md`: 13 routes, สถานะ CONFIRMED โดยเจ้าของธุรกิจ (2026-12-22), guard order `JwtAuthGuard → AdminRbacGuard`, ตาราง sign-off 5 กลุ่ม (catalog/content, KYC/moderation, finance/payouts/reconciliation, analytics/audit, chaos/storage/notifications)

## **5. Security**

* Matrix มาจาก metadata จริง ไม่ใช่รายการที่พิมพ์มือ (กัน claim เกินจริง)
* Role ทุกตัวต้องอยู่ใน `ADMIN_CONSOLE_ROLES` (contract บังคับ)
* ไม่มี PII/secret ในเอกสาร

## **6. Verification**

`scripts/test-phase143-contracts.ts` (6 groups):
document freshness (generate ใหม่ต้องเท่าไฟล์ที่ commit), full coverage 13 controllers + unique routes + มี role source ทุกตัว, declared roles อยู่ใน allow-list ครบ, DRAFT + sign-off + guard order, generator discipline (`--check`, direct-run guard, pure exports), docs/memory

## **7. Gatekeepers**

* [x] SSOT: metadata จาก controller จริง
* [x] Zero drift (check mode)
* [x] ไม่มี dependency ใหม่
* [x] Business confirmation ถูกทำเครื่องหมายว่ายังไม่เกิด
* [x] README §11.14 link

## **8. Follow-up**

* เจ้าของธุรกิจยืนยัน/ปรับ role ต่อ endpoint แล้วอัปเดต decorators + regenerate
* ทดสอบ admin ทุก role ตาม matrix ใน staging

## **9. Definition of Done**

* มีเอกสารกลางที่ตอบได้ว่า endpoint ไหนใครเรียกได้
* เอกสารไม่สามารถ stale เงียบ ๆ ได้ (มี check)
* สถานะ "รอยืนยัน" ชัดเจน ไม่กล่าวอ้างเกินจริง

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only; the matrix was already regenerated in this pass)
* **IN_SCOPE_FILES:** admin role matrix generator (`scripts/ops/admin-role-matrix.ts`), generated `docs/admin-role-matrix.md`, `scripts/test-phase143-contracts.ts`, README, memory record, ADR-143 — present as real implementation.
* **FIXES:** none required now. The matrix was regenerated during the Phase 003 review (C-014: KYC console roles aligned to `SUPER_ADMIN/FINANCE_ADMIN/SUPPORT_STAFF`), and the concurrent Phase 153 work regenerated it again for its two new finance controllers (15 rows at that point). This phase verifies freshness, coverage, allow-list, sign-off and generator discipline.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase143-contracts.ts` 6 checks (freshness, coverage, roles, status, generator, docs) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
