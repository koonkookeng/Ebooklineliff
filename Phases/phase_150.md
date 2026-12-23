<!-- SSOT: Phases/phase_150.md (retrospective record; implementation already merged) -->
# **Atomic Phase 150: Legacy Verify Scripts Archived**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-150-ARCHIVE
* **PHASE_NAME:** Archive Legacy `verify-phase*.ts` under `scripts/legacy`
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ลดความสับสนของ script ที่ root โดยเก็บ legacy verifier ไว้ในที่เดียว ยังรันได้ และให้ CI ใช้ `verify:all` เป็นทางหลัก

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
scripts/legacy/verify-phase000.ts .. verify-phase011.ts   # 11 ไฟล์ (git mv)
scripts/legacy/README.md                                    # ใหม่
package.json                                               # verify:phase000 path
README.md
memory.md
scripts/test-phase150-contracts.ts                          # ใหม่
```

**OUT_OF_SCOPE**
* ลบ verifier ที่ยังมี integration gate เฉพาะทาง
* เปลี่ยน gate ที่ CI ใช้ (`verify:all`)

## **3. เหตุผล (Intent)**

`verify-phase*.ts` เดิมอยู่ที่ root ปนกับ contract suites ทำให้สับสนว่าเป็นชุดที่ CI รันหรือไม่ ตัวที่ยังมีคุณค่าคือ integration gate เฉพาะทาง:
* compose config
* prisma validate
* AES-GCM round-trip
* triple loops พร้อม regression

ส่วน CI มาตรฐานใช้ `pnpm verify:all` (Phase 136) จึงย้ายของเดิมไป archive โดยไม่ทิ้งความสามารถ

## **4. BDD Behavioral Contracts**

```gherkin
Feature: Legacy verifiers are archived but still runnable

  Scenario: Location
    Then 11 verifiers live under scripts/legacy
    And none remain at scripts/ root

  Scenario: Imports still resolve
    Given a verifier imports ../apps or ../packages
    Then it is rewritten to ../../apps or ../../packages

  Scenario: Internal exec chains
    Given a verifier spawns another verifier
    Then the path points to scripts/legacy/verify-phase*

  Scenario: Documented entrypoint
    When pnpm verify:phase000 runs
    Then it executes from the archive and passes
```

## **5. Implementation**

* `git mv scripts/verify-phase0*.ts scripts/legacy/` (11 ไฟล์)
* แก้ relative import depth `../apps|packages` → `../../`
* แก้ exec chain ภายในให้เรียก `scripts/legacy/verify-phase*`
* `package.json`: `verify:phase000` ชี้ path ใหม่
* `scripts/legacy/README.md`: อธิบายสถานะ เหตุผลที่เก็บไว้ และวิธีรัน
* `README.md`: ชี้ไปที่ archive
* `memory.md`: บันทึก Phase 150

## **6. Verification**

`scripts/test-phase150-contracts.ts` (5 groups)
| Group | สาระ |
|---|---|
| Location | 11 ตัวใน `scripts/legacy`, 0 ตัวที่ root |
| Depth | ทุก relative import ขึ้น 2 ระดับ |
| References | path `scripts/*.ts` ใน archive resolve ได้ และ package script ถูกอัปเดต |
| Real run | `pnpm verify:phase000` รันจาก archive แล้วผ่าน |
| Docs | archive README + main README + memory |

รันซ้ำ 3 รอบ: **5/5 ผ่านทุกรอบ**

## **7. Security & Operations**

* ไม่มีการลบหลักฐานหรือ gate ที่ยังใช้
* Archive เป็น read/write ใน repo ปกติ ไม่มี secret
* CI ยังใช้ `verify:all` เป็น single source

## **8. Gatekeepers**

* [x] ไม่มีโค้ดธุรกิจถูกแก้
* [x] Script ที่ย้ายยังรันได้จริง
* [x] References ไม่ค้าง
* [x] เอกสารอธิบายเหตุผล
* [x] Memory บันทึก

## **9. Definition of Done**

* root `scripts/` ไม่มี `verify-phase*.ts` แล้ว
* `pnpm verify:phase000` ผ่านจาก path ใหม่
* ทุกการอ้างอิง path ภายใน archive ถูกต้อง

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** legacy archive lane (`archive/` README + retained legacy tree), `pnpm verify:phase000` from the archive, README pointers, memory record, ADR-150..152 series — present as real implementation.
* **FIXES:** none required. Reviewed: `pnpm verify:phase000` executes from the archive and passes; the archive README explains its status and the main README points to it.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase150-contracts.ts` 5 checks (archive real run, docs) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
