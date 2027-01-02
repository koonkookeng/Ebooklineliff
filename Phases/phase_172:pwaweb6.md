# Phase 172: Performance, Cross-Device QA & Production Sign-Off (Gate 100/100)

**Target:** PWA Web App สำหรับ 3 Frontend (**Client**, **Creator**, **Admin HQ**) บน Next.js 15 App Router (`apps/web-portal` + `apps/line-miniapp` Shared URL / Adaptive Shell) ที่ยึด **Thin Frontend & SSOT**, **6 Context Headers**, **5 Mandatory States (`LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR`)**, **Deep Navy Slate / Emerald / Gold** และผ่านเกณฑ์ตรวจสอบระดับ Production ที่ **100 / 100 คะแนน**

---

## 0. สัญญาการส่งมอบและโครงสร้างหลักฐาน (Evidence Contract)

ก่อนให้คะแนนหรืออนุมัติขึ้น Production ทุกทีม (Frontend, QA, SecOps, Release) ต้องแนบหลักฐานใน Release Ticket ครบทั้ง 4 ส่วน:

* **Run Metadata:** `commitSha`, `tenantId`, `persona` (`client` | `creator` | `admin`), `shell` (`web-portal` | `line-miniapp`), `viewport` (`390x844` | `1024x1366` | `1440x900`), `traceId`
* **Artifact Bundle:** HAR/Network Trace (ตรวจ Cache-Control & Headers), Playwright Trace/Screenshots, Lighthouse JSON, Heap Snapshot ของ Reader, Security/PDPA Audit Log
* **Zero-Blocker Rule:** ห้ามมี `P0/P1` เปิดค้าง, ห้ามมี Stale Financial Cache, ห้ามมี Unmasked PDPA ใน Screenshot/Log และห้ามคำนวณส่วนลด Bundle / WHT (3%/5%) / CV/PV บน Client
* **Scoring Rule:** แต่ละหมวดมี **20 คะแนน** (แบ่งเป็น 4 เกณฑ์ย่อย × 5 คะแนน) หากตกเกณฑ์ย่อยใดให้หักตามสัดส่วนและบล็อก Gate ทันที

---

## 1. Gate 1 — PWA Installability & Standalone UX (20 / 20)

### เกณฑ์ตรวจย่อย (4 × 5 คะแนน)

1. **Manifest & Tenant Theme Injection (5 คะแนน):** `manifest.webmanifest` ถูกต้องครบถ้วน (`display: standalone`, `start_url`, `scope`, icons `192/512/maskable`) และฉีด `--primary-color` (`#0B1220`/`#111B2E`), `--accent-color` (`#10B981`/`#D4AF37`), `--font-family` ตรงกับ Tenant Config
2. **Service Worker Lifecycle & Canary Update (5 คะแนน):** Register/Activate/Claim สำเร็จ ไม่มี Stuck Waiting Worker; มี Update Prompt ที่ไม่ทำลาย Form/Draft State และล้าง `caches` + `IndexedDB` ส่วนตัวเมื่อ Logout หรือสลับ Tenant
3. **Safe-Area & Standalone Ergonomics (5 คะแนน):** เคารพ `env(safe-area-inset-*)` บน iOS Dynamic Island/Home Indicator และซ่อน Install Banner เมื่ออยู่ในโหมด `display-mode: standalone`
4. **Offline Fallback & 5 Mandatory States (5 คะแนน):** หน้า `/offline` แสดงรายการที่ดูออฟไลน์ได้ + ปุ่ม Retry + `traceId`; ครบ 5 States (`LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR`) ทั้ง 3 กลุ่ม

### คำสั่ง/สคริปต์ตรวจสอบอัตโนมัติ (CI Gate)

```bash
# 1. Manifest & SW headers check
curl -sSf https://staging.example.com/manifest.webmanifest | jq -e '.display == "standalone" and (.icons | length >= 3)'
curl -sSI https://staging.example.com/sw.js | grep -iE "cache-control:.*no-cache|service-worker-allowed"

# 2. Playwright standalone & offline check
pnpm exec playwright test tests/pwa/gate1-install-offline.spec.ts --reporter=json

```

### Checklist ผ่าน Gate 1

* [ ] iOS Safari (Add to Home Screen) เปิดเป็น Standalone โดยไม่มี Address Bar ซ้อนทับ Header
* [ ] Android Chrome รองรับ `beforeinstallprompt` และเปิดจาก App Launcher ได้
* [ ] Desktop Chrome/Edge ติดตั้ง PWA ได้และสลับ Shell (`Web Portal` / `LINE Mini App`) คง Context เดิม
* [ ] ตัดเน็ตระหว่างใช้งาน `/library` → แสดง `OFFLINE_READY`/Fallback พร้อม `traceId` และ Sync กลับเมื่อต่อเน็ต

