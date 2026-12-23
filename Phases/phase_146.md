<!-- SSOT: Phases/phase_146.md (retrospective record; implementation already merged) -->
# **Atomic Phase 146: Container-Native Secrets (`*_FILE`)**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-146-SECRETS
* **PHASE_NAME:** Docker/Kubernetes Secret File Hydration with Fail-Closed Semantics
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ให้แอปใช้ secret จาก Docker secrets / k8s secret volumes ได้โดยไม่ต้องฝังค่าใน env ของ orchestrator และไม่เพิ่ม dependency

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
apps/backend/src/infra/config/env-loader.ts
apps/backend/src/main.ts
README.md                      # §11.9
scripts/test-phase146-contracts.ts
```

**OUT_OF_SCOPE**
* Vault / Infisical / cloud secret manager SDK (ops gap ที่ยังเหลือ)
* การเปลี่ยน `secretRef` ของ k8s deployment

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Secret files hydrate the environment

  Scenario: Mounted secret
    Given JWT_SECRET_FILE=/run/secrets/jwt
    And the file contains "value\n"
    When the app boots
    Then JWT_SECRET is "value"

  Scenario: Explicit env wins
    Given JWT_SECRET is already set
    Then the file is not read
    And the key is reported as skipped

  Scenario: Fail closed
    Given JWT_SECRET_FILE points to a missing/empty/oversized file
    Then boot fails with a clear error
    And the secret is never silently unset
```

## **4. Implementation**

`env-loader.ts` (zero-dep, Node builtins only):
* `SECRET_FILE_SUFFIX = '_FILE'`, `SECRET_FILE_MAX_BYTES = 64KB`
* `secretBaseKey('JWT_SECRET_FILE') → 'JWT_SECRET'`; `_FILE` เดี่ยว ๆ หรือ key ที่ไม่ลงท้าย → `null`
* `loadFileSecrets(target, readFile)`
  * explicit non-empty env ชนะไฟล์ (`skipped`)
  * ตัด newline ท้ายสุดเพียงหนึ่งตัว (`\r?\n`) ค่าอื่นคง byte-exact (รองรับ PEM หลายบรรทัด)
  * ไฟล์หาย → throw; ไฟล์ว่าง → throw; เกิน cap → throw
  * คืน `{ loaded, skipped }` (ชื่อ key ไม่ใช่ค่า)
* `main.ts`: `loadEnvFiles()` → `loadFileSecrets()` → `AppConfigSchema.parse()`

## **5. Security**

* ค่า secret ไม่ถูก log (log เฉพาะชื่อ key ที่โหลด)
* ไม่ override ค่าที่ผู้ปฏิบัติการตั้งใจตั้งไว้
* ไม่มี default ลับ; ไฟล์ผิด → หยุดทันที
* k8s ยังใช้ `secretRef` (ไม่มี secret inline ใน manifest)

## **6. Verification**

`scripts/test-phase146-contracts.ts` (6 groups):
key mapping, hydrate semantics (trim/no-override/empty pointer), fail-closed (missing/empty/oversized), real files on disk, main.ts wiring order, deployment + docs + memory

Docker mount demonstrated: `docker run -v /tmp/opencode/secrets:/run/secrets:ro node:20-alpine cat /run/secrets/jwt_secret`

## **7. Gatekeepers**

* [x] Zero new deps
* [x] Fail-closed
* [x] ไม่มี secret ใน log/เอกสาร
* [x] ทำงานร่วมกับ `.env` loader เดิม
* [x] k8s mechanism เดิมไม่ถูกทำลาย

## **8. Follow-up**

* External secrets manager (Vault/Infisical) เมื่อมีการตัดสินใจ ops
* หมุน secret ตามตารางใน runbook §6

## **9. Definition of Done**

* Secret จาก file mount ใช้งานได้จริง
* ความผิดพลาดของ secret ไม่ถูกกลืนเงียบ
* ไม่มี dependency หรือ secret รั่วไหล

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** secret-file hydration (`*_FILE` → env in `env-loader.ts`), `main.ts` bootstrap order, Kubernetes `secretRef` manifests, docs, memory record, ADR-146 — present as real implementation.
* **FIXES:** none required. Reviewed: `main.ts` hydrates secret files after `.env` and before config parsing, `secretRef` kept in K8s, `*_FILE` documented. (The pass-4 decision that `*_FILE` secrets are sufficient without Vault is recorded in memory.)
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase146-contracts.ts` 6 checks (wiring, deploy) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
