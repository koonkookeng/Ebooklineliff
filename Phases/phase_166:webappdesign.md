# **Atomic Phase 166: Web Application Design System & Responsive UX Implementation**

# **🚀 มาตรฐานการขยายเฟสการพัฒนาซอฟต์แวร์ระดับ Enterprise (AN-HDS V4.0)**

## **เฟสปฏิบัติการ: Atomic Phase 166: Web App & LINE LIFF Responsive Design**

> ต่อจาก Phase 165 โดยนำ Design SSOT `design.md` ไปใช้กับทั้ง Web App และ LINE LIFF / Mini App
> ไม่แก้ business logic ของ backend และไม่เปลี่ยน Database Schema
> **ตำแหน่งใน roadmap:** 156 Web Workspace → 157 LINE Native → 158 Content → 159 Commerce → 160 Creator Economy → 161 AI/Social/B2B → 162 Live → 163 Security/DRM → 164 Observability/Load → 165 Release/Go-Live → **166 Web App Design**

---

## **1. Intent, Scope & Token Boundaries**

### **1.1 Phase Metadata**

* **PHASE_ID:** PHASE-166-DES
* **PHASE_NAME:** Web Application Design System & Responsive UX Implementation
* **BUSINESS_GOAL:** ทำให้ทุกหน้าจอฝั่งลูกค้า (A1–A9) ใช้ design system ชุดเดียวที่ปรับตาม shell:
  1. Token เดียว (สี, ฟอนต์, spacing, radius, motion, safe-area) ต่อยอดจาก `styles/globals.css`
  2. LIFF = single-column + bottom nav + safe-area; Web = multi-column workspace + mega menu + sidebar
  3. ทุกหน้ามี 5 states (INIT/IDLE/LOADING/SUCCESS/ERROR)
  4. Accessibility WCAG 2.1 AA และ performance budget ตาม shell
* **SUCCESS_METRICS:**
  * Token parity: ไม่มีสี/spacing hardcode นอก token (grep = 0)
  * Responsive ผ่าน 320–1440px ทุกหน้า A1–A9
  * axe critical/serious = 0
  * LIFF initial JS ≤ 180KB gzip, Web ≤ 250KB
  * LCP ≤ 2.5s, reader page load ≤ 800ms
  * ทุกหน้ามี 5 states และมี visual regression baseline
* **MAX_TOKEN_BUDGET_PER_TASK:** 3,000 tokens

### **1.2 Boundary Control**

**IN_SCOPE_FILES:**
```
design.md
apps/frontend/styles/globals.css
apps/frontend/styles/safe-area.css
apps/frontend/app/globals.css
apps/frontend/app/(liff)/storefront/**
apps/frontend/app/(liff)/catalog/**
apps/frontend/app/(liff)/pdp/**
apps/frontend/app/(liff)/cart/**
apps/frontend/app/(liff)/checkout/**
apps/frontend/app/(liff)/reader/**
apps/frontend/app/(liff)/player/**
apps/frontend/app/(liff)/orders/**
apps/frontend/app/(liff)/profile/**
apps/frontend/app/(liff)/affiliate/**
apps/frontend/app/(web)/**
apps/frontend/components/storefront/**
apps/frontend/components/search/**
apps/frontend/components/pdp/**
apps/frontend/components/cart/**
apps/frontend/components/checkout/**
apps/frontend/components/payment/**
apps/frontend/components/reader/**
apps/frontend/components/player/**
apps/frontend/components/orders/**
apps/frontend/components/gamification/**
apps/frontend/components/affiliate/**
apps/frontend/components/navigation/**
apps/frontend/components/header/**
apps/frontend/platform/presentation/**
apps/frontend/platform/domain/**
apps/frontend/providers/**
packages/shared/src/schemas/frontend-platform.schema.ts
scripts/test-phase166-contracts.ts               # ใหม่
docs/adr/ADR-166-webapp-design.md                 # ใหม่
e2e/visual/**                                    # ใหม่ (baseline)
```

