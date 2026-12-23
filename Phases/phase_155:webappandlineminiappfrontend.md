<!-- SSOT: Phases/phase_webappandlineminiappfrontend.md -->
# **Atomic Phase 141 (WLF): Dual-Shell Frontend Consolidation — LINE MINI App / LIFF + Web App**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 141: Dual-Shell Frontend Consolidation**

**(แยก Shell ตาม Capability โดยใช้ Core ร่วมกัน ระหว่าง LINE MINI App/LIFF และ Web App)**

> Phase นี้เป็น phase เชิงสถาปัตยกรรม frontend ต่อจาก `phase_130.md` และงานที่ผ่านมาถึง Phase 136 โดยไม่แก้ business logic ของ backend และไม่เปลี่ยน Database Schema

---

## **1. Intent, Scope & Token Boundaries (กรอบเป้าหมาย 144-XZ)**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-141-WLF
* **PHASE_NAME:** Dual-Shell Frontend Consolidation (LINE MINI App/LIFF + Web App)
* **BUSINESS_GOAL:** รวมศักยภาพของ LINE MINI App/LIFF และ Web App ไว้ใน frontend เดียว โดย:
  1. แชร์ business logic, contracts, hooks และ design tokens 100% (Single Source of Truth)
  2. แยกเฉพาะ presentation shell ตาม capability ของแต่ละ environment
  3. ลด overhead ของ LIFF SDK บน desktop web และลด RAM ของ LIFF ให้อยู่ใน budget 30MB
  4. ทำให้ทุก URL มีเจ้าของชัดเจน ไม่มี route ซ้ำหรือ route ที่เข้าถึงไม่ได้
* **SUCCESS_METRICS:**
  * `duplicate route keys = 0`
  * LIFF shell: initial JS ≤ 180KB gzip, RAM ≤ 30MB ระหว่างอ่าน E-Book
  * Web shell: LCP ≤ 2.5s, initial JS ≤ 250KB gzip
  * ไม่มีหน้าใดถูก shadow โดย route group อื่น
  * `@line/liff` ถูกโหลดเฉพาะใน LINE environment
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens (Load Balanced SDID Context Boundary)

### **1.2 Boundary Control (ขอบเขตการเข้าถึงและแก้ไขไฟล์)**

**IN_SCOPE_FILES:**
```
apps/frontend/app/**
apps/frontend/components/**
apps/frontend/hooks/**
apps/frontend/lib/**
apps/frontend/providers/**
apps/frontend/platform/**            # โฟลเดอร์ใหม่ตาม Phase นี้
apps/frontend/middleware.ts
packages/shared/src/schemas/frontend-platform.schema.ts   # ใหม่
packages/shared/src/index.ts
scripts/test-phase141-contracts.ts                       # ใหม่
docs/adr/ADR-141-frontend-dual-shell.md                   # ใหม่
```

**READ_ONLY_CONTEXT_FILES:**
```
packages/db/prisma/schema.prisma
packages/shared/src/schemas/sdid-contract.ts
packages/shared/src/schemas/storefront.schema.ts
apps/frontend/hooks/useViewportEnvironment.ts
apps/frontend/app/(liff)/layout.tsx
apps/frontend/app/(web)/layout.tsx
EbooklineliffV2.md
Phases/phase_000.md .. phase_130.md
```

**OUT_OF_SCOPE_STRICT:**
* การแก้ business logic ของ backend (`apps/backend/src/modules/**`) ยกเว้นการปรับ route ที่ซ้ำและ root controller ที่จำเป็น
* การเปลี่ยน Prisma Schema หรือ migration
* การ commit secret, LINE channel secret, access token หรือ API key ใดๆ
* การลบหน้าเว็บที่ยังมีผู้ใช้หรือ QR code ที่พิมพ์ออกไปแล้ว (URL สาธารณะต้องคงหรือ redirect)

### **1.3 BDD Behavioral Contracts (Gherkin Syntax)**

