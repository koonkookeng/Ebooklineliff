<!-- SSOT: Phases/phase_145.md (retrospective record; implementation already merged) -->
# **Atomic Phase 145: Audit Chain Drill on Real PostgreSQL + Redis**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-145-AUDIT-DRILL
* **PHASE_NAME:** Append → Verify → Tamper → Detect with the Real Audit Services
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** พิสูจน์ว่า immutable audit chain ตรวจการแก้ไขย้อนหลังได้จริงบนฐานข้อมูลจริง และแก้จุดที่ทำให้ chain จริงตรวจไม่ผ่าน

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
scripts/ops/audit-chain-drill.ts
packages/shared/src/schemas/audit-log.schema.ts
apps/backend/src/modules/audit-log/application/audit-log.service.ts
docs/audit-chain-drill-2026-12-22.md
docs/operations-runbook.md     # §10
scripts/test-phase145-contracts.ts
```

**OUT_OF_SCOPE**
* การส่ง alert ปลายทางจริง (LINE Flex / consumer ของ `audit.tamper`)
* การยืนยัน on-call rotation (องค์กร)
* Schema migration ใหม่ (ใช้ column เดิม `createdAt` / `payloadAfterJson`)

## **3. BDD Behavioral Contracts**

```gherkin
Feature: A tampered audit row is detected

  Scenario: Clean chain
    Given a scratch drill database
    When three audited events are appended through AuditLogService
    Then verifyChain reports valid with checked = 3

  Scenario: Tampering
    Given the chain is valid
    When payloadAfterJson of the first block is changed directly in the DB
    Then verifyChain reports invalid
    And the tampered block sequence is flagged

  Scenario: Safety
    Given DATABASE_URL points at a non-drill database
    Then the drill refuses to truncate unless DRILL_ALLOW_MAIN_DB=1
```

## **4. Implementation**

`scripts/ops/audit-chain-drill.ts`:
1. Guard `DATABASE_URL` ต้องมี และต้องเป็น DB ที่ชื่อมี `drill` (หรือ override ชัดเจน)
2. `TRUNCATE TABLE "AuditLog" RESTART IDENTITY CASCADE` (deterministic sequence)
3. upsert ผู้ใช้ drill (FK `AuditLog.userId`)
4. สร้างของจริง: `RedisClusterService` (Redis container), `AuditLogRepository` (Prisma), `CryptoSignerEngine`, `AuditLogService`
5. append 3 events ผ่าน service (มี Redis append lock จริง)
6. `verifyChain(0, 100)`
7. tamper `payloadAfterJson` ของ block แรกด้วย Prisma ตรง ๆ
8. `verifyChain` ต้อง invalid + flag
9. Diagnostic แยก link/hash/signature ต่อแถวเมื่อล้ม

## **5. Real Bugs Found & Fixed**

1. **Hash timestamp ไม่ถูก persist:** `append()` hash ด้วย `new Date().toISOString()` แต่ DB ใช้ `createdAt @default(now())`; `verifyChain` replay ด้วย `createdAt` จาก DB → ต่างกันไม่กี่ ms → chain จริงตรวจไม่ผ่านเสมอ. แก้: persist `createdAt: new Date(timestamp)` ใน block เดียวกัน
2. **Hash ขึ้นกับ key order:** `auditBlockHash` ใช้ `JSON.stringify` ตรง ๆ แต่ PostgreSQL JSONB เรียง key ใหม่เมื่ออ่านกลับ → hash เปลี่ยน. แก้: recursive canonical serializer (sort keys, array order คงเดิม, top-level `null` ยังคง `{}` แบบ legacy)

Diagnostic ก่อนแก้: `link=true hash=false sig=true` ทุกแถว (ยืนยันว่า linkage/HMAC ถูก แต่ hash input ผิด)

## **6. Evidence**

```
[audit-drill] appended 3 chained events
[audit-drill] clean verify: valid=true checked=3
[audit-drill] tampered payloadAfter of the first block
[audit-drill] tampered verify: valid=false brokenAt=1 flagged=1
[audit-drill] rows=3 elapsedMs=793
[audit-drill] PASS: append -> verify -> tamper -> detected
```

Environment: `ebook-postgres` scratch DB `drill_audit` + `ebook-redis` (standalone), ลบทิ้งหลัง drill

## **7. Security**

* Drill ใช้ scratch DB และมี guard ก่อน truncate
* Secret HMAC เป็นค่า drill เฉพาะ ไม่ใช่ production
* ไม่มี PII; actor เป็นข้อมูลสังเคราะห์
* การแก้ canonical hash เป็น breaking ต่อ row เก่า: ก่อน go-live ยังไม่มี production chain; ถ้าต้องรองรับ legacy chain ต้องให้ verify ยอมรับทั้งสองรูปแบบ (บันทึกไว้)

## **8. Verification**

`scripts/test-phase145-contracts.ts` (6 groups):
canonical hash (key order, nested, array order, null legacy), timestamp persistence, drill safety (guard ก่อน truncate, override ชัดเจน), evidence, runbook wiring, memory

## **9. Gatekeepers**

* [x] ใช้ service/DB/Redis จริง
* [x] Tamper ถูกจับได้
* [x] ไม่แตะ production data
* [x] Bug ทั้งสองถูกแก้ที่ต้นเหตุ ไม่ใช่แค่ test
* [x] ข้อจำกัด (alert delivery, legacy chain) บันทึก

## **10. Follow-up**

* ถ้าต้องรักษา chain เก่า: verify ยอมรับ legacy hash form
* ทดสอบ alert delivery ปลายทางจริงเมื่อมี LINE token
* Integrity cron 24h ทำงานกับ chain ที่โตขึ้น

## **11. Definition of Done**

* Chain จริงใน DB ตรวจผ่าน
* การแก้ไขแถวถูกตรวจพบและระบุ block
* Drill ปลอดภัยต่อ DB อื่น

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** audit drill script + report, ops runbook §5.8/§10 references, memory record, ADR-145 — present as real implementation.
* **FIXES:** none required. Reviewed: the drill exercises the immutable audit chain and the runbook documents its procedure and report.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase145-contracts.ts` 6 checks (runbook references, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