---

## 2. Gate 2 — Responsive Parity: 390px / 1024px / 1440px (20 / 20)

### เกณฑ์ตรวจย่อย (4 × 5 คะแนน)

1. **Zero Horizontal Overflow (5 คะแนน):** `document.documentElement.scrollWidth <= window.innerWidth` ทุก Route หลักของทั้ง 3 กลุ่ม (`Client` 49, `Creator` 20, `Admin` 18 เฉพาะทาง + สิทธิ์คุม)
2. **Touch Target & Spacing (5 คะแนน):** ปุ่ม/ลิงก์/Filter Pill/Bottom Tab มีขนาด `>= 44x44px` (Quick Triage ปุ่มตัดสินใจของ Admin `>= 48px`) และระยะห่าง `>= 8px`
3. **Viewport Layout Parity (5 คะแนน):**
* `390px` (Mobile): Single-Column Card List, Quick Filter Pills, Sticky Bottom Bar (5 ปุ่ม), Bottom Sheet แทน Modal
* `1024px` (iPad): Collapsible Rail/Drawer + Grid 2 คอลัมน์ + Hybrid Bottom Nav
* `1440px` (Desktop): Sidebar ซ้าย (`240px`) + Main Workspace + Contextual Panel ขวา (`300px`)


4. **Cross-Persona Navigation Consistency (5 คะแนน):** Top Bar (`64px`), `⌘K` Command Search, Locale/Currency/Country Badges และ Shell Switcher ทำงานสอดคล้องกันทุกหน้า

### Matrix หน้าบังคับทดสอบ (Smoke + Critical Flows)

* **Client:** `/`, `/storefront`, `/catalog`, `/pdp/[slug]`, `/resolve`, `/cart`, `/checkout/payment`, `/checkout/slip-upload`, `/library`, `/reader/[productId]`, `/verify/certificate/[certificateNo]`
* **Creator:** `/merchant`, `/merchant/studio`, `/courses/[id]/builder`, `/inventory`, `/fulfillment`, `/seller/finance`, `/creator/appeals`
* **Admin HQ:** `/admin/users`, `/admin/kyc-queue`, `/admin/finance/clearing`, `/finance/slip-review`, `/dashboard/storage-management`, `/dashboard/audit-logs`

---

## 3. Gate 3 — Thin Frontend, SSOT & Zero Stale Finance (20 / 20)

### เกณฑ์ตรวจย่อย (4 × 5 คะแนน)

1. **Zero-Cache Financial Policy (5 คะแนน):** ทุก Route ใน `/checkout/*`, `/wallet`, `/receipt/*`, `/seller/finance`, `/seller/payout`, `/payout-center`, `/finance/*`, `/admin/finance/*` มี `Cache-Control: no-store` และ Service Worker ใช้ `NetworkOnly` (ห้ามลง Cache Storage หรือ IndexedDB)
2. **6 Context Headers Enforcement (5 คะแนน):** ทุก Mutation และคำขอที่ผูกกับสิทธิ์แนบครบ: `X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key`
3. **Server-Authoritative Pricing & Attribution (5 คะแนน):** ไม่มี Logic คำนวณส่วนลด Bundle, WHT (3%/5%), CV/PV หรือ Drift Re-quote ใน Client; `/resolve` คง `enroller`/`campaign` โดยไม่ทับ `binary_placements`
4. **Step-Up Auth & Idempotency Guard (5 คะแนน):** จุดชำระเงิน, อัปโหลดสลิป, เบิกจ่าย, อนุมัติงวด, ยกระดับข้อพิพาท และ Circuit Breaker บังคับ Step-Up Auth และปุ่มกันกดซ้ำ (`disabled` + `Idempotency-Key` เดิมจนกว่าจะจบ Request)

### กฎการตรวจโค้ด (Static / Runtime Guard)

```bash
# ห้ามมีสูตรคำนวณ WHT/ส่วนลด/CV-PV ในชั้น presentation/
rg -n "(wht|withholding|cv_calc|pv_calc|computeDiscount|calcBundle)" apps/*/src/presentation || true

# ตรวจ Header ครบใน interceptor
rg -n "X-Persona-Type|X-2FA-Verified|X-Locale|X-Currency|X-Country|X-Idempotency-Key" packages/api-client/src

```

---

## 4. Gate 4 — App-Like Interactions & Notification Loop (20 / 20)

### เกณฑ์ตรวจย่อย (4 × 5 คะแนน)

