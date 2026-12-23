# **Atomic Phase 156: Web Application Workspace Completion (Desktop / Tablet Surface)**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 156: Web Application Workspace Completion**

> ต่อจาก `phase_155:webappandlineminiappfrontend.md` (dual-shell consolidation) โดยไม่แก้ business logic ของ backend และไม่เปลี่ยน Database Schema
>
> **Roadmap continuation (156–165):** 156 Web Workspace → 157 LINE Mini App Native → 158 Content Delivery & Offline → 159 Commerce/Payment Hardening → 160 Creator Economy & Tax → 161 AI/Social/B2B → 162 Live Classroom → 163 Security/DRM/PDPA → 164 Observability/Chaos/Load → 165 NFR/Release/Go-Live

---

## **1. Intent, Scope & Token Boundaries (กรอบเป้าหมาย 144-XZ)**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-156-WEB
* **PHASE_NAME:** Web Application Workspace Completion
* **BUSINESS_GOAL:** ทำให้ Web App (desktop/tablet) เป็น workspace เต็มรูปแบบคู่กับ LINE Mini App บน core เดียวกัน:
  1. Web shell ไม่โหลด LIFF SDK หรือ provider ของ LINE
  2. workspace ฝั่ง desktop ใช้ multi-pane, ตาราง virtualized, print/export และ keyboard shortcuts ได้
  3. session เดียว (`SessionView`) ใช้ทั้ง Web และ LINE
  4. ทุก URL มีเจ้าของเดียว ไม่มี route ที่ถูก shadow
