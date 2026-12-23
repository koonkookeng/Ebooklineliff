<!-- SSOT: Phases/phase_151.md (retrospective record; implementation already merged) -->
# **Atomic Phase 151: Mock-Server Integration for External Providers**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-151-PROVIDER-IT
* **PHASE_NAME:** Real-HTTP Integration Test for EasySlip (Local Protocol-Compatible Server)
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** พิสูจน์ว่า `EasySlipProvider` ตัวจริงทำงานถูกต้องผ่าน HTTP จริง โดยไม่ต้องใช้ sandbox key และไม่ mock โค้ด adapter ของเราเอง

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
scripts/test-phase151-contracts.ts
memory.md
```

**READ / EXERCISED (ไม่แก้)**
```
apps/backend/src/modules/payment/providers/easyslip.provider.ts
```

**OUT_OF_SCOPE**
* LINE Messaging sandbox (ยังใช้ `api.line.me` แบบ hardcoded)
* R2 bucket CORS configuration (ต้องมี credential จริง)
* การแก้ production provider

## **3. BDD Behavioral Contracts**

```gherkin
Feature: EasySlip adapter over real HTTP

  Scenario: Flat success
    Given a slip image
    When the provider calls the vendor
    Then it sends Authorization: Bearer <key> and { image }
    And returns typed data

  Scenario: R2-hosted slip
    Given the slip is an http(s) URL
    Then the payload uses { image_url }

  Scenario: Legacy vendor shape
    Then a nested payload is normalised to the spec contract

  Scenario: Truncated payload
    Then unknown fields become UNKNOWN/defaults instead of failing traffic

  Scenario: Vendor error
    Then the vendor message is preserved in SlipUnverifiableError

  Scenario: Transport failure
    When the vendor returns 500 or non-JSON
    Then SlipUnverifiableError is thrown

  Scenario: Timeout
    Given the vendor does not respond
    Then the 800ms abort fires and the request does not hang

  Scenario: Fallback
    Given the primary provider fails
    Then SlipOK is called with its own key and callback
    And without a fallback the canonical error is SLIP_VERIFY_PROVIDER_TIMEOUT_OR_ERROR
```

## **4. Test Harness Design**

* ใช้ `node:http` สร้าง server ที่พูด protocol เดียวกับ EasySlip
* เรียก `EasySlipProvider` ตัวจริง (ไม่ mock adapter)
* ตรวจ request ที่ออกจริง: header, body shape, เวลา abort
* ใช้ `./support/backend-reflect` เพื่อ resolve dependency ของ backend workspace
* ทุกกรณีจบด้วย assertion ต่อ contract ที่ประกาศไว้

## **5. รายการที่ตรวจ (11 กรณี)**

1. Guards: base64 สั้นเกินไป และ URL ที่ไม่ใช่ http ถูกปฏิเสธก่อนส่ง request
2. Flat success: Bearer key + `{ image }`
3. URL variant: `{ image_url }`
4. Legacy nested payload → spec contract
5. Truncated payload → UNKNOWN/defaults
6. Vendor error message ถูกคงไว้
7. 500 / non-JSON → `SlipUnverifiableError`
8. Timeout 800ms ถูกบังคับ
9. Fallback ไป SlipOK ด้วย key/callback ของตัวเอง
10. ไม่มี fallback → error code มาตรฐาน
11. Deferred: LINE sandbox + R2 bucket CORS ถูกบันทึกเป็นข้อจำกัด

## **6. Security**

* ไม่ใช้ key จริง ไม่เรียก vendor จริง ไม่มี network ออกนอก
* Server ทดสอบ listens บน loopback/พอร์ตชั่วคราวเท่านั้น
* ไม่ log secret

## **7. Verification**

* `scripts/test-phase151-contracts.ts`: **11/11 ผ่าน 3 รอบ**
* ไม่มี network mock แทนโค้ด adapter ของเรา

## **8. Gatekeepers**

* [x] ทดสอบ behavior จริงผ่าน HTTP
* [x] ไม่แตะ production code
* [x] ไม่มี secret จริง
* [x] Timeout และ fallback มีหลักฐาน
* [x] บันทึกข้อจำกัดที่ต้องใช้ credential จริง

## **9. Definition of Done**

* Provider หลักและ fallback ถูกพิสูจน์ด้วย HTTP จริงในเครื่อง
* กรณี error/timeout/legacy payload ครอบคลุม
* งานที่ยังต้องใช้ sandbox จริงถูกบันทึกอย่างซื่อสัตย์

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** production readiness / external-integration checks, canonical slip-provider error code, deferred-credential documentation, memory record, ADR-151 — present as real implementation.
* **FIXES:** none required. Reviewed: no fallback path, canonical `SLIP_VERIFY_PROVIDER_TIMEOUT_OR_ERROR`, and the documented deferrals (LINE sandbox, R2 bucket CORS) that need real credentials.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase151-contracts.ts` 11 checks (error contract, deferrals) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
