# **Atomic Phase 164: Observability, Resilience, Chaos Engineering & 100k Load Validation**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 164: Observability, Resilience & Load**

> ต่อจาก Phase 163 โดยใช้ telemetry และ resilience primitives เดิม ไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web → 157 LINE Native → 158 Content → 159 Commerce → 160 Creator Economy → 161 AI/Social/B2B → 162 Live → 163 Security/DRM → **164 Observability/Load** → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-164-OBS
* **PHASE_NAME:** Observability, Resilience, Chaos Engineering & 100k Load Validation
* **BUSINESS_GOAL:** พิสูจน์ว่าระบบทนโหลดและกู้คืนได้:
  1. Distributed tracing + metrics + structured logs + error tracking ครบทุก request
  2. SLO/alert ที่วัดได้จริง
  3. Chaos suite: Redis down, slip provider timeout, R2 error, queue backlog
  4. Load test 100k concurrent users
  5. DR runbook + restore drill
* **SUCCESS_METRICS:**
  * Availability 99.9% (monthly), API p95 < 300ms, p99 < 120ms สำหรับ hot path
  * Trace coverage ≥ 95% ของ request
  * Chaos scenario ผ่านทุกข้อโดยไม่ data loss
  * Load 100k CCU: error rate < 0.1%, no OOM
  * RPO ≤ 5 นาที, RTO ≤ 15 นาที (drill พิสูจน์)
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/backend/src/modules/chaos/**
apps/backend/src/modules/resilience/**
apps/backend/src/modules/disaster-recovery/**
apps/backend/src/modules/performance/**
apps/backend/src/modules/analytics/**
apps/backend/src/modules/health/**
apps/backend/src/common/interceptors/**
apps/frontend/components/performance/**
apps/frontend/lib/prefetch/**
apps/frontend/platform/infrastructure/platform-analytics.ts
test/k6/**
scripts/test-phase164-contracts.ts               # ใหม่
docs/adr/ADR-164-observability-load.md            # ใหม่
docs/operations-runbook.md
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_163:securitydrmpdpa.md
docs/adr/ADR-121-otel-sentry-logs.md
docs/adr/ADR-122-circuit-breaker-idempotency.md
docs/adr/ADR-124-chaos-testing-resilience.md
docs/adr/ADR-126-stress-test-100k-ccu.md
docs/adr/ADR-127-owasp-pentest-disaster-recovery.md
docs/load-test-2026-12-22.md
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration
* เปลี่ยน business rule ของ payment/content/creator
* รัน load test ใส่ production โดยไม่มีการอนุมัติ
* commit dashboard token หรือ Sentry DSN ที่เป็น secret

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Observable and resilient under load

  Scenario: End-to-end trace
    Given a user opens the reader
    When the chunk request flows through edge → backend → Redis → R2
    Then one trace id connects every span
    And p95 latency is visible per span

  Scenario: Circuit breaker on slip provider
    Given the slip provider returns errors above the threshold
    When a new verification is attempted
    Then the circuit opens immediately
    And the request is queued for retry instead of hanging

  Scenario: Redis outage
    Given Redis is unavailable
    When users read and checkout
    Then the app degrades gracefully (cache miss, DB fallback)
    And no entitlement is double-granted

  Scenario: 100k concurrent viewers
    Given the k6 profile for 100k virtual users
    When the load test runs against the staging fleet
    Then error rate stays below 0.1%
    And p95 stays within the SLO

  Scenario: Disaster recovery
    Given a primary database snapshot
    When the restore drill runs on clean infrastructure
    Then data is restored within RTO
    And the audit chain still verifies
```

---

## **2. UX/UI Design System**

* ไม่มีหน้าจอผู้ใช้ใหม่ ยกเว้น admin dashboard สำหรับ SLO/health
* Web workspace (Phase 156) ใช้แสดง operational widgets
* LIFF แสดง banner เฉพาะเมื่อระบบ degraded (มีอยู่แล้วผ่าน `ProductionStateGate`)

**State machine (ops view):** `UNKNOWN` → `HEALTHY` → `DEGRADED` → `CRITICAL` → `RECOVERING`

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `telemetry-contract.ts`, `performance.schema.ts`
* `resilience-circuit.schema.ts`, `chaos.schema.ts`
* `health` DTO เดิม, `loadtest.schema.ts`
* `frontend-platform.schema.ts` (platform dimension)

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/performance.schema.ts`:
```ts
export const SloTargetSchema = z.object({
  name: z.string().min(1),
  target: z.number().min(0).max(1),
  window: z.enum(['1d', '7d', '30d']),
  metric: z.enum(['AVAILABILITY', 'LATENCY_P95', 'ERROR_RATE']),
});
export const TraceSpanSchema = z.object({
  traceId: z.string().min(16),
  spanId: z.string().min(8),
  name: z.string().min(1),
  durationMs: z.number().nonnegative(),
  platform: z.enum(['LINE_LIFF', 'WEB', 'BACKEND']),
  status: z.enum(['OK', 'ERROR']),
});
export type SloTarget = z.infer<typeof SloTargetSchema>;
export type TraceSpan = z.infer<typeof TraceSpanSchema>;
```

**กฎ SSOT:** metric name และ SLO ประกาศที่เดียว; dashboard และ alert อ้างจาก contract

---

## **4. Database & SDID Persistence Layer**

* ไม่เปลี่ยน Schema
* ใช้ตาราง telemetry/`UserDeviceMetric`/`UserInteractionLog` เดิม
* platform dimension ส่งใน payload (ยังไม่ persist จนกว่าจะมี migration)
* Retention ของ log/metric ตามนโยบายเดิม

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `chaos` | IN_SCOPE | scenario runner |
| `resilience` | IN_SCOPE | circuit breaker, retry, idempotency |
| `disaster-recovery` | IN_SCOPE | backup/restore drill |
| `performance` | IN_SCOPE | RUM ingest + bundle guard |
| `analytics` | IN_SCOPE | aggregates |
| `health` | IN_SCOPE | readiness/liveness |
| `notification` | READ_ONLY | alerting |
| `infra` | READ_ONLY | config |

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
components/performance/     PrefetchObserver, RumReporter
lib/prefetch/               prefetch-client, beaconRum
platform/infrastructure/    platform-analytics
app/(admin)/dashboard/      ops widgets (ถ้ามี)
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `components/performance/RumReporter.tsx` | มีแล้ว | LCP/INP/CLS → platform dimension
| `platform/infrastructure/platform-analytics.ts` | มีแล้ว | web_vitals → RUM
| `lib/prefetch/prefetch-client.ts` | มีแล้ว | dwell + cache hit
| `apps/backend/.../health` | มีแล้ว | readiness รวม DB/Redis/R2
| `test/k6/**` | มีแล้ว | profile 100k + smoke

### **6.3 Shell Composition**

ไม่เปลี่ยน shell; telemetry ทำงานทั้ง `LiffShell` และ `WebShell`

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `web_vitals` | `{ lcp, inp, cls, route }` | Web SLO |
| `liff_init_duration` | `{ ms, success }` | LIFF SLO |
| `api_latency` | `{ route, p95, status }` | Backend SLO |
| `circuit_state` | `{ name, state }` | Resilience |
| `chaos_result` | `{ scenario, passed }` | Drill evidence |
| `load_result` | `{ vus, errorRate, p95 }` | Capacity |

---

## **8. Security, Privacy & Compliance**

* Telemetry ห้ามมี PII/token/slip image
* Sentry/Kibana เข้าถึงตาม RBAC
* Dashboard/alert webhook เป็น secret
* Load test ห้ามยิง production โดยไม่อนุมัติ
* Backup เข้ารหัสและทดสอบ restore

---

## **9. Token Efficiency & Code Diff Policies**

Reuse-first (`beaconRum`, `resilience` primitives, k6 scripts), diff-only, contract-first, zero redundant metric names

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | SLO calc, breaker state, retry |
| Contract | `test-phase164-contracts.ts` | metric contract, no PII |
| Chaos | `chaos` module + Docker | Redis down, timeout, R2 error |
| Load | k6 | 100k profile (staging fleet) |
| DR | restore script | RTO/RPO evidence |

**Gate Conditions:** typecheck, build, contract test, chaos ผ่าน, load SLO ผ่าน (ตาม environment ที่มี)

**Self-Healing:** latency สูง → shed forecast/prefetch; queue backlog → scale worker; breaker open → queue + alert; DB replica lag → route read ไป primary ชั่วคราว

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine
* [ ] Gate 4: Security Audit
* [ ] Gate 5: Memory Check
* [ ] Gate 6: Zero-Egress Routing
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification
* [ ] Gate 9: ADR & Documentation (`ADR-164`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Trace propagation | OTel spans ทุก layer | trace ครบ
| 2 | SLO contract | `SloTarget` + dashboard | ตรง contract
| 3 | Alert rules | latency/error/queue/breaker | ทดสอบแจ้งเตือน
| 4 | Circuit breaker audit | `resilience` | เปิด/ปิดถูก
| 5 | Chaos: Redis down | scenario | degrade ไม่ล่ม
| 6 | Chaos: provider timeout | scenario | queue + retry
| 7 | Chaos: R2 error | scenario | media error state
| 8 | k6 100k profile | `test/k6` | SLO ผ่านบน staging
| 9 | DR restore drill | runbook + evidence | RPO/RTO ผ่าน
| 10 | QA & docs | `test-phase164`, ADR-164 | gate ครบ

---

## **13. Rollout, Rollback & Risk**

**Rollout:** เปิด observability ก่อน (read-only) → chaos บน staging → load บน staging fleet → production canary

**Rollback:** ปิด chaos/load feature flag; observability ไม่มีผลข้างเคียงจึงคงไว้

| Risk | Impact | Mitigation |
|---|---|---|
| Load test กระทบ staging จริง | ข้อมูลเสีย | ใช้ isolated env + seed 
| Metric cardinlity สูง | ค่าใช้จ่าย | จำกัด label + sampling
| Breaker เปิดผิด | ปฏิเสธ request | threshold + half-open probe
| Restore ไม่ครบ | data loss | drill ทุกไตรมาส
| Trace มี PII | PDPA | scrub attributes

---

## **14. Definition of Done**

* Trace ครอบ ≥95% และ SLO dashboard ตรง contract
* Chaos ทุก scenario ผ่านโดยไม่มี data loss
* Load 100k CCU ผ่าน SLO บน staging fleet (หรือมีรายงานถ้า fleet ไม่พอ)
* DR drill พิสูจน์ RPO/RTO
* `test-phase164-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-164 + runbook อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 164 ทำให้ระบบ "พิสูจน์ได้" ว่าทนโหลด กู้คืนได้ และตรวจวัดได้ ด้วย SLO เดียวกันจาก frontend ถึง backend
