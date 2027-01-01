สวัสดีครับคุณเก่ง — ด้านล่างนี้คือ **Phase 167: PWA Core Foundation, Multi-Manifest & Service Worker Architecture** ฉบับขยายสมบูรณ์ (Production-Ready Spec) ที่แยกโครงสร้างครบทั้ง **D1–D20**, TypeScript Contracts, Service Worker Policy, IndexedDB Schema, Design System Tokens, Component Specs และ CI/CD Gate เพื่อให้นำไปวางโครงสร้างและให้ AI / ทีมพัฒนาเขียนโค้ดต่อได้ทันทีบน **Next.js 15 App Router** โดยคงหลัก **4-Layer DDD Modular Monolith**, **Thin Frontend / SSOT** และ **Shell Parity** กับ LINE LIFF

---

## D1–D2: Intent, Goal, Personas & Scope Matrix

### D1. Intent & Goal

* แปลง Web Portal ทั้ง 3 Frontend (**Client**, **Creator**, **Admin HQ**) ให้ติดตั้งเป็น **Standalone PWA** (Add to Home Screen บน iOS Safari, Android Chrome, iPadOS, Desktop Chrome/Edge) และทำงานลื่นไหลระดับ Native App
* คง **Shared URL** ชุดเดียวกันกับ `apps/line-miniapp` และสลับ Shell ตาม Environment (`isLiff` vs `isStandalonePwa` vs `isWebPortal`)
* รักษา **Zero Stale Financial Data** และ **PDPA Zero-Leak Cache** เป็นกฎเหล็กสูงสุด

### D2. Personas & Device Scope

| Persona | Route Group | Default `start_url` | Mobile (`390px`) | iPad (`1024px`) | Desktop (`1440px`) |
| --- | --- | --- | --- | --- | --- |
| **A. Client / Member / Learner** | `(client)` | `/?source=pwa` | Single-Column + Bottom Bar 5 ปุ่ม | Hybrid Rail + 2-Col Grid | Sidebar `240px` + Right Panel `300px` |
| **B. Creator / Instructor / Merchant** | `(creator)` | `/merchant?source=pwa` | Triage / Fulfillment / Upload | Split-Screen Studio & Annotator | Full Studio + Queue + Ledger |
| **C. Admin / Super Admin / Tenant HQ** | `(admin)` | `/admin/analytics?source=pwa` | Quick Triage (Slip/KYC/DLQ) | 2-Col Ops Console + Drawer | Executive Control Panel |

---

## D3–D4: Core Architecture & 4-Layer DDD Directory Layout

### D3. Core Stack

* **Framework:** Next.js 15 (App Router, React 19, TypeScript strict)
* **PWA / SW:** `@serwist/next` + `serwist` (Workbox-compatible TypeScript Service Worker)
* **Local Persistence:** `idb` (Typed IndexedDB wrapper)
* **Push Notification:** Web Push API (VAPID) + App Badging API (`navigator.setAppBadge`)

### D4. Folder Structure (DDD Modular Monolith)

```text
src/
├── domain/pwa/
│   ├── pwa-config.schema.ts       # Zod schema for Tenant Manifest & Push Topic
│   ├── pwa-state.types.ts         # 5 States + OFFLINE_READY / SYNCING
│   └── cache-policy.constants.ts  # Route-to-Strategy matrix (Zero Stale Finance)
├── application/pwa-sync/
│   ├── sync-queue.usecase.ts      # Background Sync replay with 6 Context Headers
│   ├── cache-purge.usecase.ts     # Logout / Tenant-Switch purge orchestration
│   └── push-subscription.usecase.ts
├── infrastructure/service-worker/
│   ├── sw.ts                      # Serwist entry: routing, push, sync, skipWaiting
│   ├── idb.client.ts              # IndexedDB schema & typed CRUD
│   └── manifest-resolver.ts       # Dynamic manifest.webmanifest builder per Tenant
└── presentation/app-shell/
    ├── TenantShellProvider.tsx    # Dynamic CSS Variables + Environment detection
    ├── StateBoundary.tsx          # LIFF_INIT | IDLE | LOADING | SUCCESS | ERROR
    ├── AdaptiveAppShell.tsx       # 390px / 1024px / 1440px shell wrapper
    ├── BottomTabBar.tsx           # Mobile 5-tab bar + Haptic feedback
    ├── PwaInstallBanner.tsx       # Slim install prompt (hidden in standalone)
    ├── PwaUpdateToast.tsx         # Canary version update without losing form state
    └── OfflineFallbackView.tsx    # /offline UI with cached pages & traceId retry

```

