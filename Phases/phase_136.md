<!-- SSOT: Phases/phase_136.md (retrospective record; implementation already merged) -->
# **Atomic Phase 136: Unified Verification Pipeline (`verify:all`)**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-136-VERIFY
* **PHASE_NAME:** Unified Verification Pipeline
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** รวม gate ทั้งหมด (Prisma, typecheck, bundle guard, contract suites) ไว้ในคำสั่งเดียวที่รันครบทุกตัวและสรุปผลแบบ deterministic

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
scripts/verify-all.ts
package.json        # verify:all
README.md           # §12.1
```

**OUT_OF_SCOPE**
* การ deploy, การแตะ secret หรือ external service
* การ fail-fast (ต้องรันทุก gate เพื่อรายงานครบ)

## **3. BDD Behavioral Contracts**

```gherkin
Feature: One command verifies everything

  Scenario: Discovery
    Given scripts/test-phase*-contracts.ts
    Then they are discovered, sorted and all exist
    And support helpers are excluded

  Scenario: Composition
    Then static gates run first (prisma validate, backend tsc, frontend tsc, bundle guard)
    And every contract suite follows in a stable order

  Scenario: Exhaustive run
    Given one suite fails
    Then the remaining suites still run
    And the summary reports the failed names with exit code 1

  Scenario: All green
    Then exit code is 0
```

## **4. Contracts (exported pure functions)**

| Function | หน้าที่ |
|---|---|
| `contractScripts()` | ค้นหา `scripts/test-phase*-contracts.ts`, sort, ตรวจ existence, ตัด `scripts/support` |
| `buildSteps()` | ประกอบ static gates + ทุก suite เป็น list ที่มีชื่อไม่ซ้ำ |
| `runAll(steps, runner)` | รันทุก step (ไม่ fail-fast) และคงผลของ injected runner |
| `summarize(results)` | สร้างข้อความรายงาน + exit code (0 เมื่อผ่านหมด) + ชื่อที่ fail |
| `execRunner` | รัน subprocess จริง เก็บ output tail สำหรับรายงาน |

* ใช้เฉพาะ Node builtins (`node:child_process`, `node:fs`, `node:path`)
* Direct-run guard: รันเฉพาะเมื่อเป็น entrypoint ไม่ใช่ตอน import

## **5. Pipeline**

```
prisma validate (dummy DATABASE_URL)
→ backend tsc --noEmit
→ frontend tsc --noEmit
→ bundle size guard
→ scripts/test-phase*-contracts.ts ทุกตัว
→ summary
```

## **6. Operations**

* `pnpm verify:all` ใช้ทั้งในเครื่องและใน CI (Phase 137)
* ไม่ต้องมี secret: Prisma validate ใช้ dummy URL และ contract tests ใช้ fakes

## **7. Verification**

`scripts/test-phase136-contracts.ts` (6 groups):
discovery, composition, exhaustive run, summary exit codes, real exec runner, wiring + node-builtins-only

## **8. Gatekeepers**

* [x] Single source ของรายการ gate
* [x] รันครบทุก gate ไม่หยุดกลางทาง
* [x] Exit code ถูกต้อง
* [x] ไม่มี dependency ใหม่
* [x] README/memory อัปเดต

## **9. Definition of Done**

* `pnpm verify:all` ให้ผลซ้ำได้และรายงานชื่อ gate ที่ fail
* CI เรียกคำสั่งเดียวกันได้โดยไม่ต้องมี secret

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** verification runner (`execRunner` subprocess with captured output tail), `verify:all` script wiring, README, memory record, ADR-136 — present as real implementation.
* **FIXES:** none required. Reviewed: real subprocess pass/fail handling, output tail capture, and node-builtins-only discipline.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase136-contracts.ts` 6 checks (runner, wiring) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
