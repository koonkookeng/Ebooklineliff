# **Atomic Phase 162: Live Streaming & Real-Time Interactive Classroom**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 162: Live Streaming & Interactive Classroom**

> ต่อจาก Phase 161 โดยใช้ modules และ contracts เดิม ไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web → 157 LINE Native → 158 Content → 159 Commerce → 160 Creator Economy → 161 AI/Social/B2B → **162 Live Classroom** → 163 Security/DRM → 164 Observability/Load → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-162-LIV
* **PHASE_NAME:** Live Streaming & Real-Time Interactive Classroom
* **BUSINESS_GOAL:** จัดชั้นเรียนสดที่ดูได้ทั้ง LINE Mini App และ Web:
  1. Ultra-low latency (< 1.5s) ผ่าน WebRTC / Amazon IVS
  2. Entitlement gatekeeper กันการแชร์ลิงก์
  3. แชทสด, สติกเกอร์ LINE, ยกมือ, โพลล์
  4. Multi-room stream key + OBS/RTMP
  5. Live-to-VOD อัตโนมัติเมื่อจบ
* **SUCCESS_METRICS:**
  * Glass-to-glass latency ≤ 1.5s (p95)
  * Unauthorized viewer เข้าห้องไม่ได้ 100%
  * Chat delivery ≥ 99% (ordered per room)
  * Live-to-VOD พร้อมภายใน 5 นาทีหลังจบ
  * Drop rate < 1% บน 4G
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/app/(liff)/live/**
apps/frontend/components/live/**
apps/frontend/components/live/WebRtcIvsPlayer.tsx
apps/frontend/components/live/LiveChatOverlay.tsx
apps/frontend/components/live/LiveInteractionOverlay.tsx
apps/frontend/components/live/LivePollModal.tsx
apps/frontend/lib/live/live-client.ts
apps/frontend/lib/stream/live-gatekeeper-client.ts
apps/backend/src/modules/live/**
apps/backend/src/modules/stream/**
apps/backend/src/modules/notification/**
apps/backend/src/modules/entitlement/**
packages/shared/src/schemas/live-contract.ts
packages/shared/src/schemas/live-entitlement-contract.ts
packages/shared/src/schemas/live-to-vod.schema.ts
packages/shared/src/schemas/hls-stream-contract.ts
scripts/test-phase162-contracts.ts              # ใหม่
docs/adr/ADR-162-live-classroom.md               # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_161:aisocialb2b.md
apps/backend/src/modules/resilience/**
packages/shared/src/schemas/stream-contract.ts
docs/adr/ADR-125-multi-region-edge.md
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration
* เก็บ stream key / RTMP credential ใน client หรือ repo
* เปลี่ยน payment/entitlement business logic
* commit recorded media

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Entitled, low-latency live classroom

  Scenario: Entitled user joins
    Given a user owns the live class
    When the user opens /live/{sessionId}
    Then a short-lived playback token is issued
    And the player starts within 3 seconds

  Scenario: Link sharing without entitlement
    Given a non-owner opens a shared live link
    When the gatekeeper checks entitlement
    Then playback is denied with a purchase CTA
    And the stream URL is never returned

  Scenario: Interactive poll
    Given the instructor starts a poll
    When a viewer votes
    Then the vote is recorded once per user
    And live results update for everyone

  Scenario: Hand raise
    Given a viewer raises a hand
    When the instructor approves
    Then the viewer is queued to speak
    And the queue order is visible to the instructor

  Scenario: Live to VOD
    Given the live session ends
    When the VOD pipeline completes
    Then the replay appears in the course library
    And the HLS playlist is signed like any lesson
```

---

## **2. UX/UI Design System**

| Token | LINE Mini App | Web App |
|---|---|---|
| Player | fixed 16:9 + tabs | main stage + side chat |
| Chat | bottom sheet | right column |
| Interact | sticker, hand raise, poll | + keyboard shortcuts |
| Low bandwidth | auto quality drop | manual selector |

**State machine:** `IDLE` → `JOINING` → `LIVE` → `RECONNECTING` → `ENDED` | `ERROR`

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `live-contract.ts`, `live-entitlement-contract.ts`
* `live-to-vod.schema.ts`, `hls-stream-contract.ts`, `stream-contract.ts`
* `entitlement.schema.ts` (READ_ONLY)

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/live-contract.ts`:
```ts
export const LiveInteractionKindEnum = z.enum(['CHAT', 'STICKER', 'HAND_RAISE', 'POLL_VOTE']);
export const LiveInteractionSchema = z.object({
  sessionId: z.string().min(1),
  kind: LiveInteractionKindEnum,
  payload: z.record(z.string(), z.string()),
  clientId: z.string().min(8),
  sentAt: z.number().int().nonnegative(),
});
export const LivePlaybackTokenSchema = z.object({
  sessionId: z.string().min(1),
  token: z.string().min(16),
  expiresAt: z.number().int().positive(),
  qualities: z.array(z.string().min(1)).min(1),
});
export type LiveInteraction = z.infer<typeof LiveInteractionSchema>;
export type LivePlaybackToken = z.infer<typeof LivePlaybackTokenSchema>;
```

**กฎ SSOT:** token และ playlist มาจาก server; client ห้ามประกอบ stream URL เอง

---

## **4. Database & SDID Persistence Layer**

* ไม่เปลี่ยน Schema
* ใช้ตาราง live session, entitlement, chat log เดิม
* chat เก็บแบบ append-only; poll vote มี unique per user
* ถ้าต้องเพิ่ม latency metric ให้ทำ migration แยก

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `live` | IN_SCOPE | session lifecycle, rooms, stream keys |
| `stream` | IN_SCOPE | HLS/signing, gatekeeper, IVS integration |
| `entitlement` | IN_SCOPE | ตรวจสิทธิ์ก่อนแจก token |
| `notification` | IN_SCOPE | แจ้งเตือนเริ่ม/เลิกไลฟ์ |
| `resilience` | READ_ONLY | circuit breaker |
| `line-service-message` | READ_ONLY | แจ้งเตือนผ่าน LINE |

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
app/(liff)/live/[sessionId]/page.tsx
components/live/            WebRtcIvsPlayer, LiveChatOverlay, LiveInteractionOverlay, LivePollModal
lib/live/live-client.ts
lib/stream/live-gatekeeper-client.ts
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `components/live/WebRtcIvsPlayer.tsx` | มีแล้ว | reconnect + quality
| `components/live/LiveChatOverlay.tsx` | มีแล้ว | ordered chat + rate limit
| `components/live/LiveInteractionOverlay.tsx` | มีแล้ว | hand raise + sticker
| `components/live/LivePollModal.tsx` | มีแล้ว | one vote/user
| `app/(liff)/live/[sessionId]/page.tsx` | มีแล้ว | token → player

### **6.3 Shell Composition**

LIFF viewer ใช้ `LiffShell`; instructor studio ใช้ `WebShell`

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `live_joined` | `{ sessionId, platform }` | engagement |
| `live_latency` | `{ ms, quality }` | SLO |
| `live_interaction` | `{ kind, sessionId }` | interaction rate |
| `live_poll_result` | `{ pollId, counts }` | teaching insight |
| `live_to_vod` | `{ sessionId, lessonId, ms }` | pipeline SLO |

---

## **8. Security, Privacy & Compliance**

* Stream key/RTMP credential อยู่ฝั่ง server; rotate ได้
* Playback token อายุสั้น ผูก session + user
* Gatekeeper ตรวจ entitlement ทุกครั้งก่อนคืน playlist
* Chat ต้องผ่าน moderation และ rate limit
* ห้ามบันทึก/แชร์ภาพผู้เรียนโดยไม่ได้รับความยินยอม
* PDPA: เก็บ chat ตาม retention ที่ประกาศ

---

## **9. Token Efficiency & Code Diff Policies**

Reuse-first (`WebRtcIvsPlayer`, live services), diff-only, contract-first, zero redundant gatekeeper logic

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | token scope, vote uniqueness |
| Contract | `test-phase162-contracts.ts` | schema, no stream key in client |
| Integration | mock IVS/webhook | join/deny/reconnect |
| E2E | Playwright | entitled vs non-entitled, poll, hand raise |

**Gate Conditions:** typecheck, build, contract test, latency ≤1.5s (staging)

**Self-Healing:** reconnect ด้วย backoff; latency สูง → ลด quality; chat lag → queue; VOD fail → retry + alert

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine
* [ ] Gate 4: Security Audit (token, gatekeeper, no stream key)
* [ ] Gate 5: Memory Check
* [ ] Gate 6: Zero-Egress Routing
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification
* [ ] Gate 9: ADR & Documentation (`ADR-162`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Playback token | shared schema + service | scope ถูก |
| 2 | Gatekeeper | `live-gatekeeper-client` + server | non-owner = deny |
| 3 | Player reconnect | `WebRtcIvsPlayer` | กลับมาเล่นได้
| 4 | Chat ordering | overlay + server seq | ≥99%
| 5 | Hand raise/poll | interaction overlay | 1 vote/user
| 6 | Multi-room keys | live admin | rotate ได้
| 7 | OBS/RTMP docs | runbook | instructor ใช้ได้
| 8 | Live-to-VOD | pipeline | ≤5 นาที
| 9 | QA & docs | `test-phase162`, ADR-162 | gate ครบ

---

## **13. Rollout, Rollback & Risk**

**Rollout:** flag `NEXT_PUBLIC_LIVE_V2=false` → instructor test room → canary course → production

**Rollback:** ปิด flag; VOD ที่สร้างแล้วยังใช้ได้

| Risk | Impact | Mitigation |
|---|---|---|
| ลิงก์หลุดให้คนนอก | รายได้/สิทธิ์ | gatekeeper + short token |
| Stream key รั่ว | ถูกแฮก | server-only + rotate |
| Latency สูง | การสอนเสีย | quality drop + region |
| Chat สแปม | UX | rate limit + moderation |
| VOD ไม่เสร็จ | ขาด replay | retry + alert |

---

## **14. Definition of Done**

* Entitled users join ได้, others denied 100%
* Latency ≤1.5s p95, chat ≥99%
* Poll/hand raise ทำงานแบบ idempotent
* Multi-room keys ปลอดภัยและ rotate ได้
* Live-to-VOD ปรากฏในคลังคอร์ส
* `test-phase162-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-162 + README อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 162 เพิ่มชั้นเรียนสดแบบ low-latency ที่ปลอดภัยด้วย entitlement gatekeeper มี interaction ครบ และแปลงเป็น VOD ได้อัตโนมัติ โดยใช้ stream engine เดิม
