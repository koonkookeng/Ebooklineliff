<!-- SSOT: Phases/phase_133.md (retrospective record; docs/verification only) -->
# **Atomic Phase 133: README Known-Limits Reconciliation Against Code**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-133-RECONCILE
* **PHASE_NAME:** README §11 Reconciliation with the Actual Implementation
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ปิดช่องว่างระหว่างข้อจำกัดที่ README เคยระบุไว้กับสิ่งที่โค้ดทำได้จริง โดยไม่เขียนโค้ดผลิตภัณฑ์ใหม่ และคงข้อจำกัดที่ยังจริงอยู่ไว้อย่างซื่อสัตย์
* **TYPE:** Documentation + verification phase (no product rewrite)

## **2. Intent & Scope**

**IN_SCOPE**
```
README.md        # §11 known limits
memory.md        # บันทึกผล
```

**OUT_OF_SCOPE**
* การแก้ business logic หรือ schema
* การอ้างว่าปิดข้อจำกัดที่ยังไม่ได้ทดสอบจริง (เช่น e2e/k6 ที่ยังไม่ได้วัด)

## **3. BDD Behavioral Contracts**

```gherkin
Feature: README tells the truth about the code

  Scenario: Prefix has one source
    Given controllers in apps/backend/src
    Then no controller declares @Controller('api/v1...')
    And the global prefix is set once in main.ts

  Scenario: Probes match the running controller
    Given k8s probes in apps/backend/src/infra/k8s
    Then their paths match GoLiveController /api/v1/healthz/live and /readiness

  Scenario: Admin surface is guarded
    Given TenantOrchestrationController
    Then it requires JWT and AdminRbacGuard with SUPER_ADMIN

  Scenario: Remaining limits stay honest
    Given features that are not measured yet (e2e, k6, Redis cluster on host)
    Then README keeps them listed as limits
```

## **4. What Was Verified**

| Claim | Evidence |
|---|---|
| Global prefix single source | `app.setGlobalPrefix('api/v1')` และไม่พบ `@Controller('api/v1...')` |
| DI module wiring | `VideoSecurity` / `ProductBuilder` → `R2StorageModule`; `AiBot` → `VectorSearchModule` |
| k8s probes | path ตรงกับ `GoLiveController` (`healthz/live`, `healthz/readiness`) |
| Web auth surface | `/login` (รวม success) และ BFF `/api/graphql` มีจริง |
| Admin RBAC | `TenantOrchestrationController` มี JWT + `AdminRbacGuard(SUPER_ADMIN)` |
| Deploy assets | Dockerfiles, `scripts/bootstrap-admin.ts`, seed engine มีจริง |
| Compose env | required vars ทุกตัวปรากฏใน `.env.example` |
| Worker proxy | Worker ถูก wire ตาม Phase 132 |

## **5. Outcome**

* เขียน §11 ใหม่ให้ตรงกับหลักฐาน: ปิดรายการที่แก้แล้ว และคงรายการที่ยังจำกัด (เช่น dotenv loading, Redis cluster จาก host, `__Host-` cookie บน origin ที่ไม่ใช่ HTTPS, e2e/k6 ที่ยังไม่ได้วัด, และความไม่ตรงกันของ `DATABASE_URL`/`POSTGRES_PASSWORD` ณ ตอนนั้น)
* `DATABASE_URL` ที่ไม่ตรงกันถูกแก้ตามมาใน Phase 137
* ไม่มีการเปลี่ยนแปลงโค้ดผลิตภัณฑ์ในเฟสนี้

## **6. Verification**

`scripts/test-phase133-contracts.ts` (8 checks):
resolved gaps rewritten without stale claims; prefix single source; probe paths; `/login` + BFF; admin guard; deploy assets; compose env coherence; worker proxy + memory record

## **7. Gatekeepers**

* [x] Documentation ตรงกับโค้ด ไม่มีคำกล่าวอ้างที่ไม่มีหลักฐาน
* [x] ข้อจำกัดที่ยังจริงถูกรักษาไว้
* [x] ไม่มี secret ในเอกสาร
* [x] Memory บันทึกผลเฟส

## **8. Definition of Done**

* README §11 ไม่มีข้อความล้าสมัยที่ถูกพิสูจน์แล้วว่าผิด
* ข้อจำกัดที่เหลือระบุเหตุผลและวิธีตรวจสอบได้

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** Cloudflare deployment lane (worker proxy wiring, wrangler config, compose/env documentation), README, ADR-133, memory record — present as real implementation.
* **FIXES:** none required. Reviewed: all 4 required compose vars documented in `.env.example`, worker proxy wiring, and the documented deployment lane.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase133-contracts.ts` 8 checks (env documentation, wiring, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
