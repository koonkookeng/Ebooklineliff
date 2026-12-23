<!-- SSOT: Phases/phase_135.md (retrospective record; implementation already merged) -->
# **Atomic Phase 135: Local Environment Loading & Redis Topology Selection**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-135-ENVREDIS
* **PHASE_NAME:** Zero-Dependency `.env` Loader + Standalone/Cluster Redis Selection
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** ให้ backend โหลด `.env.local`/`.env` ในเครื่อง dev ได้เองโดยไม่เพิ่ม dependency และให้เลือก Redis แบบ standalone สำหรับ dev/test ได้โดยไม่กระทบ production ที่เป็น cluster

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
apps/backend/src/infra/config/env-loader.ts
apps/backend/src/infra/redis/redis-mode.ts
apps/backend/src/infra/redis/redis-cluster.service.ts
apps/backend/src/main.ts
README.md        # §11.9 / §11.10
```

**OUT_OF_SCOPE**
* เพิ่ม `dotenv`
* เปลี่ยน production topology จาก Redis Cluster

## **3. BDD Behavioral Contracts**

```gherkin
Feature: Local env loading and Redis topology

  Scenario: Real environment wins
    Given DATABASE_URL is already set in the process
    And .env contains another DATABASE_URL
    Then the process value is kept

  Scenario: Precedence of files
    Given .env.local and .env both exist
    Then values from .env.local win per key
    And missing keys are filled from .env

  Scenario: Production skip
    Given NODE_ENV=production
    Then no env file is loaded
    Unless ENV_LOADER_FORCE=true

  Scenario: Standalone Redis for local dev
    Given REDIS_MODE=standalone
    Then RedisClusterService dials REDIS_URL (or the first node) as a single client
    And cluster mode stays the default when REDIS_MODE is absent
```

## **4. `env-loader.ts` Contract**

* `parseDotEnv(content)` รองรับ comment, บรรทัดว่าง, `export KEY=`, quote `"`/`'`, inline `#`, CRLF, `=` ในค่า และทิ้ง key ที่ผิดรูป
* `applyEnv(parsed, target)` เติมเฉพาะ key ที่ไม่มีหรือเป็นค่าว่าง (real env ชนะเสมอ)
* `loadEnvFiles(options)` ค่าเริ่มต้น `.env.local` > `.env`; `NODE_ENV=production` ข้าม (ยกเว้น `force`/`ENV_LOADER_FORCE=true`); คืน `{ loaded, skippedProduction }`
* `main.ts` เรียก loader **ก่อน** `AppConfigSchema.parse(process.env)`

> หมายเหตุภายหลัง: Phase 141 ขยาย default lookup ให้ไล่ขึ้นไปจนถึง monorepo root เมื่อ cwd เป็น `apps/backend` เพื่อให้ `pnpm dev` ผ่าน Turbo ได้โดยไม่ต้อง `source .env`

## **5. Redis Topology Contract**

* `resolveRedisMode(raw)` — `standalone` เมื่อระบุชัดเจน มิฉะนั้น `cluster` (fail toward production shape)
* `parseRedisNodes(raw, fallback)` — comma-separated `host:port`, fallback `172.28.0.11:6379`
* `standaloneRedisUrl(nodes, explicitUrl)` — explicit `REDIS_URL` ชนะ ไม่งั้นใช้ node แรก
* `RedisClusterService.onModuleInit()`
  * `standalone` → `new Redis(url, { password: REDIS_PASSWORD })`
  * cluster → `new Redis.Cluster(nodes, { redisOptions: { password }, dnsLookup, enableReadyCheck, scaleReads: 'slave', maxRedirections: 16 })`
* ไม่เปลี่ยน key/TTL/sliding-window behavior ของ reader

## **6. Security & Operations**

* ไม่ log ค่าจาก env
* `.env` ถูก gitignore
* Cluster password ยังถูกส่งผ่าน `REDIS_PASSWORD`

## **7. Verification**

`scripts/test-phase135-contracts.ts` (8 groups):
parser, apply precedence, loader precedence, production skip/force, main wiring (no dotenv), Redis helpers, service parity, docs/memory

## **8. Gatekeepers**

* [x] Zero new dependencies
* [x] Production behavior ไม่เปลี่ยน (cluster default)
* [x] Real env ชนะไฟล์
* [x] CRLF/comment/quote edge cases มี test
* [x] Docs §11.9/§11.10 + memory

## **9. Definition of Done**

* Dev รันได้โดยไม่ต้อง export env เอง (หลัง Phase 141)
* Redis standalone ใช้ได้ใน dev และ cluster ยังเป็น default

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (reviewed in pass 4; contract suite 8 → 9 checks)
* **IN_SCOPE_FILES:** `apps/backend/src/infra/config/env-loader.ts`, secret-file loader, Redis mode config, `apps/backend/src/infra/database/prisma.service.ts`, README §11.9/§11.10, ADR-135, memory record — present as real implementation.
* **FIXES:** **F-012 (partial)** — `DATABASE_POOL_MAX` is now applied to the Prisma datasource URL via the new pure `pooledDatabaseUrl` helper (`connection_limit`, existing params preserved, explicit limits never overridden, invalid values ignored). `DATABASE_POOL_MIN` has no Prisma relational equivalent and stays a compose sizing hint.
* **OPEN:** **F-012** stays open for the boot-time `InfrastructureEnvSchema` parse: the strict schema requires `POSTGRES_*` and `R2_*`, which the backend compose service does not receive, so parsing it today would break production boot. It needs a compose env extension in the same change (documented rather than half-wired).
* **DOCS:** this status block; findings F-012 note updated.
* **CONTRACTS:** `scripts/test-phase135-contracts.ts` 8 → 9 checks (pool URL application); 3× pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
