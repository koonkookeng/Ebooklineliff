# **Atomic Phase 165: NFR Baseline, Release Engineering & LINE Mini App Production Go-Live**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 165: NFR, Release Engineering & Go-Live**

> เฟสปิดท้ายต่อจาก Phase 164: รวม NFR, testing strategy, CI/CD, accessibility/i18n และขั้นตอนเปิดตัว LINE Mini App + Web App จริง
> **ตำแหน่งใน roadmap:** 156 Web → 157 LINE Native → 158 Content → 159 Commerce → 160 Creator Economy → 161 AI/Social/B2B → 162 Live → 163 Security/DRM → 164 Observability/Load → **165 Release/Go-Live**

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-165-REL
* **PHASE_NAME:** NFR Baseline, Release Engineering & Go-Live
* **BUSINESS_GOAL:** ปิดโครงการด้วยหลักฐานคุณภาพและขั้นตอนเปิดตัวที่ย้อนกลับได้:
  1. NFR ที่วัดผลได้ (performance, availability, reliability, cost)
  2. Testing strategy + quality gates ใน CI
  3. CI/CD แบบ blue-green/canary + feature flags + automated rollback
  4. Accessibility (WCAG 2.1 AA) และ internationalization readiness
  5. LINE Mini App review และ production go-live checklist