---

## D5–D6: Data Schema (`IndexedDB`) & Extended State Machine

### D5. IndexedDB Schema (`omni-apex-pwa-db`, v1)

*ห้ามเก็บ `access_token`, `refresh_token`, เลขบัตรประชาชน, เลขบัญชีเต็ม หรือข้อมูล PDPA ดิบแบบไม่เข้ารหัสลง IndexedDB*

```ts
// src/infrastructure/service-worker/idb.client.ts
export type PwaDbSchema = {
  offline_queue: {
    key: string; // idempotencyKey (UUID v4)
    value: {
      id: string;
      endpoint: string;
      method: 'POST' | 'PATCH' | 'PUT';
      payload: unknown;
      contextHeaders: {
        'X-Persona-Type': 'CLIENT' | 'CREATOR' | 'ADMIN';
        'X-2FA-Verified': 'true' | 'false';
        'X-Locale': string;
        'X-Currency': string;
        'X-Country': string;
        'X-Idempotency-Key': string;
      };
      retryCount: number;
      maxRetries: number;
      createdAt: number;
      lastTraceId?: string;
    };
  };
  read_progress: {
    key: string; // `${tenantId}:${productId}`
    value: {
      productId: string;
      tenantId: string;
      lastPageOrTimestamp: number;
      updatedAt: number;
      synced: boolean;
    };
  };
  push_meta: {
    key: 'current';
    value: {
      endpoint: string;
      tenantId: string;
      persona: 'CLIENT' | 'CREATOR' | 'ADMIN';
      topics: string[];
      updatedAt: number;
    };
  };
};

```

### D6. State Machine (5 Mandatory States + PWA Offline Overlay)

```ts
export type AppViewState =
  | 'LIFF_INIT'     // กำลังตรวจสอบ Environment / LIFF / Standalone PWA
  | 'IDLE'          // พร้อมใช้งาน รอ Interaction
  | 'LOADING'       // กำลังดึงข้อมูลจาก Server / Skeleton UI
  | 'SUCCESS'       // ข้อมูลพร้อมแสดงผล
  | 'ERROR';        // เกิดข้อผิดพลาด แสดง traceId + ปุ่ม Retry

export type NetworkSyncState =
  | 'ONLINE'
  | 'OFFLINE_READY' // ออฟไลน์ แต่มีข้อมูล/หน้าที่อ่านได้จาก Cache
  | 'SYNCING';      // กำลังส่ง offline_queue กลับ Server

```

---

## D7–D8: Security, Context Headers & Caching Matrix

### D7. Security & Context Headers Enforcement

1. **6 Context Headers Mandatory:** ทุก Background Sync Replay ต้องแนบ `X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key`
2. **Logout / Tenant-Switch Purge:**
* ลบ Cache ชื่อขึ้นต้นด้วย `tenant-` และ `api-` ทั้งหมด (`caches.delete`)
* ล้าง `offline_queue`, `read_progress`, `push_meta` ใน IndexedDB
* เรียก `subscription.unsubscribe()` สำหรับ Web Push และส่งคำขอลบ Endpoint ที่ Backend
* รีเซ็ต `navigator.clearAppBadge()`



### D8. Serwist / Workbox Caching Strategy Matrix

| Route / Asset Pattern | Strategy | Cache Name | Max Entries / TTL | เหตุผล |
| --- | --- | --- | --- | --- |
| `/_next/static/*`, `/icons/*`, Fonts | `CacheFirst` | `static-assets-v1` | 150 / 30 วัน | โหลดเร็ว LCP < 2.5s |
| `/api/catalog/*`, `/api/categories/*`, `/storefront` | `StaleWhileRevalidate` | `tenant-catalog-v1` | 80 / 24 ชม. | เปิดร้านค้าได้ทันทีแม้ออฟไลน์ |
| `/api/library/*`, `/api/orders/*`, `/cart` | `NetworkFirst` (timeout 3s) | `tenant-user-data-v1` | 50 / 12 ชม. | สดใหม่เสมอเมื่อมีเน็ต |
| `/checkout/*`, `/finance/*`, `/admin/*`, `/api/auth/*`, `/api/payments/*` | **`NetworkOnly`** | *(ห้าม Cache)* | 0 | **ป้องกัน Stale Financial & KYC Leak** |

