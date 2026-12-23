<!-- SSOT: Phases/phase_142.md (retrospective record; implementation already merged) -->
# **Atomic Phase 142: Database Backup/Restore Drill with Real Docker Infrastructure**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-142-DRRESTORE
* **PHASE_NAME:** PostgreSQL Dump → Fresh pgvector Restore with Exact Row Fingerprint
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** พิสูจน์ด้วยของจริงว่า backup ของ production schema กู้คืนได้ภายใน RTO ที่กำหนด และข้อมูลตรงทุกตาราง ไม่ใช่แค่เอกสารขั้นตอน

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
scripts/ops/db-restore-drill.sh
docs/dr-drill-2026-12-22.md
docs/operations-runbook.md      # §5.4 / §10
scripts/test-phase142-contracts.ts
```

**OUT_OF_SCOPE**
* WAL replay / PITR ถึงจุดเวลา (ต้องมี R2 vault credentials จริง)
* Standby promotion (`dr-failover.sh` ต้องมี streaming standby คู่จริง)

## **3. BDD Behavioral Contracts**

```gherkin
Feature: A backup is only a backup if it restores

  Scenario: Restore from a cold dump
    Given a running PostgreSQL 16 source with the full Prisma schema
    When the operator runs db-restore-drill.sh
    Then a custom-format dump is taken from the source
    And a fresh pgvector/pg16 container is started
    And pg_restore loads the dump with --exit-on-error
    And the per-table row fingerprint matches the source exactly
    And the measured restore time is reported against the 300s RTO target

  Scenario: Missing configuration
    Given SOURCE_PASSWORD is not provided
    Then the drill aborts before touching any container

  Scenario: Cleanup
    Given the drill finishes or fails
    Then the restore container is removed unless KEEP_RESTORE=1
```

## **4. Implementation**

`scripts/ops/db-restore-drill.sh` — ผ่าน environment เท่านั้น:

| Env | ความหมาย |
|---|---|
| `SOURCE_CONTAINER` / `SOURCE_DB` / `SOURCE_USER` / `SOURCE_PASSWORD` | live source (required, `:?`) |
| `RESTORE_CONTAINER` | ชื่อ container ปลายทาง (default `drill-restore-pg`) |
| `RESTORE_IMAGE` | default `pgvector/pgvector:pg16` |
| `RESTORE_PORT` | default 5434 |
| `KEEP_RESTORE` | `1` = เก็บ container ไว้ตรวจต่อ |

ขั้นตอน:
1. ตรวจ source container ทำงานอยู่ และปลายทางยังไม่มี (กันเขียนทับ)
2. `pg_dump -Fc --no-owner --no-privileges` → ไฟล์มี timestamp
3. คำนวณ fingerprint ฝั่ง source: `UNION ALL SELECT 'table', count(*) FROM "table"` ทุกตารางใน `public` แล้ว sort
4. `docker run` pgvector/pg16 ใหม่ + รอ `pg_isready`
5. `pg_restore --exit-on-error` พร้อม Measure RTO
6. Fingerprint ฝั่ง restore ต้องเท่ากับ source ทั้ง table count, row total และ per-table (diff แสดงเมื่อไม่ตรง)
7. `trap cleanup EXIT` ลบ container (ยกเว้น `KEEP_RESTORE=1`)
8. พิมพ์ summary: dumpSize, dumpSecs, restoreSecs, tables, rows, RTO/RPO targets

## **5. Evidence (รันจริง)**

| Metric | Measured | Target |
|---|---|---|
| Source | `ebook-postgres` (PostgreSQL 16.16, pgvector) | — |
| Tables / rows | 275 / 64 | 275 / 64 |
| Dump | 751,485 bytes, 1 s | — |
| **Restore (RTO proxy)** | **109 s** | ≤ 300 s ✅ |
| Fingerprint | identical ทุกตาราง | identical ✅ |

## **6. Security**

* Password ส่งผ่าน env และไม่ถูก echo; ไม่มี credential ในเอกสาร
* ใช้เฉพาะ scratch container; ไม่แตะ source database
* ไม่มีข้อมูลส่วนบุคคลถูกคัดลอกออกนอกเครื่อง

## **7. Verification**

`scripts/test-phase142-contracts.ts` (5 groups):
`bash -n` + `set -euo pipefail` + fail-closed env + trap cleanup + dump/restore/fingerprint, report evidence (RTO ≤ target, 275/275, 64/64, identical), runbook wiring, PostgreSQL 16/pgvector parity กับ Prisma datasource, memory record

## **8. Gatekeepers**

* [x] Restore พิสูจน์ด้วยข้อมูลจริง
* [x] RTO อยู่ใน budget
* [x] ไม่มี secret leakage
* [x] ผูกกับ runbook §5.4/§10
* [x] เอกสารข้อจำกัดที่ยังวัดไม่ได้ (WAL/PITR, standby promotion, ขนาดข้อมูลจริง)

## **9. Follow-up**

* ทำซ้ำกับ production-sized snapshot บน staging ก่อน go-live
* เมื่อมี `R2_*` sandbox: ต่อยอดเป็น WAL replay จาก vault และวัด RPO จริง
* Standby promotion drill เมื่อมี streaming replica pair

## **10. Definition of Done**

* Backup กู้คืนได้จริงในเวลาที่กำหนด
* ข้อมูลตรงทุกตาราง ไม่ใช่แค่ table count
* ข้อจำกัดถูกบันทึกอย่างตรงไปตรงมา

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** database engine baseline (PostgreSQL 16 + pgvector datasource), Prisma datasource config, memory record, ADR-142 — present as real implementation.
* **FIXES:** none required. Reviewed: the PostgreSQL 16 + pgvector target matches the Prisma datasource.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase142-contracts.ts` 5 checks (datasource parity, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