**READ_ONLY_CONTEXT_FILES:**
```
EbooklineliffV2.md
design.md
Phases/phase_156:webapplication.md
Phases/phase_157:lineminiapp-native.md
Phases/phase_158:contentdelivery.md
Phases/phase_159:commercepayment.md
packages/shared/src/schemas/storefront.schema.ts
packages/shared/src/schemas/catalog.zod.ts
packages/shared/src/schemas/cart.schema.ts
packages/shared/src/schemas/order.schema.ts
packages/shared/src/schemas/reader.schema.ts
packages/shared/src/schemas/hls-stream-contract.ts
packages/shared/src/schemas/gamification-contract.ts
packages/shared/src/schemas/affiliate-contract.ts
```

**OUT_OF_SCOPE_STRICT:**
* แก้ business logic ของ backend (`apps/backend/src/modules/**`)
* เปลี่ยน Prisma Schema หรือ migration
* คัดลอก asset/โลโก้/ฟอนต์/ข้อความจากแบรนด์อื่น (design.md §15)
* ลบ URL สาธารณะที่ QR code พิมพ์ออกไปแล้ว
* commit secret หรือรูปที่มี PII

### **1.3 BDD Behavioral Contracts**

```gherkin
Feature: One design system across LINE LIFF and Web App

  Scenario: Token-driven theming
    Given a tenant with primary color #0ea5e9
    When the storefront loads
    Then --primary-color is #0ea5e9 on the root container
    And no component uses a hardcoded brand color

  Scenario: LIFF single-column shell
    Given the app runs inside LINE on a 375px viewport
    When the user opens the home page
    Then the layout is single column with the 5-tab bottom nav
    And the bottom nav respects the safe-area inset

  Scenario: Web multi-column shell
    Given the app runs in a desktop browser at 1440px
    When the user opens the storefront
    Then the mega menu and persistent sidebar are visible
    And predictive search returns instant results with thumbnails

  Scenario: Product detail multi-format
    Given a hybrid bundle product
    When the user switches tabs Physical / E-Book / Course
    Then each tab shows only its own format details
    And the sticky CTA keeps the correct price

  Scenario: Checkout never lies about success
    Given a user uploaded a slip
    When the verifier is still processing
    Then the UI stays in LOADING
    And only a server-confirmed result shows the green tick

  Scenario: Reader memory budget
    Given the reader is open on page N in LINE
    When the user moves to N+2
    Then N-2 chunks are revoked
    And the heap stays below 30MB

  Scenario: Course player resume
    Given a lesson previously watched to 04:12
    When the user opens it
    Then playback resumes near 04:12
    And the quality selector shows the active bitrate

  Scenario: Orders and entitlements
    Given a paid order with one digital and one physical item
    When the user opens the order
    Then the digital item shows "อ่านเลย/เรียนเลย"
    And the physical item shows the tracking stepper

  Scenario: Profile check-in
    Given the user has not checked in today
    When the user taps check-in
    Then 10 points are added once
    And the streak calendar updates

  Scenario: Affiliate withdrawal
    Given an affiliate has withdrawable balance
    When they request a withdrawal
    Then the 3% withholding preview matches the server calculation
    And an unverified KYC user is blocked with guidance

  Scenario: Accessibility
    Given the main LIFF and Web pages
    When axe scans them
    Then there are no critical or serious violations
    And every interactive element is keyboard reachable on Web
```

---

## **2. UX/UI Design System**

### **2.1 Layout Matrix**

| Token | LINE LIFF / Mini App | Web App |
|---|---|---|
| Layout | single column fluid | 12-col enterprise grid, max 1440px |
| Nav | sticky bottom 5 tabs + LINE back | persistent sidebar 280px + mega menu |
| Header | LINE native + dynamic title | top bar + predictive search + user menu |
| Density | comfortable, touch ≥ 44px | compact, hover/focus |
| Motion | reduced | full (respect reduced-motion) |
| Table | list/card | virtualized data table |
| Print | ไม่มี | `@media print` |

### **2.2 Component State Matrix (5 Mandatory States)**

| State | Trigger | LIFF | Web |
|---|---|---|---|
| `LIFF_INIT` / `INIT` | boot | splash + `liff.init()` | shell skeleton + session check |
| `IDLE` | ready | หน้า mobile-first | workspace/page |
| `LOADING` | fetch | skeleton เบา | skeleton ตาราง/กราฟ |
| `SUCCESS` | 200 | render ประหยัด RAM | full render |
| `ERROR` | 4xx/5xx/network | retry + เปิดเว็บแทน | error boundary + retry + support |