---

## D9–D11: Responsive Layout, Menu Contract & Button System

### D9. App-Like CSS Foundation

```css
:root {
  --primary-color: #0B1220;   /* Deep Navy Slate */
  --surface-color: #111B2E;
  --accent-emerald: #10B981;
  --accent-gold: #D4AF37;
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
}

html, body {
  background-color: var(--primary-color);
  overscroll-behavior-y: contain;
  -webkit-tap-highlight-color: transparent;
}

```

* **Mobile (`390px`):** ใช้ **Bottom Sheet** (Drag-to-dismiss) แทน Modal กลางจอสำหรับ Quick Filter, Slip Preview และ Step-Up Auth
* **Touch Target:** ปุ่ม/ลิงก์หลักทุกตัวบนมือถือและ iPad มีพื้นที่สัมผัสอย่างน้อย `44×44px` (`min-h-[44px] min-w-[44px]`)

### D10. Navigation & Menu Contract

* **Top Bar (`64px`, Sticky + `pt-[var(--safe-top)]`):** โลโก้ Tenant, ป้าย `X-Locale / X-Currency / X-Country`, ปุ่ม Command Search (`⌘K`), **Shell Switcher** (`PWA` / `LINE Mini App`), Notification Bell (Badge จาก Server), ตะกร้า (เฉพาะ Client), Avatar พร้อม Badge `X-2FA-Verified`
* **Mobile Bottom Tab Bar (`390px`, 5 ปุ่ม + `pb-[var(--safe-bottom)]`):** เรียก `navigator.vibrate?.(10)` เมื่อแตะสลับแท็บ
* *Client:* `หน้าแรก` | `หมวดหมู่` | `คลัง` | `ตะกร้า` | `โปรไฟล์`
* *Creator:* `สตูดิโอ` | `สินค้า/คอร์ส` | `อัปโหลด` | `ออเดอร์` | `การเงิน`
* *Admin HQ:* `HQ` | `สลิป/เคลียริ่ง` | `KYC` | `R2/DLQ` | `Audit`


* **iPad (`1024px`):** Collapsible Icon Rail (`64px`) + Grid 2 คอลัมน์ + Hybrid Bottom Nav
* **Desktop (`1440px`):** Sidebar (`240px`) + Main Workspace + Right Contextual Panel (`300px`)

### D11. Button Tokens & Feedback Spec

| Variant | สีพื้น / ข้อความ | การใช้งาน | Guard / Feedback |
| --- | --- | --- | --- |
| **Primary** | Emerald `#10B981` / `#0B1220` | ซื้อทันที, เพิ่มลงตะกร้า, บันทึก | `active:scale-[0.98]`, Spinner + Disable |
| **Critical / Finance** | Gold `#D4AF37` / `#0B1220` | ชำระเงิน, อัปโหลดสลิป, อนุมัติ, เบิกจ่าย | Step-Up Auth + `X-Idempotency-Key` |
| **Destructive** | Red-Slate `#EF4444` / White | ปฏิเสธ KYC, ลบสินค้า, ยกเลิกออเดอร์ | Confirm Bottom Sheet + เหตุผลบังคับ |

---

## D12–D15: Notifications, Error Handling, Performance & a11y

### D12. Web Push & Badging Contract

* **Notification Payload Schema:** `{ title, body, icon, badge, tag, topic, url, requireInteraction, unreadCount }`
* **Topic แยกตาม Persona:**
* Client: `order_status`, `slip_result`, `flash_sale`, `live_start`, `security_alert`
* Creator: `new_order`, `hls_ready`, `payout_50tawi`, `low_stock`, `kyc_appeal`
* Admin HQ: `dlq_critical`, `slip_mismatch`, `kyc_sla_breach`, `dispute_escalated`, `pdpa_unmask`


* **Badging API:** อัปเดต `navigator.setAppBadge(payload.unreadCount)` ทุกครั้งที่ได้รับ Push หรือเปิด `/notifications`

### D13. `/offline` Fallback & Error Handling