* **SUCCESS_METRICS:**
  * CI เขียวครบ (`pnpm typecheck`, `pnpm build`, contract suites, e2e smoke)
  * Coverage ≥ 80% (critical path ≥ 90%)
  * Availability 99.9%, API p95 < 300ms, error rate < 0.1%
  * LCP ≤ 2.5s, LIFF initial JS ≤ 180KB, Web ≤ 250KB gzip
  * axe critical/serious = 0 บนหน้าหลัก
  * Go-live checklist 100%
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
package.json
turbo.json
playwright.config.ts
e2e/**
scripts/verify-all.ts
scripts/check-bundle-size.ts
.github/workflows/**
README.md
docs/operations-runbook.md
docs/on-call-rotation.md
docs/phase-roadmap-130.md
apps/frontend/app/manifest.webmanifest/route.ts
apps/frontend/app/global-error.tsx                # [NEW] ถ้ายังไม่มี
apps/frontend/app/not-found.tsx                   # [NEW] ถ้ายังไม่มี
scripts/test-phase165-contracts.ts                 # ใหม่
docs/adr/ADR-165-release-go-live.md                # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_164:observabilityload.md
docs/adr/ADR-130-go-live-rollout.md
docs/adr/ADR-127-owasp-pentest-disaster-recovery.md
docs/on-call-rotation.md
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ business logic
* เปิด production โดยไม่มี checklist/approval
* commit secret, signing key หรือ LINE channel secret
* ลบ phase documents หรือ evidence

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Ship with evidence and a safe rollback

  Scenario: CI quality gate
    Given a pull request
    When CI runs
    Then typecheck, build, contract suites and e2e smoke must pass
    And the bundle guard must be within budget

  Scenario: Canary release
    Given a new frontend build
    When it is deployed to the canary tenant
    Then error rate and LCP stay within SLO for the window
    And the flag can promote or roll back instantly

  Scenario: Accessibility
    Given the main LIFF and Web pages
    When axe scans them
    Then there are no critical or serious violations
    And keyboard focus order is logical on Web

  Scenario: LINE Mini App review
    Given the app is submitted to LINE
    When the reviewer checks privacy policy, scopes and content
    Then the submitted package matches the reviewed build hash
    And the privacy policy and terms are reachable

  Scenario: Go-live
    Given all gates are green
    When production rollout completes
    Then health checks pass
    And on-call is notified with the release notes
```

---

## **2. UX/UI Design System**

* ไม่มีฟีเจอร์ UI ใหม่ ยกเว้น `global-error` / `not-found` ที่สอดคล้องดีไซน์เดิม
* หน้า error ต้องมีภาษาไทย อังกฤษ และปุ่มกลับหน้าหลัก/ติดต่อซัพพอร์ต
* Web และ LIFF ใช้ token ชุดเดียวกันจาก tenant theme

**State machine (error pages):** `ERROR` → `RETRY` | `GO_HOME` | `CONTACT_SUPPORT`

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `version-contract.ts` → build version/hash
* `infra-env.schema.ts` → env ที่จำเป็น
* `frontend-platform.schema.ts` → JS budgets
* `performance.schema.ts` → SLO targets
* `security-csp.schema.ts` → CSP

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/version-contract.ts`:
```ts
export const ReleaseManifestSchema = z.object({
  version: z.string().min(1),
  buildHash: z.string().min(8),
  releasedAt: z.string().datetime(),
  targets: z.array(z.enum(['LINE_MINI_APP', 'WEB_APP'])).min(1),
  rollbackFlag: z.string().min(1),
  notesUrl: z.string().url().optional(),
});
export type ReleaseManifest = z.infer<typeof ReleaseManifestSchema>;
```

**กฎ SSOT:** version/hash ที่แสดงใน client ต้องมาจาก build env เดียวกับ `ReleaseManifest`

---

## **4. Database & SDID Persistence Layer**

* ไม่เปลี่ยน Schema
* Release metadata เก็บใน artifact/CI ไม่ใช่ DB
* Backup/restore อ้างขั้นตอนจาก Phase 164 (DR drill)

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `health` | READ_ONLY | readiness/liveness |
| `version` | READ_ONLY | version check |
| `infra` | READ_ONLY | env/config |
| ทุก context อื่น | FROZEN | ไม่แก้ในเฟสนี้ |

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
app/global-error.tsx        [NEW] error boundary ระดับ root
app/not-found.tsx           [NEW] 404 ที่ใช้ token เดิม
app/manifest.webmanifest/   PWA manifest
platform/presentation/      shells (155–157)
e2e/                        Playwright specs
playwright.config.ts        projects: web-desktop, web-mobile, liff-mock
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `app/global-error.tsx` | [NEW] | error UI 3 ภาษา + retry/home |
| `app/not-found.tsx` | [NEW] | 404 + ค้นหา |
| `playwright.config.ts` | มีแล้ว | เพิ่ม project `liff-mock` |
| `e2e/**` | มีแล้ว | smoke: login, catalog, checkout, reader, admin
| `.github/workflows/**` | มีแล้ว | quality gate + canary job
| `scripts/verify-all.ts` | มีแล้ว | รวม contract suites + prisma + tsc + bundle

### **6.3 Shell Composition**

Release ไม่เปลี่ยน shell composition; ตรวจทั้ง `LiffShell` และ `WebShell` ด้วย smoke เดียวกัน

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `release_deployed` | `{ version, buildHash, target }` | audit การปล่อย
| `release_rollback` | `{ version, reason }` | incident
| `web_vitals` | `{ lcp, inp, cls }` | SLO หลังปล่อย
| `liff_init_duration` | `{ ms, success }` | LIFF SLO |

---

## **8. Security, Privacy & Compliance**

* ก่อนปล่อย: dependency scan, secret scan, CSP lint, permission review
* Privacy policy + terms + PDPA consent เข้าถึงได้
* LINE scopes น้อยที่สุด; ตรวจ `channel_id` และ domain whitelist
* Sign release artifact และเก็บ hash ที่ใช้ตรวจกับ LINE review
* Rollback flag ต้องไม่เปิดเผย secret

---

## **9. Token Efficiency & Code Diff Policies**

Reuse-first (`verify-all`, CI workflows เดิม), diff-only, contract-first, zero redundant release scripts

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | release manifest, budget math |
| Contract | `test-phase165-contracts.ts` | version/JS budget/SLO docs |
| Integration | CI | typecheck + build + verify:all |
| E2E | Playwright | smoke ทั้ง 3 projects |
| A11y | axe | LIFF + Web หน้าหลัก |
| Perf | Lighthouse CI | LCP/bundle |

**Gate Conditions:** ทุกข้อใน §11 + CI เขียว

**Self-Healing:** canary error สูง → rollback flag อัตโนมัติ; LCP เกิน → เปิด budget alert; a11y fail → block merge; health fail → หยุด rollout

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine (รวม error/not-found)
* [ ] Gate 4: Security Audit (secret scan, CSP, PDPA)
* [ ] Gate 5: Memory Check (LIFF ≤30MB)
* [ ] Gate 6: Zero-Egress Routing
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification (release + platform dimension)
* [ ] Gate 9: ADR & Documentation (`ADR-165`, README, runbook)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | NFR table | README/docs | วัดผลได้ทุกข้อ
| 2 | Error/404 pages | `global-error`, `not-found` | 3 ภาษา + a11y
| 3 | Playwright projects | `liff-mock` + smoke | ผ่านทั้ง 3
| 4 | CI quality gate | workflow | บล็อก merge เมื่อ fail
| 5 | Canary + rollback | workflow + flag | rollback ได้จริง
| 6 | Lighthouse budget | CI | ตาม §7 ของ phase 141
| 7 | axe scan | CI | critical/serious = 0
| 8 | i18n readiness | locale strings | ไม่มี hardcode ใหม่
| 9 | LINE review package | checklist + privacy/terms | ครบ
| 10 | Go-live runbook | `docs/operations-runbook.md` | checklist 100%
| 11 | Final verification | `test-phase165`, `verify-all` | เขียวครบ
| 12 | ADR & release notes | ADR-165 | เผยแพร่ได้

---

## **13. Rollout, Rollback & Risk**

**Rollout:**
1. CI เขียว + artifact signed
2. Staging (LIFF mock + LINE sandbox channel)
3. Canary tenant `default` (WEB + LINE review channel)
4. เก็บ metric 7 วัน
5. เปิดทุก tenant + LINE published channel

**Rollback:** ปิด flag / คืน previous build ตาม `ReleaseManifest.rollbackFlag`; database ไม่เปลี่ยนในชุดเฟสนี้จึงย้อนได้ทันที

| Risk | Impact | Mitigation |
|---|---|---|
| LINE review ไม่ผ่าน | เปิดตัวช้า | checklist + privacy/terms + scopes น้อยสุด
| Canary มองไม่เห็น error | incident | SLO alert + rollback อัตโนมัติ
| a11y ไม่ผ่าน | ผู้ใช้บางกลุ่มใช้ไม่ได้ | axe gate + manual check
| Release กับ dev ชนกัน | build เพี้ยน | `.next` vs `.next-dev` (Phase 141)
| Evidence หาย | audit ไม่ได้ | phase files + ADR + CI logs

---

## **14. Definition of Done**

* NFR ทุกข้อมีตัววัดและหลักฐาน
* CI quality gate ทำงานจริงและบล็อกได้
* Canary + rollback ทดสอบแล้ว
* Accessibility และ i18n ผ่านเกณฑ์
* LINE Mini App review package พร้อม
* Go-live checklist 100% และ on-call ได้รับแจ้ง
* `test-phase165-contracts.ts` + `verify-all` ผ่าน
* ADR-165, README และ runbook อัปเดต
* ไม่มี secret ถูก commit

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 165 ปิดวงจรทั้งโครงการ: จาก contract และ shell ที่วัดได้ → chaos/load ที่พิสูจน์ความทน → release ที่มี canary และ rollback จนถึงการเปิดตัว LINE Mini App + Web App ที่ตรวจสอบย้อนกลับได้ครบทุกหลักฐาน