* **SUCCESS_METRICS:**
  * Web initial JS ≤ 250KB gzip, LCP ≤ 2.5s (4G)
  * `@line/liff` ไม่อยู่ใน initial chunk ของหน้า Web ใดๆ
  * `duplicate route keys = 0`
  * ทุกหน้าจอใหม่มีครบ 5 states (INIT/IDLE/LOADING/SUCCESS/ERROR)
  * WCAG 2.1 AA ผ่าน axe บนหน้า Web หลัก
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
apps/frontend/app/(web)/**
apps/frontend/app/(admin)/**
apps/frontend/app/(dashboard)/**
apps/frontend/app/(creator)/**
apps/frontend/app/(studio)/**
apps/frontend/app/layout.tsx
apps/frontend/components/workspace/**          # ใหม่
apps/frontend/components/dashboard/**
apps/frontend/components/admin/**
apps/frontend/platform/**
apps/frontend/hooks/**
apps/frontend/lib/**
apps/frontend/providers/**
apps/frontend/middleware.ts
packages/shared/src/schemas/frontend-platform.schema.ts
scripts/test-phase156-contracts.ts             # ใหม่
docs/adr/ADR-156-web-workspace.md               # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
Phases/phase_155:webappandlineminiappfrontend.md
apps/frontend/platform/domain/shell-policy.ts
apps/frontend/platform/domain/capabilities.ts
packages/shared/src/schemas/viewport-contract.ts
packages/shared/src/schemas/auth-contract.ts
packages/shared/src/schemas/web-auth.schema.ts
```

**OUT_OF_SCOPE_STRICT:**
* แก้ business logic ของ backend (`apps/backend/src/modules/**`) ยกเว้น root controller ที่จำเป็น
* เปลี่ยน Prisma Schema หรือ migration
* ลบ URL สาธารณะที่ QR code พิมพ์ออกไปแล้ว (ต้อง redirect เท่านั้น)
* commit secret ใดๆ

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: Web workspace is a complete desktop surface without LINE baggage

  Scenario: Desktop browser never loads the LIFF SDK
    Given a user opens http://localhost:3000/checkout on a desktop browser
    And liff.isInClient() would return false
    When the Web shell mounts
    Then the LIFF SDK chunk is not requested
    And the workspace layout renders with sidebar and breadcrumb

  Scenario: Multi-pane workspace on wide viewports
    Given the viewport is at least 1280px wide
    When the user opens /merchant/orders
    Then the order list and the detail pane render side by side
    And the layout collapses to a single pane below 1024px

  Scenario: Keyboard and print are capability-driven
    Given the runtime is WEB_DESKTOP_WORKSPACE
    When the user presses "?" or "Ctrl+P"
    Then the shortcut help or the browser print dialog opens
    And the same actions are hidden in LINE

  Scenario: One session model for both shells
    Given a web session cookie and a LINE ID-token session
    When each shell resolves its session
    Then both produce a SessionView with the same fields
    And only `platform` differs

  Scenario: One URL has exactly one owner
    Given the route map for /wallet and /checkout
    When a production build is produced
    Then each path resolves to exactly one page
    And Next.js reports no conflicting entries
```

---

## **2. UX/UI Design System**

### **2.1 Shell Tokens**

| Token | Web App | LINE Mini App |
|---|---|---|
| Layout | multi-column workspace (max 1440px) | single column + safe-area |
| Navigation | sidebar + breadcrumb + command palette | bottom/tab + LINE back |
| Density | compact, hover/focus states | comfortable, touch ≥ 44px |
| Motion | full motion (respect reduced-motion) | reduced animation |
| Print | supported (`@media print`) | disabled |
| Keyboard | shortcuts + focus trap | not required |

### **2.2 Component State Matrix (5 Mandatory States)**

| State | Trigger | Web Workspace |
|---|---|---|
| `INIT` | shell boot | skeleton + session check |
| `IDLE` | ready | workspace/หน้าเว็บ |
| `LOADING` | fetch | table/graph skeleton |
| `SUCCESS` | 200 | full render |
| `ERROR` | 4xx/5xx/network | error boundary + retry + support link |

### **2.3 Workspace Capability Matrix**

| Capability | Component ที่ใช้ | ที่มา |
|---|---|---|
| `canUseMultiPane` | `WorkspaceSplitView` | `useCapability('canUseMultiPane')` |
| `canPrint` | `PrintAction` | `useCapability('canPrint')` |
| `canUseKeyboardShortcuts` | `useWorkspaceShortcuts` | `useCapability('canUseKeyboardShortcuts')` |
| `canInstallPwa` | `InstallPwaPrompt` | `useCapability('canInstallPwa')` |

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `frontend-platform.schema.ts` → `CapabilityFlagsSchema`, `PlatformContextSchema`
* `viewport-contract.ts` → `RuntimeEnvironmentEnum`, `detectRuntimeEnvironment()`
* `auth-contract.ts` / `web-auth.schema.ts` → session และ QR login
* `session-view.ts` (Phase 141) → `SessionView`, `toSessionView()`

### **3.2 ส่วนขยายที่เพิ่ม (Additive)**
`packages/shared/src/schemas/frontend-platform.schema.ts`:
```ts
export const WorkspacePaneSchema = z.object({
  id: z.string().min(1),
  route: z.string().startsWith('/'),
  title: z.string().min(1),
  pinned: z.boolean().default(false),
});
export const WorkspaceStateSchema = z.object({
  panes: z.array(WorkspacePaneSchema).max(3),
  activePaneId: z.string().min(1).nullable(),
  commandPaletteOpen: z.boolean().default(false),
});
export type WorkspacePane = z.infer<typeof WorkspacePaneSchema>;
export type WorkspaceState = z.infer<typeof WorkspaceStateSchema>;
```

**กฎ SSOT:**
1. component ห้ามอ่าน `navigator.userAgent` / `window.liff` เอง ให้ใช้ `useCapability()` เท่านั้น
2. `maxInitialJsKb` และ `maxRamBudgetMB` อ่านจาก capability flags เท่านั้น
3. workspace state เป็น client state (Zustand) ไม่เก็บลง DB

---

## **4. Database & SDID Persistence Layer**

* ไม่มีการเปลี่ยน Schema หรือ migration
* `platform` และ `environment` ส่งเป็น analytics dimension ผ่าน `platform-analytics.ts`
* ถ้าต้องการ persist workspace layout ให้ทำในเฟสภายหลังผ่าน migration process

---

## **5. Backend DDD Microservices (NestJS + Fastify)**

| Context | สถานะ | บทบาท |
|---|---|---|
| Auth / Web auth | READ_ONLY | `/api/auth/*`, `/api/v1/auth/liff/*` เดิม |
| Order / Payment | READ_ONLY | checkout และ wallet API เดิม |
| Tenant | READ_ONLY | resolve slug/UUID |
| Health | IN_SCOPE (เล็ก) | `GET /api/v1` metadata เท่านั้น |

* ไม่สร้าง module ใหม่
* BFF ใน `apps/frontend/app/api/**` เป็น adapter ระหว่าง shell กับ backend

---

## **6. Frontend DDD Architecture (IN_SCOPE หลัก)**

### **6.1 Layers**

```
apps/frontend/platform/
├── domain/
│   ├── capabilities.ts           # มีแล้ว
│   ├── shell-policy.ts           # มีแล้ว
│   ├── session-view.ts           # มีแล้ว (Phase 141)
│   └── workspace-layout.ts       # [NEW] breakpoint → pane policy
├── application/
│   ├── use-platform.ts           # มีแล้ว
│   ├── use-capability.ts         # มีแล้ว
│   ├── use-session-view.ts       # มีแล้ว
│   └── use-workspace.ts          # [NEW] Zustand adapter + shortcuts
├── infrastructure/
│   ├── web-adapter.ts            # มีแล้ว
│   └── platform-analytics.ts     # มีแล้ว
└── presentation/
    ├── platform-provider.tsx     # มีแล้ว
    ├── liff-shell.tsx            # มีแล้ว
    └── web-shell.tsx             # มีแล้ว
```

### **6.2 Component ที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `components/workspace/WorkspaceSplitView.tsx` | [NEW] | multi-pane ตาม `canUseMultiPane` |
| `components/workspace/CommandPalette.tsx` | [NEW] | `canUseKeyboardShortcuts` |
| `components/workspace/PrintAction.tsx` | [NEW] | `canPrint` + `window.print()` |
| `hooks/useWorkspaceShortcuts.ts` | [NEW] | `?`, `Ctrl/Cmd+K`, `Esc`, `Ctrl/Cmd+P` |
| `components/dashboard/MerchantSidebar.tsx` | มีแล้ว | wire เข้า workspace |

### **6.3 Shell Composition**

* `WebShell` = `DynamicCompanyThemeProvider` → `ProductionStateGate` → RUM
* `LiffShell` ไม่ถูกแตะในเฟสนี้ (Phase 157 ดูแลต่อ)
* หน้าใน `(web)`, `(admin)`, `(dashboard)`, `(creator)`, `(studio)` ใช้ `WebShell`
* หน้าใน `(liff)` ใช้ policy ของ Phase 155 (`resolveShell`)

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `platform_shell_selected` | `{ platform, environment, route }` | มีแล้ว |
| `workspace_pane_opened` | `{ route, paneId, environment }` | วัดการใช้งาน multi-pane |
| `workspace_shortcut_used` | `{ key, route }` | วัด adoption ของ keyboard |
| `capability_denied` | `{ capability, platform, route }` | หา UX ที่ขาด |

---

## **8. Security, Privacy & Compliance**

* ไม่มี secret ใน client (`NEXT_PUBLIC_*` เฉพาะค่า public)
* CSP ของ Web ไม่ต้องมี LINE domains
* Session ยังใช้ `__Host-next-auth.session-token` (`HttpOnly`, `Secure`, `SameSite=Lax`)
* ห้าม log token/slip image/PII
* Print/export ต้องไม่ bypass สิทธิ์ (`MASK_REVEAL`)

---

## **9. Token Efficiency & Code Diff Policies**

* Reuse-first: ใช้ `WebShell`, `useCapability`, `useSessionView` เดิมก่อนสร้างใหม่
* Diff-only: แตะเฉพาะไฟล์ IN_SCOPE
* Contract-first: Zod → pure function → test → UI
* Zero redundant: pane state อยู่ที่ `use-workspace` ที่เดียว

---

## **10. Auto-QA & Self-Healing Loop**

### **10.1 Test Pyramid**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | `workspace-layout`, `toSessionView` |
| Contract | `scripts/test-phase156-contracts.ts` | route ownership, no LIFF in web shell, capability gating |
| Integration | Next route handlers | QR login / checkout BFF passthrough |
| E2E | Playwright | `web-desktop`, `web-mobile` |

### **10.2 Gate Conditions**
* `pnpm typecheck` ผ่าน
* `pnpm build` ผ่าน (ห้ามรันพร้อม `next dev`; dev ใช้ `.next-dev` ตาม Phase 141)
* `test-phase156-contracts.ts` ผ่าน
* ไม่มี `@line/liff` ใน web initial chunks
* `duplicate route keys = 0`

### **10.3 Self-Healing Rules**
* bundle เกิน 250KB → dynamic import ตาราง/กราฟ
* pane ซ้ำ route เดิม → redirect ไป pane ที่มีอยู่
* capability ไม่มี → ซ่อน action และยิง `capability_denied`

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] **Gate 1: SSOT Schema Sync** — capability + workspace contract เดียว
* [ ] **Gate 2: Zero Type Violations** — strict TS ผ่าน
* [ ] **Gate 3: UI/UX State Machine** — ครบ 5 states
* [ ] **Gate 4: Security Audit** — ไม่มี secret ใน bundle, CSP Web ถูกต้อง
* [ ] **Gate 5: Memory Check** — Web heap ไม่มี leak จาก pane ที่ปิด
* [ ] **Gate 6: Zero-Egress Routing** — สื่อผ่าน R2/CDN เดิม
* [ ] **Gate 7: Route Ownership Guard** — ไม่มี URL ซ้ำ
* [ ] **Gate 8: Data Pipeline Verification** — platform dimension ถูกส่ง
* [ ] **Gate 9: ADR & Documentation** — `ADR-156-web-workspace.md` + README

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | DoD |
|---|---|---|---|
| 1 | Workspace layout policy | `platform/domain/workspace-layout.ts` | unit test 3 breakpoints |
| 2 | Workspace state hook | `platform/application/use-workspace.ts` | pane open/close/active |
| 3 | Split view | `components/workspace/WorkspaceSplitView.tsx` | 1/2/3 panes ตาม width |
| 4 | Command palette + shortcuts | `CommandPalette.tsx`, `useWorkspaceShortcuts.ts` | `?`, `⌘K`, `Esc`, `⌘P` |
| 5 | Print action | `PrintAction.tsx` | `canPrint` เท่านั้น |
| 6 | Session façade wiring | `useSessionView` ใน admin header | platform ถูกต้อง |
| 7 | Web route audit | route inventory | duplicate = 0 |
| 8 | QR login web flow | `(web)/auth/qr-login` + `components/auth/desktop-qr-login.tsx` | e2e ผ่าน |
| 9 | Checkout / wallet web | `(web)/checkout`, `(web)/wallet` | 5 states + responsive |
| 10 | QA & docs | `test-phase156-contracts.ts`, ADR-156 | gate ครบ |

---

## **13. Rollout, Rollback & Risk**

**Rollout:** feature flag `NEXT_PUBLIC_WORKSPACE_V2=false` → staging → tenant `default` → 7 วัน → เปิดทั้งหมด

**Rollback:** ปิด flag; route เดิมต้องไม่ถูกย้ายจนจบ monitoring window

| Risk | Impact | Mitigation |
|---|---|---|
| workspace หนักบน tablet | LCP เกิน | dynamic import ตาราง/กราฟ |
| pane state ค้าง memory | RAM leak | dispose ตอนปิด pane + test |
| route group shadow | 404 | route inventory + e2e crawl |
| print เผยข้อมูล mask | PDPA | print ใช้ field ที่ผ่าน permission |

---

## **14. Definition of Done**

* Web shell ไม่มี LIFF SDK ใน initial chunk
* workspace ครบ multi-pane / print / keyboard ตาม capability
* SessionView เดียวทั้งสอง shell
* `test-phase156-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-156 และ README อัปเดต
* ไม่มี secret ถูก commit

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 156 ปิดฝั่ง Web App ให้สมบูรณ์: หน้าจอ workspace ระดับ desktop ที่ใช้ capability contract เดียวกับ LINE Mini App, session model เดียว และ route ownership เดียว โดยไม่เพิ่ม business logic หรือ schema ใหม่