### **2.3 Page Coverage Matrix (A1–A9)**

| Page | Route หลัก | LIFF | Web | Contract |
|---|---|---|---|---|
| A1 Home | `/storefront` | ✅ | ✅ | `storefront.schema.ts` |
| A2 Catalog | `/catalog` | ✅ | ✅ | `catalog.zod.ts` |
| A3 PDP | `/pdp/[slug]` | ✅ | ✅ | `catalog.zod.ts` |
| A4 Checkout | `/checkout`, `/(web)/checkout` | ✅ | ✅ | `cart`/`order`/`payment` |
| A5 Reader | `/reader/[productId]` | ✅ | ✅ | `reader.schema.ts` |
| A6 Player | `/player/[lessonId]` | ✅ | ✅ | `hls-stream-contract.ts` |
| A7 Orders | `/orders` | ✅ | ✅ | `order.schema.ts` |
| A8 Profile | `/profile` | ✅ | ✅ | `gamification-contract.ts` |
| A9 Affiliate | `/affiliate` | ✅ | ✅ | `affiliate-contract.ts` |

---

## **3. Single Source of Truth (Zod & GraphQL Intent Layer)**

### **3.1 Contracts ที่ใช้ต่อ**
* `frontend-platform.schema.ts` → capability flags, JS budgets
* `viewport-contract.ts` → runtime environment, breakpoint
* `storefront.schema.ts`, `catalog.zod.ts`, `cart.schema.ts`, `order.schema.ts`
* `reader.schema.ts`, `hls-stream-contract.ts`
* `gamification-contract.ts`, `affiliate-contract.ts`

### **3.2 ส่วนขยาย (Additive)**
`packages/shared/src/schemas/frontend-platform.schema.ts`:
```ts
export const BreakpointEnum = z.enum(['SM', 'MD', 'LG', 'XL', 'XXL']);
export const NavTabSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  href: z.string().startsWith('/'),
  icon: z.string().min(1),
  requiresAuth: z.boolean().default(false),
});
export const DesignTokenSetSchema = z.object({
  primary: z.string().min(4),
  secondary: z.string().min(4),
  accent: z.string().min(4),
  background: z.string().min(4),
  foreground: z.string().min(4),
  radius: z.string().min(1),
  fontTenant: z.string().min(1),
});
export type Breakpoint = z.infer<typeof BreakpointEnum>;
export type NavTab = z.infer<typeof NavTabSchema>;
export type DesignTokenSet = z.infer<typeof DesignTokenSetSchema>;
```

**กฎ SSOT:**
1. CSS variables ใน `styles/globals.css` เป็น SSOT ของค่าจริง; `DesignTokenSetSchema` ใช้ตรวจ parity ใน contract test
2. Bottom nav มาจาก `NavTabSchema` ที่เดียว (ไม่ประกาศซ้ำในแต่ละหน้า)
3. Breakpoint มาจาก `viewport-contract.ts` เท่านั้น
4. Component ห้ามอ่าน userAgent/window.liff เพื่อเปลี่ยนหน้าตา; ใช้ capability flags

---

## **4. Database & SDID Persistence Layer**

* ไม่มีการเปลี่ยน Schema หรือ migration
* Theme/tenant config ใช้ `TenantBrandingConfig`/`CompanyTheme` เดิม
* User preference (dark mode, font size) ใช้ `UserReadingPreference` เดิม
* ถ้าต้องการเก็บ analytics ของ UI ให้ใช้ตาราง telemetry เดิม + platform dimension

---

## **5. Backend DDD Microservices**

| Context | สถานะ | บทบาท |
|---|---|---|
| Storefront / Catalog | READ_ONLY | `storefront.schema.ts`, `catalog.zod.ts` |
| Cart / Order / Payment | READ_ONLY | flow เดิม (Phase 159) |
| Reader / Stream | READ_ONLY | flow เดิม (Phase 158) |
| Gamification / Affiliate | READ_ONLY | flow เดิม (Phase 160–161) |
| Tenant | READ_ONLY | theme/domain resolution |
| Health | IN_SCOPE (เล็ก) | readiness สำหรับ skeleton |