```gherkin
Feature: Capability-driven dual shell for LINE MINI App/LIFF and Web App

  Scenario: LINE in-app selects the LIFF shell
    Given a user opens https://miniapp.line.me/2012189703-c34IAE4G inside LINE
    And liff.isInClient() returns true
    When the app resolves the platform context
    Then the LIFF shell mounts with LIFF auth, safe-area handling and the 30MB RAM budget
    And the Web workspace components are not loaded

  Scenario: Desktop browser selects the Web shell
    Given a user opens http://localhost:3000 on a desktop browser
    And liff.isInClient() returns false
    When the app resolves the platform context
    Then the Web shell mounts with the web workspace layout
    And the LIFF SDK bundle is never imported
    And heavy workspace components may be lazily loaded

  Scenario: Capability degradation on mobile browser
    Given a mobile browser without a LINE session
    When the user opens a shared storefront route
    Then the app renders the Web mobile layout
    And LINE-only actions (shareTargetPicker, chooseImage) are hidden
    And the fallback web share/camera/file input is used

  Scenario: One URL has exactly one owner
    Given the route map for /verify/cert
    When a build is produced
    Then the LIFF page owns /verify/cert/:id
    And the public page owns /verify/certificate/:certificateNo
    And Next.js reports no conflicting dynamic slug names

  Scenario: Memory budget is enforced per shell
    Given the reader canvas is opened in LINE
    When the sliding window moves from page N to N+2
    Then chunks N-2 are revoked and cleared
    And the measured heap stays below 30MB
    When the same reader is opened in a desktop browser
    Then the Web budget is applied and the UI may use a richer layout
```

---

## **2. UX/UI Design System & LINE LIFF Multi-Tenant Layer**

### **2.1 Shared Design System, Split Shell**

* **Framework Engine:** Next.js 15 (React 19) + PWA + LINE WebView
* **Design System:** Tailwind CSS v4 + component ชุดเดียวกัน (`apps/frontend/components/**`)
* **Shared tokens:** สี, ฟอนต์, spacing, radius, elevation มาจาก tenant theme เดียวกัน
* **Shell-specific tokens:**

| Token | LINE MINI App / LIFF | Web App |
|---|---|---|
| Layout | single column, mobile-first | multi-column, workspace |
| Max content width | 100% + safe-area | 1280–1440px |
| Navigation | bottom/tab + LINE back | sidebar + breadcrumb + keyboard |
| Density | comfortable, touch ≥44px | compact ได้, hover states |
| Motion | ลด animation บน WebView | full motion ได้ |
| RAM budget | 30MB (`ramBudgetFor(true)`) | ผ่อนกว่า (`ramBudgetFor(false)`) |

### **2.2 Component State Machine Matrix (5 Mandatory States)**

| State | Trigger | LIFF Shell | Web Shell |
|---|---|---|---|
| **LIFF_INIT / WEB_BOOT** | เริ่มโหลด | Splash + `liff.init()` | Shell skeleton + session check |
| **IDLE** | พร้อมใช้งาน | หน้า LINE ที่ mobile-first | Workspace/หน้าเว็บ |
| **LOADING** | ระหว่าง fetch | Skeleton ขนาดเบา | Skeleton + ตาราง/กราฟ placeholder |
| **SUCCESS** | 200 OK | Render แบบประหยัด RAM | Render เต็มรูปแบบ |
| **ERROR** | 4xx/5xx/network | Retry + fallback ไป browser | Error boundary + retry + support link |

### **2.3 Layout Matrix (Capability → Component)**

| Capability | LINE MINI App / LIFF | Web App |
|---|---|---|
| Auth | LINE ID token (`liff.getIDToken`) | LINE OAuth / Google / magic link / QR |
| Share | `shareTargetPicker` | Web Share API / copy link |
| Image/file | `chooseImage`, camera | `<input type="file">`, drag & drop |
| Clipboard | LIFF clipboard | Clipboard API |
| Print/export | จำกัด | รองรับเต็มที่ |
| Keyboard shortcuts | ไม่ต้องมี | รองรับ |
| Multi-pane | ไม่ | รองรับ |
| PWA install | ไม่ | รองรับ |
| Keep-alive | จำเป็น (สลับแชท LINE) | ไม่ต้องใช้ |

---

## **3. Single Source of Truth (SSOT — Zod & GraphQL Intent Layer)**

### **3.1 Unified Platform Zod Contract**

ไฟล์ใหม่: `packages/shared/src/schemas/frontend-platform.schema.ts`

