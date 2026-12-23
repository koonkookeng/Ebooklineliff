# **Atomic Phase 161: AI Learning, Social Classroom & B2B Enterprise Completion**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 161: AI, Social Learning & B2B**

> ต่อจาก Phase 160 โดยใช้ modules และ contracts เดิม ไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web → 157 LINE Native → 158 Content → 159 Commerce → 160 Creator Economy → **161 AI/Social/B2B** → 162 Live → 163 Security/DRM → 164 Observability/Load → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-161-AIS
* **PHASE_NAME:** AI Learning, Social Classroom & B2B Enterprise Completion
* **BUSINESS_GOAL:** ทำให้ AI และ social learning ใช้งานได้จริงพร้อม B2B:
  1. AI companion สรุปบทเรียน/ตอบคำถามจากหนังสือ (RAG + pgvector)
  2. Adaptive quiz ปรับความยากตามผู้เรียน, AI co-pilot สำหรับ creator
  3. Shared margin notes, study squads, leaderboard
  4. Corporate multi-seat license + HR dashboard
* **SUCCESS_METRICS:**
  * AI answer latency ≤ 4s (p95) และมี citation ของหน้า/บทเรียน
  * AI ไม่ส่ง PII ไป provider (mask ก่อนส่ง) 100%
  * Adaptive test ปรับระดับได้ตามช่วงคะแนนที่กำหนด
  * Social note แสดงเฉพาะผู้ที่มีสิทธิ์ในคอร์ส
  * Corporate seat allocation/revocation ถูกต้อง 100%
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/app/(liff)/ai-chat/**
apps/frontend/app/(liff)/squads/**
apps/frontend/app/(liff)/reader/[productId]/social/**
apps/frontend/app/(liff)/quiz/**
apps/frontend/app/(dashboard)/corporate/**
apps/frontend/app/(dashboard)/creator/co-pilot/**
apps/frontend/app/(web)/hr-dashboard/**
apps/frontend/components/ai/**
apps/frontend/components/quiz/**
apps/frontend/components/gamification/**
apps/frontend/components/reader/AiAskModal.tsx
apps/frontend/components/reader/AiReaderOverlay.tsx
apps/frontend/components/co-pilot/**
apps/backend/src/modules/ai-companion/**
apps/backend/src/modules/ai-copilot/**
apps/backend/src/modules/ai-rag/**
apps/backend/src/modules/vector-search/**
apps/backend/src/modules/adaptive-testing/**
apps/backend/src/modules/recommendation/**
apps/backend/src/modules/social-reading/**
apps/backend/src/modules/squad/**
apps/backend/src/modules/b2b/**
apps/backend/src/modules/b2b-hr/**
apps/backend/src/modules/gamification/**
apps/backend/src/modules/leaderboard/**
apps/backend/src/modules/note/**
packages/shared/src/schemas/ai-companion-contract.ts
packages/shared/src/schemas/ai-copilot-contract.ts
packages/shared/src/schemas/adaptive-testing-contract.ts
packages/shared/src/schemas/social-reading.schema.ts
packages/shared/src/schemas/squad-gamification.zod.ts
packages/shared/src/schemas/b2b-contract.ts
packages/shared/src/schemas/b2b-hr-contract.ts
scripts/test-phase161-contracts.ts              # ใหม่
docs/adr/ADR-161-ai-social-b2b.md                # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_160:creatoreconomy.md
packages/shared/src/schemas/vector-search-contract.ts
packages/shared/src/schemas/recommendation.contract.ts
apps/backend/src/modules/entitlement/**
apps/backend/src/modules/pii/**
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration (pgvector index ใช้ของเดิม)
* ส่งข้อมูลผู้ใช้/PII ให้ third-party AI โดยไม่ mask
* เปลี่ยน logic การเงิน (Phase 159–160)
* commit API key ของ AI provider

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: AI and social learning with enterprise B2B

  Scenario: Ask AI about the current book
    Given the user is reading page 42 with a valid entitlement
    When the user asks "สรุปหน้านี้ให้หน่อย"
    Then the answer cites page 42 (and nearby pages)
    And no PII is sent to the model provider

  Scenario: Adaptive quiz
    Given the learner answered 3 questions correctly
    When the next question is selected
    Then the difficulty increases within the configured band
    And a wrong answer lowers it again

  Scenario: Shared margin notes are entitlement-scoped
    Given a note written by another learner on page 10
    When a user without that course opens the page
    Then the shared note is not returned

  Scenario: Corporate seats
    Given a company bought 50 seats
    When HR allocates 50 employees
    Then each employee gets access
    And the 51st allocation is rejected

  Scenario: HR progress dashboard
    Given allocated employees
    When HR opens the dashboard
    Then completion %, quiz average and last active are shown per employee
```

---

## **2. UX/UI Design System**

| Token | LINE Mini App | Web App |
|---|---|---|
| AI chat | bottom sheet, streaming | side panel + history |
| Quiz | in-video overlay | full page |
| Social notes | drawer | split view |
| HR dashboard | อ่านอย่างเดียว | table + filters |
| Co-pilot | จำกัด | full studio |

**State machine:** `IDLE` → `ASKING`/`GENERATING` → `STREAMING` → `SUCCESS` | `ERROR` (retry)

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `ai-companion-contract.ts`, `ai-copilot-contract.ts`
* `adaptive-testing-contract.ts`
* `social-reading.schema.ts`, `squad-gamification.zod.ts`
* `b2b-contract.ts`, `b2b-hr-contract.ts`
* `vector-search-contract.ts`, `recommendation.contract.ts`

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/ai-companion-contract.ts`:
```ts
export const AiAnswerCitationSchema = z.object({
  productId: z.string().min(1),
  page: z.number().int().positive().optional(),
  lessonId: z.string().min(1).optional(),
  snippetHash: z.string().min(8),
});
export const AiAnswerSchema = z.object({
  answer: z.string().min(1),
  citations: z.array(AiAnswerCitationSchema).min(1),
  model: z.string().min(1),
  latencyMs: z.number().nonnegative(),
  piiMasked: z.boolean(),
});
export type AiAnswer = z.infer<typeof AiAnswerSchema>;
```

**กฎ SSOT:** prompt และ model config อยู่ฝั่ง server; client ส่งเฉพาะ intent + context id

---

## **4. Database & SDID Persistence Layer**

* ไม่เปลี่ยน Schema
* ใช้ pgvector embedding table และ note/squad/b2b seat เดิม
* AI request log เก็บเฉพาะ metadata (latency, tokens, model) ไม่เก็บเนื้อหา/PII

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `ai-companion` | IN_SCOPE | summarize / ask |
| `ai-rag` | IN_SCOPE | retrieve + cite |
| `vector-search` | IN_SCOPE | embedding search |
| `ai-copilot` | IN_SCOPE | outline / quiz / caption |
| `adaptive-testing` | IN_SCOPE | difficulty engine |
| `social-reading` | IN_SCOPE | shared notes |
| `squad` / `leaderboard` / `gamification` | IN_SCOPE | social loops |
| `b2b` / `b2b-hr` | IN_SCOPE | seats + HR |
| `recommendation` | IN_SCOPE | feed |
| `entitlement` | READ_ONLY | สิทธิ์ก่อนทุก AI/social call |
| `pii` | READ_ONLY | mask ก่อนส่ง provider |

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
components/ai/               AiCompanionDrawer
components/quiz/             AdaptiveQuizRunner, InVideoQuizOverlay
components/gamification/     BadgeGallery, DailyStreakWidget
components/reader/           AiAskModal, AiReaderOverlay
components/co-pilot/         OutlineStudio, SubtitleTimelineEditor
app/(liff)/ai-chat/[productId]
app/(liff)/squads, reader/[productId]/social, quiz/[lessonId]
app/(dashboard)/corporate, creator/co-pilot
app/(web)/hr-dashboard
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `components/ai/AiCompanionDrawer.tsx` | มีแล้ว | streaming + citation
| `components/quiz/AdaptiveQuizRunner.tsx` | มีแล้ว | ใช้ difficulty จาก server
| `components/reader/AiAskModal.tsx` | มีแล้ว | ส่ง page context
| `app/(dashboard)/corporate/page.tsx` | มีแล้ว | seat allocation
| `app/(web)/hr-dashboard/page.tsx` | มีแล้ว | progress table
| `components/co-pilot/OutlineStudio.tsx` | มีแล้ว | generate + save draft

### **6.3 Shell Composition**

หน้า AI/social ใน LIFF ใช้ `LiffShell`; HR และ corporate ใช้ `WebShell`

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `ai_answer` | `{ model, latencyMs, citations, piiMasked }` | คุณภาพ/ต้นทุน |
| `adaptive_level` | `{ userId, level, correctRate }` | ปรับ difficulty |
| `social_note_created` | `{ productId, page }` | engagement |
| `squad_activity` | `{ squadId, kind }` | retention |
| `b2b_seat_allocated` | `{ companyId, seats }` | B2B usage |

---

## **8. Security, Privacy & Compliance**

* Mask PII ก่อนส่ง AI provider; ห้ามส่ง ID token/cookie
* ตรวจ entitlement ทุก request (notes, chunks, AI context)
* Notes ของผู้เรียนคนอื่นเห็นได้เฉพาะคอร์สเดียวกัน และตาม setting
* B2B: tenant isolation + role check
* Rate limit AI ต่อ user เพื่อคุมต้นทุน; log โดยไม่เก็บ prompt ที่มี PII

---

## **9. Token Efficiency & Code Diff Policies**

Reuse-first (`AiCompanionDrawer`, `AdaptiveQuizRunner`, b2b services), diff-only, contract-first, zero redundant prompt logic

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | citation, difficulty band, seat limit |
| Contract | `test-phase161-contracts.ts` | schema, no PII in payload |
| Integration | mock AI provider | timeout/retry/rate limit |
| E2E | Playwright | ask AI, adaptive quiz, seat allocation |

**Gate Conditions:** typecheck, build, contract test, AI p95 ≤ 4s

**Self-Healing:** provider timeout → retry + fallback model; rate limit → queue; PII detected → block + alert; seat over-allocation → transaction + reject

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine
* [ ] Gate 4: Security Audit (PII mask, entitlement, no key)
* [ ] Gate 5: Memory Check
* [ ] Gate 6: Zero-Egress Routing
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification
* [ ] Gate 9: ADR & Documentation (`ADR-161`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | RAG retrieve + cite | `ai-rag` | citation ครบ |
| 2 | AI ask/summarize | `ai-companion` | p95 ≤ 4s |
| 3 | PII mask before provider | `pii` integration | test 100% |
| 4 | Adaptive difficulty | `adaptive-testing` | band ถูก |
| 5 | Co-pilot outline | `ai-copilot` | save draft ได้
| 6 | Shared notes | `social-reading` | entitlement-scoped
| 7 | Squads/leaderboard | `squad`/`leaderboard` | activity ถูก
| 8 | Corporate seats | `b2b` | 50/50 + reject 51
| 9 | HR dashboard | `b2b-hr` | per-employee metrics
| 10 | QA & docs | `test-phase161`, ADR-161 | gate ครบ

---

## **13. Rollout, Rollback & Risk**

**Rollout:** flag `NEXT_PUBLIC_AI_SOCIAL_V2=false` → staging → canary → production

**Rollback:** ปิด flag; AI feature ปิดได้อิสระจาก commerce

| Risk | Impact | Mitigation |
|---|---|---|
| AI หลอน/ไม่มี citation | ผู้ใช้เชื่อข้อมูลผิด | บังคับ citation + disclaimer |
| PII หลุดไป provider | PDPA | mask + block + audit |
| ต้นทุน AI พุ่ง | งบเกิน | rate limit + cache + model tier |
| Seat เกิน | B2B ผิด | transaction + unique |
| Notes รั่วข้ามคอร์ส | สิทธิ์ | entitlement filter |

---

## **14. Definition of Done**

* AI ตอบพร้อม citation, latency ≤ 4s, PII masked
* Adaptive quiz ปรับระดับได้
* Shared notes และ squads ถูกจำกัดด้วยสิทธิ์
* Corporate seats และ HR dashboard ถูกต้อง
* `test-phase161-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-161 + README อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 161 ทำให้ AI และ social learning เป็นส่วนหนึ่งของแพลตฟอร์มเดียวกับ B2B โดยใช้ vector search, entitlement และ PII guard เดิม ไม่เพิ่ม schema หรือ business rule ซ้ำ