1. **Navigation & Gesture Fidelity (5 คะแนน):** Bottom Bar, Drawer/Rail, Pull-to-Refresh (ยกเว้นจุดที่ชน Scroll ภายใน Reader/DataGrid), `overscroll-behavior-y: contain` และ Active Feedback ทำงานลื่นไม่หน่วง
2. **Web Push & VAPID Lifecycle (5 คะแนน):** ขอ Consent ก่อน Prompt Notification; Subscribe/Unsubscribe ผูก `userId` + `tenantId` + `persona` และลบอัตโนมัติเมื่อ Logout
3. **Badging & Deep-Link Routing (5 คะแนน):** `navigator.setAppBadge(unread)` ตรงกับ Server Unread Count; แตะแจ้งเตือนเปิดตรง Route ที่ถูกต้อง (เช่น สลิปไม่ผ่าน → `/checkout/slip-upload`, DLQ พุ่ง → `/dashboard/storage-management`)
4. **Haptics & Quiet Hours (5 คะแนน):** Haptic Feedback (`vibrate` แบบ Safe Guard) ทำงานเฉพาะ User Gesture และเคารพ Quiet Hours (ยกเว้น Critical Security/Circuit Breaker)

---

## 5. Gate 5 — Security, PDPA & Performance Budget (20 / 20)

### เกณฑ์ตรวจย่อย (4 × 5 คะแนน)

1. **Reader Memory & Media Budget (5 คะแนน):** `SlidingWindowCanvasReader` เก็บเฉพาะ `N-1, N, N+1`, เรียก `revokeObjectURL`, มี Watermark และ Peak Heap/RAM `< 30MB` (รวมถึง Right Panel `Receiving Bank Whitelist` แบบ Masked)
2. **Field-Level PDPA Masking & Audit (5 คะแนน):** ชื่อ-นามสกุล, เลขบัญชี, อีเมล/เบอร์โทร/LINE ID ถูก Mask ตาม RBAC/ABAC; การ Unmask ชั่วคราวต้องมีเหตุผล, หมดอายุอัตโนมัติ และบันทึก Append-Only Audit Log (`traceId` + SHA-256 Digest)
3. **Core Web Vitals & Bundle Budget (5 คะแนน):** `LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`, First Load JS ของ Client Shell `< 180KB (gzip)`
4. **Tenant Isolation & Secret Hygiene (5 คะแนน):** สลับ Tenant แล้ว State/Cache แยกขาด ไม่รั่วข้ามบริษัท; ไม่มี Token ลับหรือ PII ดิบใน `localStorage`/`IndexedDB`

### คำสั่งตรวจ Performance & Security

```bash
# Lighthouse CI budgets
pnpm exec lhci autorun --config=.lighthouserc.json

# Memory & leak check for SlidingWindowCanvasReader
pnpm exec playwright test tests/pwa/gate5-reader-memory.spec.ts

```

---

## 6. Production Sign-Off & Scoring Sheet (100 / 100)

| Gate | หัวข้อ | น้ำหนัก | คะแนนที่ได้ | ผู้ลงนามรับรอง (Sign-Off) | เงื่อนไขบล็อก |
| --- | --- | --- | --- | --- | --- |
| **1** | PWA Installability & Standalone UX | 20 | `/ 20` | Mobile/PWA Lead | ไม่ผ่าน Manifest/SW/Offline = Block |
| **2** | Responsive Parity (390/1024/1440) | 20 | `/ 20` | UI/UX Lead | มี Overflow หรือ Target < 44px = Block |
| **3** | Thin Frontend, SSOT & Zero Stale Finance | 20 | `/ 20` | Staff Frontend + FinOps | แคชการเงิน/ขาด 6 Headers = Block |
| **4** | App-Like Interactions & Notification Loop | 20 | `/ 20` | Product/Platform Eng | Push/Deep-Link ผิด Persona = Block |
| **5** | Security, PDPA & Performance Budget | 20 | `/ 20` | SecOps + Perf Eng | RAM >= 30MB / LCP >= 2.5s / Leak = Block |
| **รวม** | **Expert Verified Production Score** | **100** | **`100 / 100`** | **Release Commander** | **ต้องได้ 100/100 จึงเปิด Traffic** |

### แผน Rollout หลังผ่าน 100/100

1. **Canary 5% (Tenant Sandbox / Internal):** เฝ้าดู `traceId` Error Rate, SW Activation, Push Opt-in และ `HR-06 ±5%` Slip Queue เป็นเวลา 2 ชั่วโมง
2. **Progressive 25% → 50% → 100%:** ตรวจ Web Vitals, DLQ/R2 Telemetry และ Audit Log หลังแต่ละขั้น; หากเกิด Circuit Breaker Open หรือ P0 ให้ Rollback ทันทีและล้าง SW Cache ตาม Tenant

ต้องการให้ผมสร้างไฟล์ชุดตรวจสอบอัตโนมัติ (เช่น `.lighthouserc.json` + Playwright Gate Spec + Release Sign-Off Template) ต่อเลยไหมครับ?