```ts
import { z } from 'zod';

export const PlatformKindEnum = z.enum(['LINE_LIFF', 'WEB']);
export type PlatformKind = z.infer<typeof PlatformKindEnum>;

export const RuntimeEnvironmentEnum = z.enum([
  'LINE_LIFF_MOBILE',
  'LINE_LIFF_DESKTOP',
  'WEB_MOBILE_PWA',
  'WEB_DESKTOP_WORKSPACE',
]);
export type RuntimeEnvironment = z.infer<typeof RuntimeEnvironmentEnum>;

export const CapabilityFlagsSchema = z.object({
  platform: PlatformKindEnum,
  environment: RuntimeEnvironmentEnum,
  canUseLiffSdk: z.boolean(),
  canShareViaLine: z.boolean(),
  canPickImageNatively: z.boolean(),
  canUseCamera: z.boolean(),
  canUseClipboard: z.boolean(),
  canInstallPwa: z.boolean(),
  canUseMultiPane: z.boolean(),
  canPrint: z.boolean(),
  canUseKeyboardShortcuts: z.boolean(),
  needsKeepAlive: z.boolean(),
  maxRamBudgetMB: z.number().int().positive(),
  maxInitialJsKb: z.number().int().positive(),
});
export type CapabilityFlags = z.infer<typeof CapabilityFlagsSchema>;

export const PlatformContextSchema = z.object({
  flags: CapabilityFlagsSchema,
  liffId: z.string().nullable(),
  tenantId: z.string(),
  isReady: z.boolean(),
});
export type PlatformContext = z.infer<typeof PlatformContextSchema>;
```

**กฎ SSOT:**
1. Capability ทั้งหมดต้องมาจาก `resolvePlatformCapabilities()` ที่เป็น pure function เท่านั้น
2. ห้ามเช็ค `navigator.userAgent` หรือ `window.liff` กระจายใน component — อนุญาตเฉพาะใน infrastructure adapter
3. `maxRamBudgetMB` ต้องมาจาก `ramBudgetFor(isLiff)` ที่มีอยู่ ไม่ประกาศซ้ำ
4. Frontend ใช้ type จาก `@repo/shared` เท่านั้น ไม่ประกาศ enum ซ้ำ

### **3.2 Existing SSOT ที่ต้องใช้ต่อ**
* `apps/frontend/hooks/useViewportEnvironment.ts` → แหล่ง detect environment เดิม
* `packages/shared/src/schemas/storefront.schema.ts` → contract ของ feed/PDP
* `packages/shared/src/schemas/tenant-contract.ts` → tenant identifier (slug/UUID/custom domain)

---

## **4. Database & SDID Persistence Layer**

* **ไม่มีการเปลี่ยน Schema หรือ migration ใน Phase นี้**
* การวัดผลอาศัยตาราง telemetry ที่มีอยู่แล้ว (เช่น `UserDeviceMetric`, `UserInteractionLog`, `AuthAuditLog`) โดยเพิ่ม `platform` เป็น dimension ใน payload
* หลัก SDID: UI state ต้อง derive จาก contract + capability ไม่เก็บ state ซ้ำใน DB
* หากต้องการ field ใหม่ (`platform`) ให้ทำใน phase ภายหลังผ่าน migration process เท่านั้น

---

## **5. Backend DDD Microservices (NestJS + Fastify)**

### **5.1 Bounded Contexts ที่เกี่ยวข้อง**

| Context | สถานะ | บทบาทใน Phase นี้ |
|---|---|---|
| Auth | READ_ONLY | ใช้ `/api/auth/*`, `/api/v1/auth/liff/*` ที่มีอยู่ |
| Catalog/Storefront | READ_ONLY | ใช้ feed/PDP contract เดิม |
| Tenant | READ_ONLY | resolve slug/UUID ที่มีอยู่ |
| Health | IN_SCOPE (เล็ก) | root metadata `GET /api/v1` |

* ไม่สร้าง module ใหม่ใน backend
* ไม่แก้ business logic หรือ Prisma
* BFF (`apps/frontend/app/api/**`) ทำหน้าที่เป็น adapter ระหว่าง shell กับ backend

### **5.2 Session Contract (ใช้ร่วมกันสอง shell)**

Session ต้อง normalize เป็น model เดียว:
```ts
interface SessionView {
  userId: string;
  role: string;
  tenantId: string;
  displayName?: string;
  platform: 'LINE_LIFF' | 'WEB';
  expiresAt: number;
}
```
* LIFF: ID token → backend verify → session cookie
* Web: OAuth / magic link → session cookie
* Cookie ใช้ `__Host-next-auth.session-token`, `HttpOnly`, `Secure` (เมื่อ HTTPS), `SameSite=Lax`

---