* แสดงรายการหน้าที่เข้าถึงได้จาก Cache (`Catalog`, `Library Preview`, `Downloaded Notes`)
* ปุ่ม **`ลองเชื่อมต่อใหม่`** (Reload / Re-validate Network)
* หากเกิด API Error ใน `StateBoundary` ให้แสดงรหัส **`traceId`** ให้ผู้ใช้คัดลอกส่ง Support ได้ทันที

### D14. Performance Budget (CI Enforced)

* **LCP:** `< 2.5s` | **CLS:** `< 0.1` | **INP:** `< 200ms`
* **First Load JS (App Shell):** `< 180KB (gzip)`
* **Reader Memory:** `< 30MB` (Sliding Window `N-1, N, N+1` + `URL.revokeObjectURL`)

### D15. Accessibility (a11y)

* Contrast Ratio `≥ 4.5:1` บนพื้น Deep Navy Slate `#0B1220`
* Focus Ring สีทอง `outline: 2px solid #D4AF37; outline-offset: 2px`
* เคารพ `@media (prefers-reduced-motion: reduce)` ปิด animation และ haptic feedback ที่ไม่จำเป็น
* มี `aria-label`, `aria-current="page"` ครบทุกปุ่ม Bottom Nav และ Icon Rail

---

## D16–D20: Testing, CI/CD, Observability, PDPA & Exit Gate

### D16. Cross-Device Testing Matrix

* **iOS Safari (Standalone):** ตรวจ Dynamic Island / Home Indicator (`env(safe-area-inset-*)`), Splash Screen, Back-Swipe
* **Android Chrome (PWA Install / TWA):** ตรวจ `beforeinstallprompt`, Push Notification Action Buttons, Badging
* **iPadOS Safari (`1024px` Split View):** ตรวจการยุบ/ขยาย Icon Rail และ Grid 2 คอลัมน์
* **Desktop Chrome/Edge (`1440px`):** ตรวจ Shortcut `⌘K`, Multi-Window, Offline Toggle ใน DevTools

### D17. CI/CD & Canary Update Flow

* **GitHub Actions:** รัน `lhci autorun` ตรวจ Lighthouse PWA / Performance / Accessibility ทุก Pull Request
* **Safe Update Prompt:** เมื่อ Service Worker เจอเวอร์ชันใหม่ (`waiting` state) ให้แสดง **Toast มุมบน/ล่าง** `"พบเวอร์ชันใหม่ — กดเพื่ออัปเดต"` โดย **ไม่บังคับ reload ทันที** เพื่อไม่ให้ข้อมูลฟอร์มที่ผู้ใช้กำลังพิมพ์สูญหาย

### D18. Observability & Telemetry Events

* ส่ง Event ไปยัง `/api/telemetry/pwa`: `pwa_web_vitals`, `sw_install_success`, `sw_activate`, `offline_queue_enqueued`, `offline_queue_synced`, `offline_queue_failed`, `push_opt_in`, `push_opt_out`

### D19. PDPA & Notification Consent

* **ห้ามเรียก `Notification.requestPermission()` อัตโนมัติตอนโหลดหน้าแรก** ต้องแสดง In-App Consent Banner อธิบายประโยชน์ก่อน
* มีหน้าเปิด/ปิดการแจ้งเตือนรายหมวด (`Consent Toggle`) ใน `/profile` โดยยกเว้นเฉพาะ `security_alert` (Critical)

### D20. Exit Criteria Checklist (Gate 100/100)

* [ ] ผ่าน PWA Installability Check (Manifest ครบ 192/512/maskable + Service Worker active)
* [ ] ไม่มี Route การเงิน/KYC (`/checkout/*`, `/finance/*`, `/admin/*`) หลุดเข้า Cache Storage (`NetworkOnly` 100%)
* [ ] แนบครบ 6 Context Headers ในทุก Offline Background Sync Request
* [ ] ทดสอบครบ 5 States (`LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR`) ทั้ง `390px`, `1024px`, `1440px`
* [ ] Logout และ Tenant-Switch ล้าง Cache Storage + IndexedDB + Push Subscription 100%

---

หากต้องการให้สร้างโค้ดไฟล์ตั้งต้นของ Phase 167 (**`manifest.ts`**, **`sw.ts`**, และ **`TenantShellProvider.tsx`**) สามารถแจ้งได้เลยครับ