* ไม่สร้าง module ใหม่
* BFF ใน `apps/frontend/app/api/**` เป็น adapter ให้ UI

---

## **6. Frontend DDD Architecture (IN_SCOPE หลัก)**

### **6.1 Layers**

```
apps/frontend/
├── design.md                       # design SSOT
├── styles/
│   ├── globals.css                 # tokens (ต่อยอด)
│   └── safe-area.css               # inset utilities
├── platform/
│   ├── domain/                     # capabilities, shell-policy, session-view
│   └── presentation/               # platform-provider, liff-shell, web-shell
├── providers/                      # theme, tenant theme, safe area, network
├── components/
│   ├── storefront/                 # A1
│   ├── search/                     # A1/A2 predictive
│   ├── pdp/                        # A3
│   ├── cart/ checkout/ payment/    # A4
│   ├── reader/                     # A5
│   ├── player/                     # A6
│   ├── orders/                     # A7
│   ├── gamification/               # A8
│   ├── affiliate/                  # A9
│   └── navigation/ header/          # shells
└── app/
    ├── (liff)/                     # mobile shell
    └── (web)/                      # desktop shell
```

### **6.2 งานที่ต้องทำ**

| Path | สถานะ | งาน |
|---|---|---|
| `styles/globals.css` | มีแล้ว | เพิ่ม status/surface/typography/motion tokens ตาม design.md §3 |
| `styles/safe-area.css` | มีแล้ว | ตรวจ utility ครบกับ bottom nav |
| `components/navigation/*` | มีแล้ว | bottom nav 5 tabs จาก `NavTabSchema` |
| `components/header/DynamicHeaderIntegrator.tsx` | มีแล้ว | title ตามหน้า |
| `components/storefront/StorefrontHome.tsx` | มีแล้ว | hero + quick grid + skeleton |
| `components/search/predictive-search-bar.tsx` | มีแล้ว | debounce + thumbnail |
| `components/pdp/ProductDetailPage.tsx` | มีแล้ว | format tabs + sticky CTA |
| `components/checkout/*` | มีแล้ว | QR + slip 5 states |
| `components/reader/*` | มีแล้ว | toolbar + watermark + memory |
| `components/player/*` | มีแล้ว | controls + quiz + watermark |
| `components/orders/OrderList.tsx` | มีแล้ว | tabs + detail modal |
| `components/gamification/*` | มีแล้ว | streak + check-in |
| `components/affiliate/AffiliateDashboard.tsx` | มีแล้ว | commission + withdrawal |
| `platform/presentation/{liff,web}-shell.tsx` | มีแล้ว | adaptive composition |

### **6.3 Shell Composition**

* LIFF: `LiffShell` (Phase 157) + bottom nav
* Web: `WebShell` (Phase 156) + sidebar/mega menu
* Segment `(liff)` เลือก shell ตาม `resolveShell` (Phase 156/166)

---

## **7. Data Pipeline & Analytics**

| Event | Payload | ใช้ทำอะไร |
|---|---|---|
| `page_view` | `{ route, platform, shell }` | funnel ต่อ shell |
| `quick_action_click` | `{ action, route }` | A1 |
| `catalog_filter_applied` | `{ filters, resultCount }` | A2 |
| `pdp_format_tab` | `{ productId, tab }` | A3 |
| `checkout_payment_result` | `{ orderId, result, ms }` | A4 |
| `reader_setting_changed` | `{ key, value }` | A5 |
| `player_quality_changed` | `{ lessonId, quality }` | A6 |
| `order_detail_opened` | `{ orderId, tab }` | A7 |
| `daily_checkin` | `{ streak, points }` | A8 |
| `affiliate_link_copied` | `{ code }` | A9 |

**กฎ:** ไม่ส่ง PII, ชื่อ รูป, เลขบัญชี หรือเนื้อหาหนังสือ; platform dimension บังคับทุก event

---

## **8. Security, Privacy & Compliance**