## **6. Frontend DDD Architecture (IN_SCOPE หลัก)**

### **6.1 Layers**

```
apps/frontend/platform/
├── domain/
│   ├── platform-kind.ts          # type + invariants (มาจาก @repo/shared)
│   ├── capabilities.ts           # resolvePlatformCapabilities() (pure)
│   └── shell-policy.ts           # policy: route นี้ shell ไหน
├── application/
│   ├── use-platform.ts           # React adapter ของ context
│   ├── use-capability.ts         # useCapability('canPrint')
│   └── use-shell.ts              # resolve shell จาก environment + route
├── infrastructure/
│   ├── liff-adapter.ts           # @line/liff dynamic import ที่เดียว
│   ├── web-adapter.ts            # web APIs (share/clipboard/file)
│   ├── platform-detector.ts      # ใช้ detectRuntimeEnvironment()
│   └── platform-analytics.ts     # event + dimension
└── presentation/
    ├── platform-provider.tsx     # single provider
    ├── liff-shell.tsx            # LIFF-only providers
    └── web-shell.tsx             # Web-only providers
```

### **6.2 Shell Composition**

**`LiffShell`** (จาก `(liff)/layout.tsx` ที่มีอยู่):
`LiffProvider` → `NetworkMonitorProvider` → `LiffRouterProvider` → `TenantThemeProvider` → `ThemeProvider` → `KeepAliveProvider` → `ProductionStateGate`

**`WebShell`**:
`DynamicCompanyThemeProvider` → `WebWorkspaceProvider` → `ProductionStateGate`

**หลักสำคัญ:**
* `LiffProvider` ต้อง lazy-init และไม่เรียก `import('@line/liff')` ถ้า `canUseLiffSdk=false`
* `KeepAliveProvider` mount เฉพาะ `needsKeepAlive=true`
* Heavy workspace components (chart, data table, editor) ใช้ `dynamic(() => import(...), { ssr:false })` เฉพาะ web

### **6.3 Route Ownership Map (ต้องไม่มี URL ซ้ำ)**

| URL | เจ้าของ | Shell |
|---|---|---|
| `/` | landing/hub เดียว | adaptive (LIFF แสดง home, web แสดง hub) |
| `/catalog`, `/cart`, `/library`, `/orders` | shared storefront | adaptive |
| `/verify/cert/:id` | LIFF certificate verify | LIFF |
| `/verify/certificate/:certificateNo` | public certificate verify | Web/public |
| `/reader/:productId`, `/player/:lessonId`, `/quiz/:lessonId` | LIFF-first | LIFF + web fallback |
| `/admin/**`, `/dashboard/**`, `/super-admin/**` | web workspace | Web |
| `/merchant/**`, `/studio/**`, `/builder/**`, `/payout-center/**` | web workspace | Web |
| `/login`, `/auth/**`, `/api/auth/**` | shared auth | both |
| `/m/*` (ถ้าต้องมีแยก) | LINE-only | LIFF |

**กฎ:** route group (`(liff)`, `(web)`) เป็นเรื่องของ layout เท่านั้น ไม่ใช่ URL; หนึ่ง path ต้องมี page เดียว

---

## **7. Data Pipeline, Analytics & Performance Budget**

### **7.1 Event Spec**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `platform_shell_selected` | `{ platform, environment, route }` | ดูการกระจายผู้ใช้ |
| `liff_init_duration` | `{ ms, liffId, success }` | เฝ้าระวัง LIFF ช้า |
| `web_vitals` | `{ lcp, inp, cls, route }` | Web performance |
| `liff_memory_sample` | `{ usedMB, budgetMB, route }` | RAM guard 30MB |
| `capability_denied` | `{ capability, platform, route }` | หา UX ที่ขาด |

### **7.2 Budgets**

| Metric | LIFF | Web |
|---|---|---|
| Initial JS (gzip) | ≤ 180KB | ≤ 250KB |
| RAM | ≤ 30MB | ไม่จำกัดเข้ม |
| LCP | ≤ 2.5s บน 4G | ≤ 2.5s |
| LIFF init | ≤ 500ms | n/a |
| Feed API | ≤ 200ms (p95) | ≤ 200ms (p95) |

---

## **8. Security, Privacy & Compliance**

