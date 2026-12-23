<!-- SSOT: Phases/phase_137.md (retrospective record; implementation already merged) -->
# **Atomic Phase 137: CI Quality Gate & Environment Coherence**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-137-CI
* **PHASE_NAME:** GitHub Actions Quality Gate + `.env.example` Coherence
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ให้ทุก push/PR รัน gate เดียวกับในเครื่อง (`pnpm verify:all`) โดยไม่มี secret หรือขั้นตอน deploy และแก้ความไม่สอดคล้องของค่าตัวอย่างใน `.env.example`

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
.github/workflows/quality-gate.yml
.env.example
README.md        # §11.13 / §11.14
```

**OUT_OF_SCOPE**
* Deploy, wrangler, docker หรือ production secret ใน quality gate
* การแก้ business logic

## **3. BDD Behavioral Contracts**

```gherkin
Feature: CI enforces the same gates as local

  Scenario: Push to main
    When code is pushed to main or a PR targets it
    Then the quality-gate workflow runs
    And it installs with a frozen lockfile
    And it generates Prisma Client
    And it runs pnpm verify:all

  Scenario: No secrets in CI
    Then the workflow references no secret
    And it does not deploy or call wrangler/docker

  Scenario: Example env is coherent
    Then DATABASE_URL uses the same credentials as POSTGRES_* defaults
    And the Redis dev note matches the code
```

## **4. Workflow Contract**

`.github/workflows/quality-gate.yml`
* Triggers: `push` และ `pull_request` ที่ `main`/`master` + `workflow_dispatch`
* `permissions: contents: read`
* `concurrency` แบบ cancel-in-progress
* Runner Ubuntu, Node 20, pnpm 9 พร้อม cache
* Steps:
  1. checkout
  2. setup Node
  3. setup pnpm
  4. `pnpm install --frozen-lockfile`
  5. `pnpm db:generate`
  6. `pnpm verify:all`
* `timeout-minutes: 30`
* ไม่มี `secrets.*`, ไม่มี deploy/wrangler/docker

> หมายเหตุ: `verify:all` เป็น single source ของรายการ gate (Phase 136) จึงไม่ต้องลอก gate ลง workflow

## **5. Environment Coherence**

* `.env.example`: รหัสใน `DATABASE_URL` ตรงกับ `POSTGRES_PASSWORD` default
* เพิ่ม comment อธิบาย `REDIS_CLUSTER_NODES` สำหรับ dev
* README §11.13 กล่าวว่าปิดรายการ CI แล้ว และ §11.14 ติ๊ก NetworkPolicy/CI ตามที่ทำจริง

## **6. Security**

* Workflow อ่าน repo ได้อย่างเดียว (`contents: read`)
* ไม่ใช้ secret และไม่ส่งข้อมูลออกนอก pipeline
* ใช้ lockfile แบบ frozen เพื่อ reproducability

## **7. Verification**

`scripts/test-phase137-contracts.ts` (6 groups):
workflow structure, pipeline-only commands, YAML hygiene (no tabs, 6 well-formed steps), env coherence, docs/memory, Phase 136 regression

## **8. Gatekeepers**

* [x] Gate เดียวกับ local
* [x] No secrets/deploy
* [x] YAML ถูกต้อง
* [x] `.env.example` สอดคล้อง
* [x] Regression ต่อ `verify:all`

## **9. Definition of Done**

* PR ที่ไม่ผ่าน test จะถูกบล็อกด้วย gate เดียวกับ local
* ไม่มี secret ใน workflow

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** operational tooling (ops scripts, docs §11.13/§11.14), README, memory record, ADR-137 — present as real implementation.
* **FIXES:** none required. Reviewed: ops script behaviour, documentation accuracy, and that the Phase 136 verify-all contract stays intact.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase137-contracts.ts` 6 checks (ops, docs, regression) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
