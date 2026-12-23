# **Atomic Phase 157: LINE Mini App Native Integration & Service Messages**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 157: LINE Mini App Native Integration**

> ต่อจาก Phase 156 โดยใช้ core และ contracts เดิม ไม่แก้ business logic ของ backend และไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web Workspace → **157 LINE Mini App Native** → 158 Content Delivery & Offline → 159 Commerce/Payment → 160 Creator Economy → 161 AI/Social/B2B → 162 Live → 163 Security/DRM → 164 Observability/Load → 165 Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-157-LMA
* **PHASE_NAME:** LINE Mini App Native Integration & Service Messages
* **BUSINESS_GOAL:** ใช้ศักยภาพ LINE Mini App เต็มรูปแบบบน LIFF shell:
  1. Native header/safe-area ไม่ให้ UI ถูกบดบัง
  2. LINE Service Messages สำหรับข้อความธุรกรรม (ใบเสร็จ, สถานะพัสดุ, แจ้งเตือนคอร์ส) โดยไม่ต้องพึ่ง broadcast
  3. Permanent scheme `miniapp.line.me` + share target picker + permission dialog
  4. keep-alive เมื่อสลับไปแชต LINE และ Add-to-Home prompt
* **SUCCESS_METRICS:**
  * LIFF cold start TTI ≤ 1.5s, initial JS ≤ 180KB gzip
  * `liff.init()` p95 ≤ 500ms
  * Service message ส่งสำเร็จ ≥ 99% (retry + idempotency)
  * RAM ระหว่างอ่าน E-Book ≤ 30MB
  * ไม่มี native header ทับ content (safe-area ถูกต้องบน iOS/Android)
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/app/(liff)/**
apps/frontend/platform/presentation/liff-shell.tsx
apps/frontend/platform/infrastructure/liff-adapter.ts
apps/frontend/providers/liff-provider.tsx
apps/frontend/providers/SafeAreaProvider.tsx
apps/frontend/providers/NetworkMonitorProvider.tsx
apps/frontend/components/header/DynamicHeaderIntegrator.tsx
apps/frontend/components/navigation/liff-router-provider.tsx
apps/frontend/components/keep-alive/KeepAliveProvider.tsx
apps/frontend/hooks/use-liff.ts
apps/frontend/hooks/useLineShareTargetPicker.ts
apps/frontend/lib/liff/liff-sdk.ts
apps/backend/src/modules/line-service-message/**
apps/backend/src/modules/line-oa/**
apps/backend/src/modules/line-sandbox/**
packages/shared/src/schemas/line-oa-contract.ts
packages/shared/src/schemas/flex-share.schema.ts
scripts/test-phase157-contracts.ts              # ใหม่
docs/adr/ADR-157-line-miniapp-native.md          # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_156:webapplication.md
packages/shared/src/schemas/liff-auth.schema.ts
packages/shared/src/schemas/navigation.schema.ts
packages/shared/src/schemas/keep-alive-contract.ts
docs/adr/ADR-129-line-pdpa-compliance.md
```

**OUT_OF_SCOPE_STRICT:**
* เปลี่ยน Prisma Schema หรือ migration
* เก็บ LINE channel secret / access token ใน client
* ลบ flow เดิมของ LINE OA ก่อน migration เสร็จ
* แก้ business logic ของ module ที่ไม่เกี่ยวข้อง

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Native LINE Mini App experience

  Scenario: Native header and safe area
    Given the app is opened inside LINE on an iPhone with a notch
    When the LIFF shell mounts
    Then the content is offset by env(safe-area-inset-top) and bottom
    And the dynamic header title equals the current page title

  Scenario: Transactional service message
    Given an order is paid and verified
    When the backend dispatches a service message
    Then the message is delivered once per order (idempotent)
    And the LINE OA broadcast path is not used

  Scenario: Share target picker
    Given a logged-in LINE user on a product page
    When the user taps share
    Then shareTargetPicker opens with a Flex card
    And on cancel the UI returns to IDLE without error

  Scenario: Permission dialog
    Given the user wants to upload a slip photo
    When the app requests camera or photo permission
    Then the native LINE permission sheet is shown
    And a denial leaves the web file-input fallback available

  Scenario: Keep-alive across chat switch
    Given the user is reading page N
    When the user opens a LINE chat and returns
    Then the reader restores page N from the keep-alive vault
```

---

## **2. UX/UI Design System**

### **2.1 Native Shell Tokens**

| Token | LINE Mini App | Web App |
|---|---|---|
| Header | LINE native + dynamic title | own header/breadcrumb |
| Safe area | `env(safe-area-inset-*)` บังคับ | ปกติ |
| Navigation | bottom/tab + LINE back | sidebar |
| Touch target | ≥ 44px | ไม่บังคับ |
| Motion | ลด animation | เต็ม |
| Keep-alive | จำเป็น | ไม่ใช้ |

### **2.2 State Machine**

`LIFF_INIT` (splash) → `IDLE` → `LOADING` → `SUCCESS` / `ERROR` (fallback ไป web login)

### **2.3 Native Capability Matrix**

| Capability | LIFF API | Fallback |
|---|---|---|
| Share | `shareTargetPicker` | copy link / web share |
| Image | `chooseImage` | `<input type="file">` |
| Camera | permission + `chooseImage` | file input capture |
| Clipboard | `liff.clipboard` | Clipboard API |
| Scan | `scanCodeV2` | manual code entry |
| Close | `liff.closeWindow()` | browser back |

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `liff-auth.schema.ts` → ID token / profile
* `line-oa-contract.ts` → OA config และ service message
* `flex-share.schema.ts` → Flex payload
* `keep-alive-contract.ts` → snapshot
* `frontend-platform.schema.ts` → capability flags

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/line-oa-contract.ts`:
```ts
export const ServiceMessageTypeEnum = z.enum([
  'ORDER_RECEIPT', 'SHIPMENT_UPDATE', 'COURSE_REMINDER', 'ASSIGNMENT_GRADED',
]);
export const ServiceMessageRequestSchema = z.object({
  type: ServiceMessageTypeEnum,
  lineUserId: z.string().min(1),
  templateId: z.string().min(1),
  variables: z.record(z.string(), z.string()),
  idempotencyKey: z.string().min(8),
});
export type ServiceMessageRequest = z.infer<typeof ServiceMessageRequestSchema>;
```

**กฎ SSOT:** ห้ามประกอบ Flex JSON ที่ client; server สร้างจาก template + variables เท่านั้น

---

## **4. Database & SDID Persistence Layer**

* ไม่เปลี่ยน Schema ในเฟสนี้
* ใช้ตารางเดิมของ LINE OA / notification / outbox ถ้ามี
* idempotencyKey เก็บใน Redis (TTL ตาม retry window) ไม่เพิ่มตาราง
* หากต้องเก็บ delivery log ให้ทำในเฟสถัดไปผ่าน migration process

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| `line-service-message` | IN_SCOPE | dispatcher + idempotency |
| `line-oa` | IN_SCOPE | template registry / OA config |
| `line-sandbox` | READ_ONLY | ทดสอบ payload |
| `notification` / `messaging` | READ_ONLY | ใช้ queue เดิม |
| `auth` | READ_ONLY | verify LINE ID token |

* ไม่สร้าง module ใหม่ (มีอยู่แล้ว)
* Service message ต้องผ่าน queue + retry + circuit breaker เดิม (`resilience`)

---

## **6. Frontend DDD Architecture**

### **6.1 Layers**

```
apps/frontend/platform/
├── infrastructure/
│   ├── liff-adapter.ts        # จุดเดียวที่เรียก @line/liff
│   └── platform-detector.ts
└── presentation/
    └── liff-shell.tsx         # KeepAliveGate, SafeArea, telemetry
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `platform/presentation/liff-shell.tsx` | มีแล้ว | เพิ่ม `SafeAreaProvider` แบบไม่กระพริบ + service-message consent |
| `providers/SafeAreaProvider.tsx` | มีแล้ว | แก้ skeleton ให้เป็น null-render จนพร้อม |
| `components/header/DynamicHeaderIntegrator.tsx` | มีแล้ว | sync title กับ LINE native header |
| `hooks/use-liff.ts` | มีแล้ว | คงการ short-circuit เมื่อไม่อยู่ใน LINE |
| `hooks/useLineShareTargetPicker.ts` | มีแล้ว | ใช้ `shareViaLine` จาก adapter เท่านั้น |
| `components/navigation/liff-router-provider.tsx` | มีแล้ว | map back/close กับ LINE shell |
| `components/keep-alive/KeepAliveProvider.tsx` | มีแล้ว | mount เฉพาะ `needsKeepAlive` |

### **6.3 Shell Composition**

`LiffProvider` → `SafeAreaProvider` → `NetworkMonitorProvider` → `LiffRouterProvider` → `TenantThemeProvider` → `DynamicCompanyThemeProvider` → `ThemeProvider` → `KeepAliveGate` → `DynamicHeaderIntegrator` → `ProductionStateGate`

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `liff_init_duration` | `{ ms, liffId, success }` | เฝ้าระวัง init ช้า |
| `liff_memory_sample` | `{ usedMB, budgetMB, route }` | RAM guard |
| `service_message_dispatched` | `{ type, success, retryCount }` | delivery SLO |
| `capability_denied` | `{ capability, route }` | UX gap |

---

## **8. Security, Privacy & Compliance**

* Channel secret/access token อยู่ฝั่ง server เท่านั้น
* ตรวจ `X-Line-Signature` ทุก webhook (`line-signature.guard.ts`)
* ไม่ log ID token / access token / slip image
* PDPA: service message ต้องมี consent และ opt-out
* CSP: `frame-ancestors https://*.line.me`, `static.line-scdn.net`, `access.line.me`

---

## **9. Token Efficiency & Code Diff Policies**

* Reuse-first: ใช้ `LiffShell`, `useLiff`, `useLineShareTargetPicker` เดิม
* Diff-only, contract-first, zero redundant

---

## **10. Auto-QA & Self-Healing Loop**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | adapter guard, service-message template |
| Contract | `test-phase157-contracts.ts` | no static LIFF import, capabilities, OA contract |
| Integration | mock LINE server | idempotency + retry + signature |
| E2E | Playwright `liff-mock` (`isInClient=true`) | header/safe-area/share/permission |

**Gate Conditions:** typecheck, build, contract test, LIFF init ≤500ms, RAM ≤30MB

**Self-Healing:** init timeout → fallback EXTERNAL_BROWSER; RAM เกิน → revoke blob + clear canvas; service message fail → retry แล้วเข้า DLQ

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] Gate 1: SSOT Schema Sync (service message + liff auth)
* [ ] Gate 2: Zero Type Violations
* [ ] Gate 3: UI/UX State Machine 5 states
* [ ] Gate 4: Security Audit (ไม่มี secret ใน client, signature guard)
* [ ] Gate 5: LIFF Memory Check (< 30MB)
* [ ] Gate 6: Zero-Egress Routing (R2/CDN)
* [ ] Gate 7: Route Ownership Guard
* [ ] Gate 8: Data Pipeline Verification (service message + platform dimension)
* [ ] Gate 9: ADR & Documentation (`ADR-157`)

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Native header title sync | `DynamicHeaderIntegrator` | title ตรงทุกหน้า |
| 2 | Safe-area without flash | `SafeAreaProvider` | ไม่มี layout shift |
| 3 | Service-message contract | `line-oa-contract.ts` | contract test ผ่าน |
| 4 | Service-message dispatcher | `line-service-message` | idempotent + retry |
| 5 | Share/picker adapter | `liff-adapter.ts` | fallback ทำงาน |
| 6 | Permission flow | camera/photo | denial → file input |
| 7 | Keep-alive restore | `KeepAliveProvider` | กลับหน้าที่ N |
| 8 | Permanent link resolver | `/[tenant]/r/[shortCode]` | deep link ถูก |
| 9 | Add-to-home prompt | `components/pwa/**` | แสดงครั้งที่ 2 |
| 10 | QA & docs | `test-phase157`, ADR-157 | gate ครบ |

---

## **13. Rollout, Rollback & Risk**

**Rollout:** flag `NEXT_PUBLIC_LINE_NATIVE_V2=false` → LINE sandbox channel → review channel → published

**Rollback:** ปิด flag; คง LIFF webview เดิม; service message ปิดที่ server switch

| Risk | Impact | Mitigation |
|---|---|---|
| Service message policy เปลี่ยน | ส่งไม่ได้ | template registry + fallback OA push |
| Header ทับ content | UX เสีย | safe-area test matrix |
| LIFF init ช้า | TTI เกิน | lazy import + timeout + splash |
| Permission ถูกปฏิเสธ | อัปโหลดสลิปไม่ได้ | file-input fallback |

---

## **14. Definition of Done**

* Native header/safe-area ถูกต้องบน iOS + Android
* Service messages ส่งแบบ idempotent ผ่าน queue
* Share/chooseImage/scan มี fallback ครบ
* Keep-alive ทำงานใน LINE และไม่ mount บน Web
* LIFF RAM ≤ 30MB, init ≤ 500ms
* `test-phase157-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-157 + README อัปเดต

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 157 ทำให้ LIFF shell เป็น LINE Mini App เต็มรูปแบบ: native shell ที่ถูกต้อง, ข้อความธุรกรรมที่ส่งครั้งเดียว, และ capability ที่มี fallback เสมอ โดยไม่แตะ business core