* ไม่มี secret ใน `NEXT_PUBLIC_*`; เฉพาะ LIFF ID, API base, OA URL
* PII ถูก mask ใน UI ยกเว้นมีสิทธิ์ `MASK_REVEAL`
* Reader watermark ต้องเห็นได้และผูก user hash
* Slip image แสดงเฉพาะเจ้าของ/แอดมินที่มีสิทธิ์
* CSP แยก LIFF/Web ตาม middleware เดิม
* ไม่ log เนื้อหาหนังสือหรือ token
* รูปตัวอย่างสินค้าต้องผ่าน R2/CDN ไม่ inline base64 ขนาดใหญ่

---

## **9. Token Efficiency & Code Diff Policies**

* Reuse-first: ใช้ component เดิมใน `components/**` ก่อนสร้างใหม่
* Diff-only: แตะเฉพาะไฟล์ IN_SCOPE
* Contract-first: token/schema → visual test → UI
* Zero redundant: bottom nav, order status, price format ประกาศที่เดียว

---

## **10. Auto-QA & Self-Healing Loop**

### **10.1 Test Pyramid**

| Layer | เครื่องมือ | ขอบเขต |
|---|---|---|
| Unit | `tsx` + `node:assert` | breakpoint, nav tabs, price format |
| Contract | `scripts/test-phase166-contracts.ts` | token parity, no hardcoded brand color, no LIFF ใน web chunk |
| Integration | Next route handlers | storefront/PDP/checkout BFF |
| Visual | Playwright screenshot | A1–A9 × 3 viewports |
| Accessibility | axe | LIFF + Web หน้าหลัก |
| Performance | Lighthouse CI | LCP, JS budget |

### **10.2 Gate Conditions**
* `pnpm typecheck` ผ่าน
* `pnpm build` ผ่าน (ไม่รันพร้อม `next dev`; dev ใช้ `.next-dev`)
* `test-phase166-contracts.ts` ผ่าน
* axe critical/serious = 0
* visual diff ต้องรีวิวทุก change
* ไม่มี `@line/liff` ใน web initial chunks

### **10.3 Self-Healing Rules**
* Visual diff เกินเพดาน → block merge และแนบ diff image
* Contrast ต่ำ → ปรับ token หรือ tenant theme
* LIFF bundle เกิน 180KB → dynamic import component หนัก
* Reader RAM เกิน 30MB → revoke blob + clear canvas
* หน้าไม่มี state ใด → เพิ่ม state ก่อน merge

---

## **11. The 9 Enterprise Golden Gatekeepers**

* [ ] **Gate 1: SSOT Schema Sync** — token/nav/breakpoint contract เดียว
* [ ] **Gate 2: Zero Type Violations** — strict TS ผ่าน
* [ ] **Gate 3: UI/UX State Machine** — 5 states ครบทุกหน้า A1–A9
* [ ] **Gate 4: Security Audit** — ไม่มี secret/PII ใน UI, CSP ถูก
* [ ] **Gate 5: LIFF Memory Check** — reader ≤ 30MB
* [ ] **Gate 6: Zero-Egress Routing** — รูป/สื่อผ่าน R2/CDN
* [ ] **Gate 7: Route Ownership Guard** — ไม่มี URL ซ้ำ
* [ ] **Gate 8: Data Pipeline Verification** — analytics มี platform dimension
* [ ] **Gate 9: ADR & Documentation** — `ADR-166` + `design.md` + README

---

## **12. Atomic Task Execution Plan**

| # | Task | Deliverable | Definition of Done |
|---|---|---|---|
| 1 | Token extension | `styles/globals.css` | parity กับ `DesignTokenSetSchema` |
| 2 | Nav contract | `NavTabSchema` + bottom nav | 5 tabs จาก contract |
| 3 | Primitive components | Button/Input/Badge/Skeleton/Empty/Error | state + a11y ครบ |
| 4 | A1 Home | storefront/hero/quick grid | LIFF + Web |
| 5 | A2 Catalog | filter/grid/list/quick buy | responsive 2→6 cols |
| 6 | A3 PDP | format tabs + sticky CTA | preview gate |
| 7 | A4 Checkout | QR + slip 5 states | ไม่มี false success |
| 8 | A5 Reader skin | toolbar + watermark | RAM budget |
| 9 | A6 Player skin | controls + quiz | resume ±1s |
| 10 | A7 Orders | tabs + detail modal | digital quick access |
| 11 | A8 Profile | check-in + gamification | idempotent |
| 12 | A9 Affiliate | dashboard + withdrawal | WHT preview ตรง server |
| 13 | Accessibility pass | axe + manual keyboard | 0 critical/serious |
| 14 | Visual regression | `e2e/visual/**` | baseline 3 viewports |
| 15 | QA & docs | `test-phase166`, ADR-166 | gate ครบ |

