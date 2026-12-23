<!-- SSOT: Phases/phase_152.md (retrospective record; implementation already merged) -->
# **Atomic Phase 152: On-Call Rotation Template & Remaining Decisions**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-152-ONCALL
* **PHASE_NAME:** On-Call Rotation Template + Decision Closure
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** เตรียมแม่แบบ rotation ที่พร้อมใส่ชื่อจริง และปิดข้อตัดสินใจที่ค้างอยู่ของ platform โดยไม่ผูก secret/PII ไว้ใน repo

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
docs/on-call-rotation.md
docs/operations-runbook.md     # cross-link §1
memory.md
scripts/test-phase152-contracts.ts
```

**OUT_OF_SCOPE**
* ใส่ชื่อ/เบอร์/อีเมลจริงของทีม on-call
* เปลี่ยน SEV definitions ที่ runbook กำหนดไว้แล้ว
* ติดตั้ง Vault หรือเครื่องมือใหม่

## **3. BDD Behavioral Contracts**

```gherkin
Feature: On-call rotation is operable and safe to commit

  Scenario: Rotation structure
    Then the document defines roles, weekly table, handoff and response expectations
    And it cross-links the operations runbook

  Scenario: Severity alignment
    Then SEV1-SEV4 match the runbook
    And both documents link to each other

  Scenario: No PII or secrets
    Then only placeholders are present
    And no phone numbers, emails, tokens or credentials are committed

  Scenario: Handoff completeness
    Then the checklist covers open incidents, deploys, expiring secrets,
         workarounds, muted alerts and drills

  Scenario: Rotation hygiene
    Then no one is on-call alone
    And a drill is required before the first shift
    And a postmortem review loop exists
```

## **4. Document Design (`docs/on-call-rotation.md`)**

9 sections:
1. Purpose
2. Roles: primary, secondary, platform lead, security, finance
3. Rotation: ตารางรายสัปดาห์ (placeholders)
4. Handoff checklist: open incidents, deploys, expiring secrets, workarounds, muted alerts, drills
5. Response expectations: SEV1-4 (aligned with the runbook)
6. Escalation channels (placeholders)
7. Access checklist สำหรับกะแรก + ข้อกำหนด drill
8. Incident handoff message template
9. Review cadence

**PII rule:** เอกสารใช้ placeholder เท่านั้น ระบุชัดว่าห้าม commit ข้อมูลจริง

## **5. Decisions Closed**

| เรื่อง | ข้อสรุป |
|---|---|
| Vault | ไม่จำเป็น — container-native `*_FILE` mounts เพียงพอ (Phase 146) |
| Load test 50k VU | เลื่อนไปทดสอบบน production fleet; ใช้ smoke evidence ที่มีอยู่ |
| Rotation | แม่แบบพร้อมใช้ รอชื่อจริงจากทีม |

## **6. Verification**

`scripts/test-phase152-contracts.ts` (6 groups):
sections, severity alignment + cross-links, PII/secrets scan, handoff completeness, rotation hygiene, memory

รันซ้ำ 3 รอบ: **6/6 ผ่านทุกรอบ**

## **7. Security & Privacy**

* ไม่มีชื่อ เบอร์ อีเมล token หรือ credential ใน repo
* Escalation ชี้ไปที่ช่องทาง (placeholder) ไม่ใช่ตัวบุคคล
* Access checklist ใช้ process ของ secret manager

## **8. Gatekeepers**

* [x] เอกสารใช้งานได้จริง
* [x] สอดคล้องกับ runbook
* [x] ไม่มี PII/secret
* [x] Handoff ครบ
* [x] Hygiene: ไม่มี solo on-call, มี drill, มี review
* [x] Memory บันทึก

## **9. Definition of Done**

* ทีมสามารถเติมชื่อจริงลงตารางได้ทันที
* SEV และ escalation ตรงกับ runbook
* ไม่มีข้อมูลอ่อนไหวถูก commit

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** on-call/separation-of-duties policy, incident drill, postmortem review loop, docs, memory record, ADR-152 — present as real implementation.
* **FIXES:** none required. Reviewed: no solo on-call, drill before first shift, and the postmortem review loop. Real on-call names/rotation remain a production-credential item (template only).
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase152-contracts.ts` 6 checks (hygiene, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
