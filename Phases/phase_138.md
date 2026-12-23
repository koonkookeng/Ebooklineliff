<!-- SSOT: Phases/phase_138.md (retrospective record; implementation already merged) -->
# **Atomic Phase 138: Admin Surface Authorization Hardening (RBAC)**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-138-RBAC
* **PHASE_NAME:** Admin REST Authorization Audit + Role Allow-List
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ปิดช่องว่างที่ admin REST controller บางตัวมีแค่ JWT/Tenant guard โดยเพิ่ม role-based guard ให้ทุก surface ของ `admin/*` และ `super-admin/*`

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
apps/backend/src/modules/admin/user-management/guards/admin-rbac.guard.ts   # AdminRbacGuard + RequireAdminRoles
apps/backend/src/modules/**/**admin**/**/*.controller.ts
packages/shared/src/schemas/admin-user.schema.ts   # ADMIN_CONSOLE_ROLES
README.md                                           # §11.7
```

**OUT_OF_SCOPE**
* การเปลี่ยน role model ใน DB
* การเพิ่ม role ใหม่
* การแตะ LIFF user surface ที่ไม่ใช่ admin

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Every admin surface is role-checked

  Scenario: Admin without an allowed role
    Given a JWT-authenticated user with role MEMBER
    When they call an admin endpoint
    Then AdminRbacGuard rejects with 403
    And the handler is never executed

  Scenario: Guard order
    Given a controller uses @UseGuards(JwtAuthGuard, AdminRbacGuard)
    Then JWT is evaluated first
    And RBAC runs only for an authenticated principal

  Scenario: Impersonation
    Then impersonation cannot be used to cross into an admin role

  Scenario: Tenant console
    Then super-admin tenant endpoints require JWT + RBAC(SUPER_ADMIN)
```

## **4. Design**

* `AdminRbacGuard` อ่าน role จาก request principal แล้วเทียบกับ metadata จาก `@RequireAdminRoles(...)`
* `ADMIN_CONSOLE_ROLES` เป็น SSOT ของ role ที่ลงทะเบียนใน admin console
* Controller 11 ตัวที่เดิมมีแค่ JWT/Tenant ถูกเพิ่ม guard (ตาม memory):

| Surface | Roles |
|---|---|
| analytics | SUPER_ADMIN, FINANCE_ADMIN |
| audit | SUPER_ADMIN, FINANCE_ADMIN |
| catalog | SUPER_ADMIN, SUPPORT_STAFF |
| chaos | SUPER_ADMIN |
| disputes | SUPER_ADMIN, SUPPORT_STAFF, FINANCE_ADMIN |
| kyc, kyc111 | SUPER_ADMIN, SUPPORT_STAFF |
| notifications | SUPER_ADMIN, SUPPORT_STAFF |
| moderation | SUPER_ADMIN, SUPPORT_STAFF |
| reconciliation | SUPER_ADMIN, FINANCE_ADMIN |
| storage | SUPER_ADMIN, SUPPORT_STAFF |

* ทุก `@UseGuards` ต้องเรียง `JwtAuthGuard` ก่อน `AdminRbacGuard`
* Role ที่ประกาศทั้งหมดต้องอยู่ใน `ADMIN_CONSOLE_ROLES`

## **5. Security**

* Default deny: ไม่มี metadata → guard ปฏิเสธ (ตาม allow-list)
* ไม่เชื่อ role จาก header ที่ client ตั้งเอง; มาจาก JWT principal
* Impersonation ถูกห้ามข้าม admin boundary
* ไม่ log token/PII

## **6. Verification**

`scripts/test-phase138-contracts.ts` (6 groups):
guarded surface count, guard order, roles within allow-list, impersonation ban + default allow-list + import resolution, tenant console regression, docs/memory

## **7. Gatekeepers**

* [x] ทุก admin controller มี JWT + RBAC
* [x] Guard order ถูกต้อง
* [x] Role allow-list เป็น SSOT
* [x] Impersonation ถูกจำกัด
* [x] Regression ของ tenant console
* [x] README §11.7 + memory

## **8. Definition of Done**

* ไม่มี admin REST route ที่เข้าถึงได้ด้วย JWT เปล่า ๆ
* Role ที่อนุญาตตรวจสอบได้จากที่เดียว

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only; the KYC role mismatch was fixed earlier in this pass under Phase 003)
* **IN_SCOPE_FILES:** `scripts/test-phase138-contracts.ts` (admin surface authorization audit), admin RBAC guard + console allow-list, README §11.7, memory record, ADR-138 — present as real implementation.
* **FIXES:** none required now. The audit originally caught the KYC controllers declaring `CONTENT_MODERATOR` outside `ADMIN_CONSOLE_ROLES`; that was reconciled in C-014 (route/handler/service aligned on `SUPER_ADMIN/FINANCE_ADMIN/SUPPORT_STAFF` and the matrix regenerated).
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase138-contracts.ts` 6 checks (guarded controllers, guard order, allow-list roles, guard behaviour, tenant console regression, docs) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