---

## **13. Rollout, Rollback & Risk**

### **13.1 Rollout**
1. Merge หลัง flag `NEXT_PUBLIC_DESIGN_V2=false`
2. เปิดบน staging + LINE sandbox channel
3. Canary tenant `default`
4. เก็บ metric 7 วัน (LCP, RAM, error) แล้วเปิดทั้งหมด

### **13.2 Rollback**
* ปิด flag กลับเป็น `false`
* CSS token เดิมยังอยู่ใน `styles/globals.css` (ไม่ลบ) จนจบ monitoring window
* Visual baseline เก่ายังใช้ตรวจย้อนกลับได้

### **13.3 Risk Register**

| Risk | Impact | Mitigation |
|---|---|---|
| Token ใหม่ทับของ tenant | หน้ายี้เพี้ยน | namespace + contrast guard |
| Bottom nav ทับ content | ปุ่มกดไม่ได้ | safe-area + padding-bottom |
| Reader toolbar กินพื้นที่ | อ่านยาก | auto-hide + gesture |
| Checkout แสดง success ปลอม | เงิน/สิทธิ์ผิด | server-confirmed เท่านั้น |
| Visual diff noise | merge ช้า | baseline ต่อ viewport + threshold |
| Font ใหญ่ทำ layout พัง | a11y | responsive clamp + test 200% zoom |

---

## **14. Definition of Done**

* `design.md` ถูกใช้เป็น Design SSOT และทุกหน้า A1–A9 อ้างถึง
* Token ชุดเดียวทั้ง LIFF/Web และไม่มีสี hardcode
* Responsive 320–1440px ผ่านทุกหน้า
* 5 states ครบ และ visual regression มี baseline
* axe critical/serious = 0, keyboard ใช้ได้บน Web
* LIFF JS ≤ 180KB, Web ≤ 250KB, LCP ≤ 2.5s, reader RAM ≤ 30MB (ตาม environment ที่ทดสอบได้)
* `test-phase166-contracts.ts` ผ่าน, typecheck/build ผ่าน
* ADR-166 + README อัปเดต
* ไม่มี secret/PII ถูก commit

---

## **Appendix A: System Blueprint Contract (สำหรับ AI Code Generator)**

```json
{
  "framework": "Next.js 15 (App Router) + React 19 + NestJS Fastify Backend",
  "styling": "Tailwind CSS v4 + Dynamic Theme CSS Variables Injection (--primary-color, --accent-color)",
  "state_management": "Zustand (Client State) + TanStack Query v5 (Data Fetching)",
  "database": "PostgreSQL 16 + Prisma ORM + Redis 7.2 Cluster",
  "media_infrastructure": "Cloudflare R2 Storage (Zero-Egress Cost) + HLS Streaming (.m3u8)",
  "liff_canvas_reader_rule": "Strict Sliding Window Caching (N-1, N, N+1). Maximum RAM < 30MB using active Garbage Collection and canvasCtx.clearRect()",
  "payment_verification_rule": "Dynamic PromptPay QR + Slip Verifier Webhook inside an Atomic DB Transaction (< 1s)",
  "design_ssot": "design.md",
  "shell_policy": "apps/frontend/platform/domain/shell-policy.ts",
  "capability_contract": "packages/shared/src/schemas/frontend-platform.schema.ts"
}
```

## **💎 บทสรุปการรับรองคุณภาพ**

Phase 166 รวมงานออกแบบทั้งหมดเป็นระบบเดียว: token ชุดเดียว component ชุดเดียว และ layout สองโหมดตาม shell โดยหน้า A1–A9 ถูกนิยามครบทั้ง LIFF และ Web พร้อม state, a11y และ performance budget ที่ตรวจสอบได้จริงก่อนขึ้น production