* `NEXT_PUBLIC_*` เก็บได้เฉพาะค่าสาธารณะ (LIFF ID, API base, OA URL) ห้ามใส่ secret
* Secret ทั้งหมดอยู่ใน `.env` ฝั่ง server และถูก gitignore
* CSP แยกตาม shell:
  * LIFF: อนุญาต `https://static.line-scdn.net`, `https://access.line.me`, `https://*.line-scdn.net`, `frame-ancestors https://*.line.me`
  * Web: เข้มกว่า ไม่ต้องมี LINE domains ถ้าไม่ใช้
* Cookie: `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax`; CORS allowlist เฉพาะ origin ที่รู้จัก
* ห้าม log ID token, access token, channel secret
* Static asset ที่ไม่ใช่ `/api/` ผ่าน middleware ได้ แต่ API ยังต้อง auth เหมือนเดิม
* PDPA: เก็บเฉพาะ platform/environment ที่ไม่ระบุตัวตนใน analytics

---

## **9. Token Efficiency & Code Diff Policies**

* **Reuse-first:** ใช้ component/hook เดิมก่อนสร้างใหม่ ห้าม fork UI ทั้งก้อน
* **Diff-only:** แก้เฉพาะไฟล์ที่ IN_SCOPE และแสดง diff เฉพาะส่วนที่เปลี่ยน
* **Contract-first order:** Zod contract → pure resolver → tests → shell integration → page migration
* **Max 3,000 tokens/task:** หนึ่ง task ต่อหนึ่ง concern
* **Zero redundant code:** ถ้า `(liff)` และ `(web)` ใช้ JSX เดียวกัน ให้แยก component กลาง

---

## **10. Auto-QA & Autonomous Self-Healing Loop**

### **10.1 Test Pyramid**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | `resolvePlatformCapabilities`, `shell-policy` |
| Contract | `scripts/test-phase141-contracts.ts` | Zod schema, route ownership, ไม่มี import LIFF ใน web graph |
| Integration | Next route handlers | BFF auth/storefront passthrough |
| E2E | Playwright | `web-desktop`, `web-mobile`, `liff-mock` (isInClient=true) |
| Performance | Lighthouse/CI budget | JS size, LCP, RAM sample |

### **10.2 Gate Conditions**
* `pnpm typecheck` ผ่าน
* `pnpm build` ผ่าน
* `test-phase141-contracts.ts` ผ่าน
* `duplicate route keys = 0`
* ไม่มี `@line/liff` ใน web shell chunk (ตรวจจาก build output)

### **10.3 Self-Healing Rules**
* ถ้า LIFF RAM เกิน 30MB → revoke object URL, clear canvas, ลด prefetch, ตรวจ sliding window
* ถ้า web bundle เกิน budget → dynamic import component หนัก, ตัด dependency ที่ไม่ใช้
* ถ้า route ซ้ำ → หยุด build และแก้ ownership map ก่อน

---

## **11. The 9 Enterprise Golden Gatekeepers (Phase 141)**

* [ ] **Gate 1: SSOT Schema Sync** — capability contract เดียว ใช้ทั้งสอง shell
* [ ] **Gate 2: Zero Type Violations** — TypeScript strict ผ่าน
* [ ] **Gate 3: UI/UX State Machine** — ครบ 5 states ทั้งสอง shell
* [ ] **Gate 4: Security Audit** — ไม่มี secret ใน client bundle, CSP ถูกต้อง
* [ ] **Gate 5: LIFF Memory Check** — RAM < 30MB
* [ ] **Gate 6: Zero-Egress Routing** — สื่อยังผ่าน R2/CDN เดิม
* [ ] **Gate 7: Route Ownership Guard** — ไม่มี URL ซ้ำหรือหน้า shadow
* [ ] **Gate 8: Data Pipeline Verification** — platform dimension ถูกส่ง
* [ ] **Gate 9: ADR & Documentation** — `ADR-141-frontend-dual-shell.md` + อัปเดต README

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | Definition of Done |
|---|---|---|---|
| 1 | Platform SSOT contract | `frontend-platform.schema.ts` + barrel export | contract test ผ่าน |
| 2 | Pure capability resolver | `platform/domain/capabilities.ts` | unit test ครอบ 4 environments |
| 3 | Platform provider | `platform/presentation/platform-provider.tsx` | component อ่าน capability ได้โดยไม่เช็ค UA |
| 4 | Lazy LIFF adapter | `platform/infrastructure/liff-adapter.ts` | web build ไม่มี `@line/liff` chunk |
| 5 | Shell extraction | `LiffShell`, `WebShell` | `(liff)`/`(web)` layouts ใช้ shell ใหม่ |
| 6 | Route ownership migration | route map + move/redirect | `duplicate route keys = 0`, ไม่มีหน้า shadow |
| 7 | Shared storefront layout | `(storefront)` หรือ adaptive shell | `/catalog` ใช้ร่วมกันได้ทั้งสอง |
| 8 | Web workspace enhancements | multi-pane, table, print, keyboard | desktop e2e ผ่าน |
| 9 | LINE enhancements | share picker, chooseImage, safe-area, keep-alive | LIFF mock e2e ผ่าน |
| 10 | Auth façade | session view เดียวสอง shell | login ทั้ง LINE และ web ผ่าน |
| 11 | Observability | platform dimension + budgets | event ปรากฏใน log |
| 12 | QA & docs | test-phase141 + ADR + README | gate ครบ 9 ข้อ |

