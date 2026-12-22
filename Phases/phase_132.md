<!-- SSOT: Phases/phase_132.md (retrospective record; implementation already merged) -->
# **Atomic Phase 132: Edge API Proxy Worker (Cloudflare Worker in front of the NestJS API)**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-132-EDGE
* **PHASE_NAME:** Edge API Proxy Worker
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** เปลี่ยน `apps/backend/src/worker.ts` จาก stub `{ ok: true }` เป็น edge router ที่มี health/readiness จริง พร้อม failover ไป origin replica, header hygiene, request-id และ timeout budget
* **ADR:** `docs/adr/ADR-132-edge-api-proxy.md`

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
apps/backend/src/worker.ts
apps/backend/src/edge/cloudflare-workers/api-edge-proxy.ts
packages/shared/src/schemas/edge-worker.schema.ts
packages/shared/src/index.ts
apps/backend/wrangler.toml
docs/adr/ADR-132-edge-api-proxy.md
```

**OUT_OF_SCOPE**
* รัน NestJS/Fastify ทั้งหมดบน Cloudflare Workers (ต้องใช้ Node APIs เช่น `node:net`, Prisma engine)
* เก็บ secret ใด ๆ ใน `apps/backend/wrangler.toml`

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Edge proxy in front of the API

  Scenario: Liveness without an origin
    Given API_ORIGIN is not configured
    When GET /health is requested
    Then the Worker answers 200 with Cache-Control: no-store

  Scenario: Readiness requires an origin
    Given API_ORIGIN is empty
    Then GET /ready returns 503
    When API_ORIGIN is configured
    Then GET /ready returns 200

  Scenario: Origin failover
    Given two replica origins
    When the primary returns 5xx
    Then the request retries the next origin
    And a 4xx business error is relayed unchanged

  Scenario: Timeout budget
    Given an origin that never responds
    When the 800ms attempt / 2000ms total budget expires
    Then the next origin is attempted
    And exhaustion returns EDGE_UPSTREAM_TIMEOUT

  Scenario: Header trust boundary
    Given a client sends x-forwarded-for or x-request-id
    Then inbound forwarding headers are discarded
    And the edge stamps them from CF-Connecting-IP and a validated-or-minted request id
```

## **4. SSOT Contract (`edge-worker.schema.ts`)**

* Zod env shape (origins, region, budgets) พร้อม default
* Health/error payload schemas + timestamp
* `EDGE_PROXY_ATTEMPT_TIMEOUT_MS = 800`, `EDGE_PROXY_TOTAL_TIMEOUT_MS = 2000`
* Origin parsing: trim, dedupe, ทิ้ง invalid, primary-first
* URL join ที่รักษา path/query โดยไม่มี double slash
* Header sanitising helpers (hop-by-hop, forwarding headers)
* Request-id classifier และ health/retry classifiers
* Typed error envelopes: `EDGE_ORIGIN_UNCONFIGURED` (503), `EDGE_UPSTREAM_UNAVAILABLE` (502), `EDGE_UPSTREAM_TIMEOUT` (502)

## **5. Worker Design**

* `worker.ts` เป็น thin entry ที่ delegate ไป `handleEdgeRequest`
* `/health` = liveness, `/ready` = readiness (200 เมื่อมี origin)
* path อื่นทั้งหมด proxy ไป `API_ORIGIN`; `EDGE_REPLICA_ORIGINS` เป็น failover walk
* 5xx/408/network error/timeout → origin ถัดไป; 4xx ส่งกลับตามเดิม
* ตัด hop-by-hop headers ทั้งสองทาง; ไม่เชื่อ `x-forwarded-*`, `x-real-ip`, `x-edge-region`, `x-request-id` ที่ส่งเข้ามา
* stamp `x-forwarded-for`/`x-real-ip` จาก `CF-Connecting-IP`, `x-forwarded-proto: https`, `x-forwarded-host`, region และ request id ที่ validate หรือ mint ใหม่ แล้ว echo กลับ
* HEAD/204 ต้อง bodyless

## **6. Configuration**

`apps/backend/wrangler.toml` ประกาศ `API_ORIGIN` และ `EDGE_REPLICA_ORIGINS` เป็น vars (ไม่ใช่ secrets)
ถ้า `API_ORIGIN` ว่าง: `/health` ยัง 200 แต่ `/ready` และ proxied paths ตอบ 503

## **7. Verification**

`scripts/test-phase132-contracts.ts` (12 checks):
env/defaults, payload shapes, origin ordering, URL join, header hygiene, request id, health/ready, relay, failover, timeout, bodyless edges, wiring/ADR/README

## **8. Gatekeepers**

* [x] SSOT schema ↔ worker ↔ wrangler ↔ README ตรงกัน
* [x] Zero type violations (backend/frontend tsc)
* [x] Error envelope ชัดเจนแทน `{ ok: true }` ปลอม
* [x] Security: hop-by-hop stripping, ไม่เชื่อ forwarding headers, ไม่มี secret ใน wrangler
* [x] LIFF memory path ไม่ถูกแตะ (Worker ไม่ render)
* [x] Zero-egress routing: Worker ทำแค่ API routing; สื่ออยู่บน R2/CDN
* [x] No DB writes ที่ edge
* [x] ADR-132 + README §11.6 อัปเดต
* [x] Contract test ผ่าน 3 รอบ

## **9. Definition of Done**

* Worker ทำหน้าที่ edge router ได้จริง พร้อม health/ready และ failover
* ไม่มี secret ใน config ของ Worker
* ข้อจำกัดเดิมใน README §11.6 ถูกปิดพร้อมหลักฐาน

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** Cloudflare Worker edge API proxy (worker entry, wrangler vars), barrel, ADR-132, README gap closure — present as real implementation.
* **FIXES:** none required. Reviewed: HEAD/204 bodyless relay, unconfigured-origin 503 envelope, worker entry parity, and the documented README gap being resolved.
* **DOCS:** `docs/adr/ADR-132-edge-api-proxy.md` already existed; this status block records the pass-4 verification.
* **CONTRACTS:** `scripts/test-phase132-contracts.ts` 12 checks (edges, parity) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
