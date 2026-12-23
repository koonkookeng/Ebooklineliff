<!-- SSOT: Phases/phase_140.md (retrospective record; implementation already merged) -->
# **Atomic Phase 140: Operations Runbook & DR Script Verification**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-140-OPS
* **PHASE_NAME:** Incident Runbook, Escalation Matrix and Disaster-Recovery Script Audit
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** จัดทำ on-call runbook ที่ใช้งานได้จริง และตรวจว่า disaster-recovery scripts ปลอดภัย (fail-closed, ไม่ echo secret, syntax ถูกต้อง)

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
docs/operations-runbook.md
apps/backend/src/infra/scripts/backup-r2-vault.sh
apps/backend/src/infra/scripts/dr-failover.sh
README.md        # §11.14
```

**OUT_OF_SCOPE**
* การแก้ application business logic
* การเก็บ credential จริงในเอกสารหรือ script

## **3. BDD Behavioral Contracts**

```gherkin
Feature: On-call can act from the runbook

  Scenario: Incident severity
    Given an incident is reported
    Then it is classified SEV1-SEV4
    And each severity defines acknowledgement and update cadence
    And escalation goes on-call -> platform lead -> CTO -> security/legal when data is involved

  Scenario: Database failover
    Given the primary database is unavailable
    When the operator runs dr-failover.sh with secrets from the secret manager
    Then the standby is promoted within the RTO target
    And the runbook records verification steps

  Scenario: Backup restore
    Given a backup exists in the R2 vault
    Then the restore procedure and verification are documented

  Scenario: Secret handling
    Given a DR script needs credentials
    Then it fails closed when they are missing
    And it never echoes them
```

## **4. Runbook Contents**

`docs/operations-runbook.md` (10 sections)
* Ownership & escalation ladder (on-call, platform lead, CTO, security/legal, finance)
* Severity matrix SEV1–SEV4 พร้อม ack/update cadence
* Signals, dashboards และ health endpoints ที่ใช้ตัดสิน
* Incident lifecycle (declare → triage → mitigate → resolve → postmortem)
* 8 playbooks:
  1. API down
  2. Blue/Green rollback
  3. Database failover
  4. PITR restore
  5. Redis incident
  6. R2/media incident
  7. Payment/slip incident
  8. Security incident
* Secret rotation table
* Error-code reference ที่อ้างอิงจาก backend จริง
* Communication templates และ postmortem template
* Drill cadence รายไตรมาส/ครึ่งปี

## **5. DR Script Contract**

| Script | ข้อกำหนด |
|---|---|
| `backup-r2-vault.sh` | archive WAL ไป R2 vault, ต้องมี secret จาก environment |
| `dr-failover.sh` | promote standby, ใช้ `PG_REPL_PASSWORD` จาก environment |

ทั้งสองไฟล์:
* `bash -n` ผ่าน
* มี `set -euo pipefail`
* required secrets fail closed (ไม่มี default)
* ไม่มี `echo` secret และไม่มี credential hardcoded

## **6. Security**

* เอกสารระบุให้ดึง secret จาก secret manager เท่านั้น
* Script ไม่พิมพ์ค่า secret
* Error codes ใน runbook ต้องมีอยู่จริงใน backend (ไม่แต่งขึ้น)

## **7. Verification**

`scripts/test-phase140-contracts.ts` (6 groups):
runbook coverage (10 sections, SEV1-4, 8 playbooks), referenced assets exist, `bash -n` + `set -euo pipefail`, fail-closed secrets + no echo/hardcoded credentials, error-code cross-check, docs/memory

## **8. Gatekeepers**

* [x] Runbook ครอบคลุม incident จริง
* [x] Escalation และ severity ชัดเจน
* [x] Script ปลอดภัยและ syntax ถูก
* [x] ไม่มี secret ในเอกสาร
* [x] Error codes ตรงกับ implementation
* [x] README §11.14 + memory

## **9. Follow-up (นอกขอบเขตเอกสารนี้)**
Phase 142 ต่อมาได้ทำ restore drill จริงด้วย Docker (`scripts/ops/db-restore-drill.sh`, `docs/dr-drill-2026-12-22.md`) เพื่อพิสูจน์ RTO — phase 140 เป็นเอกสารและ static verification เท่านั้น

## **10. Definition of Done**

* On-call มีขั้นตอนที่ทำตามได้สำหรับเหตุการณ์สำคัญ
* DR scripts ผ่าน syntax และไม่มี secret leakage
* รายการ error code ใน runbook ตรวจย้อนกับโค้ดได้

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** operations runbook (deploy/rollback/incident/on-call), error-code catalog, README §11.14 link, memory record, ADR-140 reference — present as real implementation.
* **FIXES:** none required. Reviewed: the 6 documented error codes all exist in the backend, and the runbook is linked from the README.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase140-contracts.ts` 6 checks (error codes, docs) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
