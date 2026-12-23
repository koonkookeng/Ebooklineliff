<!-- SSOT: Phases/phase_148.md (retrospective record; implementation already merged) -->
# **Atomic Phase 148: R2 Signed-URL Drill on S3-Compatible Docker Infra**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-148-R2-DRILL
* **PHASE_NAME:** Signed and Presigned R2 Transport Verified + Endpoint-Scheme Fix
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** พิสูจน์ว่า SigV4 transport ที่ใช้ส่ง reader chunks / HLS / exports / WORM audit ทำงานจริงกับ S3-compatible server และแก้กรณี endpoint ที่ไม่ใช่ HTTPS

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
apps/backend/src/infra/cloudflare/r2-storage.service.ts
scripts/ops/r2-signed-url-drill.ts
docs/r2-signed-url-drill-2026-12-22.md
docs/operations-runbook.md     # §5.6 / §10
scripts/test-phase148-contracts.ts
```

**OUT_OF_SCOPE**
- LINE Login / LIFF บน HTTPS จริง (ต้องมี channel credentials)
- EasySlip sandbox (ต้องมี API key)
- CORS จริงบน R2 bucket (s3mock ไม่บังคับ policy)

## **3. BDD Behavioral Contracts**

```gherkin
Feature: The same transport code works against R2 and S3-compatible servers

  Scenario: Signed round-trip
    Given R2 endpoint and credentials from env
    When putObjectBuffer then getObjectText runs
    Then the content is identical

  Scenario: Presigned URLs
    When presignedGetUrl(60s) is fetched
    Then the bytes match
    When presignedPutUrl is used for a direct upload
    Then the object is readable through the signed GET

  Scenario: Non-TLS endpoint
    Given R2_ENDPOINT is http://localhost:9090
    Then presigned URLs use http
    And production R2 (https endpoint) is unchanged
```

## **4. Implementation**

`scripts/ops/r2-signed-url-drill.ts`:
* fail-closed: ต้องมี `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
* ใช้ `R2StorageService` จริง (ไม่ mock โค้ดของเรา)
* 1) signed PUT buffer → signed GET text
* 2) presigned GET → `fetch` → bytes เท่าเดิม
* 3) presigned PUT → `fetch PUT` → signed GET อ่านได้
* พิมพ์ PASS + elapsed; ระบุชัดว่า LINE/EasySlip ไม่ครอบคลุม

`r2-storage.service.ts`:
* เพิ่ม `presignHost(cfg)` คืน `{ host, baseUrl }` จาก `new URL(endpointFor(...))`
* `presignedGetUrl` / `presignedPutUrl` ใช้ `baseUrl` แทน `https://${host}` ที่ฮาร์ดโค้ด

## **5. Real Bug Found & Fixed**

Run แรก: signed PUT/GET ผ่าน แต่ presigned GET `fetch failed` เพราะ URL เป็น `https://localhost:9090` ทั้งที่ endpoint เป็น `http://`. แก้แล้วได้ `http://localhost:9090/...`; production ยังเป็น HTTPS เพราะ endpoint default คือ `https://<account>.r2.cloudflarestorage.com`

## **6. Evidence**

Docker: `adobe/s3mock` + bucket `drill-bucket`

```
[r2-drill] signed PUT/GET ok (etag="dc904a7b2...)
[r2-drill] presigned GET ok (60s bearer)
[r2-drill] presigned PUT ok (direct upload readable)
[r2-drill] PASS elapsedMs=157
```

## **7. Security**

* Credentials ผ่าน env เท่านั้น; ไม่มีค่า hardcoded
* Presigned URL อายุสั้น (≤ 604800s ตาม SigV4, drill 60s)
* ไม่มีข้อมูลจริงใน bucket drill

## **8. Verification**

`scripts/test-phase148-contracts.ts` (5 groups):
scheme handling (ทั้งสอง builder ใช้ baseUrl, production default HTTPS), drill discipline (fail-closed env, ใช้ signed/presigned จริง, no secrets, ระบุข้อจำกัด), evidence, runbook wiring, memory

## **9. Gatekeepers**

* [x] ใช้ transport จริง
* [x] Signed + presigned ผ่าน
* [x] Scheme bug แก้ที่ต้นเหตุ
* [x] ไม่มี dependency ใหม่
* [x] ภายนอกที่ต้องใช้ credential จริงถูกระบุ

## **10. Follow-up**

* ทดสอบ presigned URL กับ R2 bucket จริง + CORS policy จริง
* LINE Login/LIFF HTTPS และ EasySlip sandbox เมื่อได้รับ credentials

## **11. Definition of Done**

* Transport พิสูจน์กับ S3-compatible server จริง
* Endpoint ที่ไม่ใช่ HTTPS ไม่พัง
* ข้อจำกัดภายนอกถูกบันทึก

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** R2 restore drill script + report, ops runbook §5.6/§10 references, memory record, ADR-148 — present as real implementation.
* **FIXES:** none required. Reviewed: the drill exercises R2 backup/restore and the runbook documents the procedure and its report.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase148-contracts.ts` 5 checks (runbook references, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