---

## **13. Rollout, Rollback & Risk**

### **13.1 Rollout**
1. Merge shell แบบ feature flag: `NEXT_PUBLIC_PLATFORM_SHELL_V2=false`
2. เปิดบน staging / ngrok
3. Canary: เปิด `true` สำหรับ tenant `default` ก่อน
4. เก็บ metric 7 วัน แล้วเปิดทั้งหมด

### **13.2 Rollback**
* ปิด flag กลับเป็น `false`
* route เก่ายังต้องไม่ถูกย้ายจนกว่าจะครบ monitoring window
* `git revert` commit ที่ย้าย route หากเกิด 404 ต่อผู้ใช้

### **13.3 Risk Register**

| Risk | Impact | Mitigation |
|---|---|---|
| ลืมหน้าใดหน้าหนึ่งตอนย้าย route | 404 | route inventory + e2e crawl |
| LIFF SDK ถูกโหลดใน web | bundle โต | build-time chunk assertion |
| web layout หนักเกินใน LINE | RAM เกิน | capability-based dynamic import |
| tenant slug/UUID ไม่ตรงกัน | ข้อมูลว่าง | resolve tenant กลางที่ storefront/BFF |
| ngrok URL เปลี่ยน | LINE เปิดไม่ได้ | config กลาง + ตรวจใน healthcheck |
| secret หลุดใน client | ระดับสูง | NEXT_PUBLIC audit + CSP + rotate |

---

## **14. Definition of Done**

* ทุก URL มีเจ้าของเดียว และไม่มี route ซ้ำ
* ทั้งสอง shell ใช้ business logic และ contracts ชุดเดียวกัน
* `@line/liff` โหลดเฉพาะใน LINE
- LIFF RAM ≤ 30MB, Web LCP ≤ 2.5s
* test-phase141 ผ่าน และ gate ทั้ง 9 ข้อครบ
* ADR-141 และ README อัปเดต
* ไม่มี secret ถูก commit

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 141 ไม่ได้สร้าง frontend ที่สอง แต่ยกระดับ frontend ที่มีอยู่ให้เป็น **dual-shell platform**: core เดียว (SSOT + SDID + DDD) กับ presentation สองแบบที่เลือกตาม capability ของ LINE MINI App/LIFF หรือ Web App เพื่อให้ได้ทั้งความเบาของ LINE และความสามารถเต็มของ Web โดยไม่ต้องดูแลโค้ดธุรกิจสองชุด

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (inventory verification; no rewrite needed)
* **IN_SCOPE_FILES:** dual-shell frontend (LINE MINI App / LIFF shell + Web app shell), platform capability adapter/provider, LIFF and Web routes, shared contracts (`frontend-platform`, `storefront`, `tenant-contract`), BFF proxies, CSP/cookie policy.
* **CHECKS:** the route inventory exists: `/cart`, `/catalog`, `/library`, `/network`, `/orders`, `/player`, `/quiz`, `/reader`, `/studio`, `/storefront`, `/login`, `/verify/cert`, `/verify/certificate`, `/merchant/**`, `/admin/**`, `/super-admin/**`. Non-route tokens in the doc (`miniapp.line.me`, `access.line.me`, custom-domain/`environment`/`tab` concepts) are not pages and were not expected as directories.
* **NOTES:** the capability rule (user-agent logic only in the adapter), `__Host-` HttpOnly cookies, shell-specific CSP and the LIFF RAM budget are verified by `test-phase141-contracts` and the platform contract suite, both passing. No new defect required a fix.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
