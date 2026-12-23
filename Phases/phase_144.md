<!-- SSOT: Phases/phase_144.md (retrospective record; implementation already merged) -->
# **Atomic Phase 144: k6 Load Smoke on Real Docker Infra + Health-Probe Rate-Limit Fix**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-144-K6-SMOKE
* **PHASE_NAME:** Real k6 Smoke Against the Live Backend Container and Probe Exemption
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** วัด latency จริงใต้ concurrency และแก้ความเสี่ยงที่ rate limiter อาจ 429 health probes จน k8s เข้าใจผิดว่า pod ตาย

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
apps/backend/src/modules/security/guards/rate-limiter.guard.ts
test/k6/smoke-local.js
docs/load-test-2026-12-22.md
scripts/test-phase144-contracts.ts
```

**OUT_OF_SCOPE**
* 50k-VU production profile (`test/k6/phase126-*.js` ต้องใช้ load fleet)
* Business endpoint load (รอบนี้ยิงเฉพาะ health surface)

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Health probes survive load

  Scenario: Load smoke
    Given the backend container is connected to PostgreSQL and Redis
    When k6 runs 20 VUs for 20s against /health and /healthz/live
    Then latency is recorded
    And thresholds p95<200ms, p99<500ms, error<1% are evaluated

  Scenario: Probe throttling
    Given the global rate limiter is an APP_GUARD (30 req/min/IP)
    When kubelet probes share the node IP counter
    Then health/healthz paths must bypass the limiter
    And every other path must stay limited
```

## **4. Implementation**

* `test/k6/smoke-local.js`: `vus`/`duration` จาก env, thresholds p95<200, p99<500, error<0.01, ยิง `/api/v1/health` + `/api/v1/healthz/live`
* `isRateLimitExemptPath()` ใน `rate-limiter.guard.ts`:
  * normalize `/api/vN` prefix ออก
  * exempt เฉพาะ `/health`, `/healthz` และ sub-path
  * เรียกก่อนแตะ attacker block-list หรือ Redis counter
  * ยังคง 30 req/min และ fail-open เดิมสำหรับ path อื่น

## **5. Evidence (รันจริงด้วย Docker)**

| Run | VUs | Requests | Throughput | p95 (accepted) | Failed |
|---|---|---|---|---|---|
| ก่อนแก้ | 20 | 61,480 | 3,072 req/s | 66.68 ms | 99.95% (429) |
| หลังแก้ (image rebuild) | 20 | 50,288 | 2,513 req/s | 13.4 ms | **0%** |

Boot evidence: `Nest application successfully started`, `PostgreSQL 16 connected`, `Redis (standalone) Connected Successfully` บน `ebook-postgres` + `ebook-redis`

## **6. Security**

* Rate limiter ยังทำงานกับทุก path ธุรกิจ (ไม่ลดการป้องกัน brute force)
* Health endpoints เป็น read-only, unauthenticated และไม่แตะข้อมูล
* ไม่มี dependency ใหม่ (k6 เป็น tool ภายนอก ไม่ได้เพิ่มลง package.json)

## **7. Verification**

`scripts/test-phase144-contracts.ts` (6 groups):
exempt path classifier (prefix confusion, global prefix, query), guard ordering (bypass ก่อน Redis get/incr, ยังเป็น APP_GUARD), k6 profile shape, report honesty (ตัวเลขจริง + scale gap), rule preservation (30/min, blocked IP, fail-open), memory

## **8. Gatekeepers**

* [x] Probe paths ไม่ถูก throttle
* [x] Business paths ยังถูก limit
* [x] วัดก่อน/หลังแก้ด้วยของจริง
* [x] ไม่มี dependency ใหม่
* [x] Scale gap ถูกบันทึก

## **9. Follow-up**

* รัน 50k-VU profile บน load fleet และวัด p99/RAM ตาม Gate ของ Phase 126
* Tune rate-limit ต่อ endpoint ตามปริมาณจริง

## **10. Definition of Done**

* Health probes ไม่ทำให้ pod ตกหล่นใต้โหลด
* Latency วัดได้จริง และตัวเลขอยู่ในเอกสาร
* ข้อจำกัดด้าน scale ระบุชัด

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** rate-limiting infrastructure (global limiter, blocked-IP rejection, fail-open policy), module wiring, memory record, ADR-144 — present as real implementation.
* **FIXES:** none required. Reviewed: 30/min default, blocked-IP rejection, and the preserved fail-open policy.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase144-contracts.ts` 6 checks (rule, memory) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
