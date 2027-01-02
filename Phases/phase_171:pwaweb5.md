## Phase 171: Unified Web Push, Badging & Notification Center Orchestration (ฉบับสมบูรณ์สำหรับทีมพัฒนาและ AI)

เฟสที่ 171 ขยายระบบการแจ้งเตือนแบบรวมศูนย์สำหรับ **Client (`(client)`)**, **Creator (`(creator)`)** และ **Admin HQ (`(admin)`)** บน **Next.js 15 App Router** โดยยึดหลัก **Thin Frontend & SSOT**, **6 Context Headers**, **5 Mandatory States (`StateBoundary`)**, **Tenant Theme Injection (`--primary-color`, `--accent-color`, `--font-family`)** และ **Responsive Parity (`390px` / `1024px` / `1440px`)**

---

### 1. สถาปัตยกรรม 4-Layer DDD & โครงสร้างไฟล์

```text
packages/notifications/
├── domain/
│   ├── notification.types.ts        # Event taxonomy, severity, persona tabs, deep-link contract
│   ├── quiet-hours.policy.ts        # Type guards & timezone normalization helpers (no business math)
│   └── push-subscription.schema.ts  # Zod schemas for VAPID subscription & preference payload
├── application/
│   ├── notification-center.service.ts # Cursor pagination, mark-read, badge sync orchestration
│   ├── push-lifecycle.service.ts    # Subscribe, rotate, revoke, logout cleanup
│   └── consent-quiet-hours.service.ts # Server-authoritative preference & quiet-hours mutations
├── infrastructure/
│   ├── notification.api.ts          # REST/SSE client + 6 Context Headers + X-Idempotency-Key
│   ├── push-permission.adapter.ts   # Notification.requestPermission + VAPID applicationServerKey
│   ├── badge.adapter.ts             # navigator.setAppBadge / clearAppBadge safe wrapper
│   └── broadcast-channel.adapter.ts # Cross-tab & SW -> UI state sync
└── presentation/
    ├── NotificationCenterView.tsx   # Shared /notifications page (Desktop/Tablet/Mobile)
    ├── NotificationTabs.tsx         # Persona-aware filter tabs + server unread counters
    ├── NotificationItemCard.tsx     # Masked payload card, SLA/traceId badge, deep-link action
    ├── PushConsentSheet.tsx         # PDPA consent & Quiet Hours editor (Step-Up where needed)
    └── NotificationBellPopover.tsx  # Top Bar 64px popover + unread badge

```

---

### 2. สัญญาข้อมูล (Contracts) & Context Headers

ทุกคำขอที่เกี่ยวข้องกับ Subscription, Preferences, Mark Read และ Badge Sync ต้องแนบ **6 Context Headers**:

* `X-Persona-Type`: `CLIENT` | `CREATOR` | `ADMIN`
* `X-2FA-Verified`: `true` | `false` (บังคับเฉพาะการเปลี่ยน Security Alert Override หรือการปลดล็อก Sensitive Preview)
* `X-Locale`: เช่น `th-TH`
* `X-Currency`: เช่น `THB`
* `X-Country`: เช่น `TH`
* `X-Idempotency-Key`: UUID v4 ต่อ 1 Mutation (เช่น Subscribe, Revoke, Update Quiet Hours, Mark All Read)

#### Event & Preference Payload (SSOT จาก Backend)

```ts
export type NotificationCategory =
  | "ALL"
  | "ORDERS_LEARNING"
  | "FINANCE_SLIP"
  | "SYSTEM_SECURITY";

export type NotificationSeverity = "INFO" | "WARNING" | "HIGH" | "CRITICAL_SECURITY";

export interface NotificationFeedItem {
  id: string;
  tenantId: string;
  persona: "CLIENT" | "CREATOR" | "ADMIN";
  category: Exclude<NotificationCategory, "ALL">;
  severity: NotificationSeverity;
  title: string;
  bodyMasked: string; // Masked ตาม PDPA จาก Server เท่านั้น
  deepLink: string;   // ต้องอยู่ใน Allowlist Route ของแอป
  traceId: string;
  readAt: string | null;
  createdAt: string;
  requiresStepUp?: boolean;
}

export interface NotificationPreferenceDTO {
  pushEnabled: boolean;
  quietHours: {
    enabled: boolean;
    startTime: string; // "22:00"
    endTime: string;   // "07:00"
    timezone: string;  // Server-validated IANA TZ
  };
  categories: Record<Exclude<NotificationCategory, "ALL">, boolean>;
  criticalSecurityBypass: true; // SSOT: ห้ามปิด Critical Security Alerts
  serverUnreadBadgeCount: number;
}

```

---

### 3. ศูนย์รวมการแจ้งเตือน (`/notifications`) — Shared Component Contract

ใช้ Component ชุดเดียวกันทั้ง 3 Frontend โดยปรับ **Navigation Chrome** และ **Tab Visibility** ตาม Persona:

| แท็บ (`NotificationCategory`) | Client `(client)` | Creator `(creator)` | Admin HQ `(admin)` |
| --- | --- | --- | --- |
| **ทั้งหมด** (`ALL`) | รวมทุกหมวดของบัญชี | รวมทุกหมวดของสตูดิโอ/Tenant | รวมทุกหมวดของ HQ/Ops |
| **คำสั่งซื้อ/การเรียน** (`ORDERS_LEARNING`) | ปลดล็อก E-Book/คอร์ส, ไลฟ์, ใบรับรอง | ออเดอร์ใหม่, คิวแปลง HLS/Chunk, การบ้าน | สถิติ/เคสผิดปกติของ Fulfillment |
| **การเงิน/สลิป** (`FINANCE_SLIP`) | ผลตรวจสลิป, `HR-06 ±5%`, ใบเสร็จ | งวด Payout, WHT 3%/5%, 50 ทวิ | คิวสลิป Layer 1/2, Clearing, Reconciliation |
| **ระบบ/ความปลอดภัย** (`SYSTEM_SECURITY`) | แจ้งเตือน IP/อุปกรณ์, PDPA, Maintenance | KYC/อุทธรณ์ Moderation, สิทธิ์ Tenant | Circuit Breaker, DLQ/R2 Alert, Audit Override |

#### กฎ UX/UI ราย Breakpoint

* **Desktop (`1440px`):** Split View — ซ้ายเป็น Filter + List (Virtualized), ขวาเป็น Detail Inspector แสดง `traceId`, Masked Metadata และปุ่มเปิดหน้าปลายทาง
* **Tablet (`1024px`):** 2-Column Drawer — แถบแท็บด้านบน + รายการหลัก + Slide-Over Detail Sheet
* **Mobile (`390px` / LINE LIFF Safe-Area):** เคารพ `env(safe-area-inset-*)`, Pull-to-Refresh, Swipe-to-Mark-Read (Touch Target `≥ 44px`), ปุ่มตั้งค่า `Quiet Hours` อยู่บน Header ขวา

---

### 4. Push Lifecycle & Badge Synchronization (End-to-End)

1. **Pre-Consent & Permission Gate:**
* แสดง `PushConsentSheet` อธิบาย PDPA และขอบเขตการแจ้งเตือนก่อนเรียก `Notification.requestPermission()`
* หากอยู่ใน **LINE LIFF WebView** ที่ไม่รองรับ Web Push ให้ Fallback สู่ In-App Stream + LINE OA/LIFF Alert โดยไม่ทำให้ `StateBoundary` ตกเป็น `ERROR`


2. **VAPID Registration & Binding:**
* ดึง `vapidPublicKey` จาก Server Config (ห้าม Hardcode Secret)
* เรียก `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`
* ส่ง `POST /api/notifications/subscriptions` พร้อมแนบ **6 Context Headers** เพื่อผูก `endpoint + keys` เข้ากับ `userId + tenantId + persona + deviceId`


3. **Server-Driven App Badging:**
* Client **ห้าม** บวก/ลบ Badge เองแบบอิสระจากตัวเลขดิบ; ให้รับ `unreadBadgeCount` จาก API Response, SSE/Push Payload หรือ `GET /api/notifications/badge`
* เรียก `navigator.setAppBadge(count)` เมื่อ `count > 0` และ `navigator.clearAppBadge()` เมื่อ `count === 0` (ครอบ `try/catch` สำหรับ Browser ที่ไม่รองรับ)


4. **Service Worker Push & Click Handler (`sw.ts`):**
* `push` event: แสดง Notification ตาม Payload จาก Server, อัปเดต Badge และ `postMessage` ไปยัง Open Tabs ผ่าน `BroadcastChannel`
* `notificationclick` event: ปิด Notification, Focus Tab ที่มีอยู่หรือ `openWindow(deepLink)` (ตรวจ Origin/Allowlist ก่อนเสมอ)


5. **Logout & Tenant Switch Cleanup (Mandatory):**
* เมื่อ Logout หรือสลับ `tenantId` / `persona`: เรียก `DELETE /api/notifications/subscriptions/current` (พร้อม `X-Idempotency-Key`) → เรียก `subscription.unsubscribe()` → เรียก `navigator.clearAppBadge()` → ล้าง Notification Cache เฉพาะผู้ใช้เดิม



---

### 5. Quiet Hours, Consent & Critical Security Bypass

* **Server-Authoritative Evaluation:** Backend เป็นผู้ตัดสินใจ Suppress/Queue/Digest Push ตาม `quietHours` และ `timezone` ของผู้ใช้ ส่วน Frontend ใช้แสดงสถานะ (`กำลังอยู่ในช่วง Quiet Hours — Critical Security ยังส่งปกติ`) และส่ง Mutation ไปบันทึก
* **Critical Security Bypass:** ฟิลด์ `criticalSecurityBypass` ล็อกเป็น `true` เสมอ (เช่น `ACCOUNT_TAKEOVER_ALERT`, `UNUSUAL_LOGIN`, `CIRCUIT_BREAKER_OPEN`, `AUDIT_OVERRIDE_NOTICE`) ห้ามมี Toggle ให้ผู้ใช้ปิด
* **Drift / Conflict Handling:** หากการบันทึก Preferences คืน `409` หรือ `422` ให้แสดง `StateBoundary` (`ERROR` + `traceId`) และ Re-sync ค่าล่าสุดจาก Server

---

### 6. 5 Mandatory States (`StateBoundary`) & Edge Cases

| State | พฤติกรรมใน Phase 171 |
| --- | --- |
| `LIFF_INIT` | รอ Context/Auth/Tenant Handshake ก่อนเปิด Push Subscription Prompt |
| `IDLE` | แสดงแท็บ, ตัวกรอง, สถานะ Quiet Hours และปุ่มจัดการ Subscription |
| `LOADING` | Skeleton List + Disabled Action Buttons (กัน Double-Submit ด้วย `X-Idempotency-Key`) |
| `SUCCESS` | แสดงรายการล่าสุด, อัปเดต Unread Count และ Sync `setAppBadge` |
| `ERROR` | แสดงข้อความสั้น, `traceId`, ปุ่ม `ลองใหม่` และ Fallback ไปยัง In-App Feed |

**Edge Cases ที่ต้องมี Test ครอบคลุม:**

* Subscription หมดอายุ (`pushsubscriptionchange`) → Re-subscribe และอัปเดต Backend อัตโนมัติ
* เปิดหลายแท็บพร้อมกัน → กดอ่านในแท็บหนึ่งแล้ว Badge/Read State ในอีกแท็บอัปเดตทันที
* ออฟไลน์ขณะกด Mark Read → เก็บใน Outbox (`IndexedDB`) และ Replay พร้อม `X-Idempotency-Key` เดิมเมื่อออนไลน์
* Push Payload มีข้อมูล PDPA → ต้องแสดงเฉพาะข้อความ Masked และเปิดหน้าปลายทางผ่าน Auth/Step-Up Guard

---

### 7. Acceptance Criteria & Definition of Done (Gate 171)

* [ ] Render `/notifications` ได้ครบทั้ง 3 กลุ่ม (`CLIENT`, `CREATOR`, `ADMIN`) บน `390px`, `1024px`, `1440px` โดยไม่เกิด Horizontal Overflow
* [ ] แนบครบ **6 Context Headers** ทุก Mutation และยืนยันว่า Logout ลบ Subscription ทั้งฝั่ง Browser และ Server + `clearAppBadge()`
* [ ] ทดสอบตั้ง `Quiet Hours` แล้ว Push ทั่วไปถูกเลื่อน/งดตามนโยบาย แต่ `CRITICAL_SECURITY` ยังแจ้งเตือนทันที
* [ ] ผ่าน Unit/Integration Test สำหรับ `badge.adapter.ts`, `notification-center.service.ts` และ Playwright E2E ของ `push` / `notificationclick`

---

ต้องการให้ผมเขียนโค้ดพร้อมใช้งานต่อในจุดไหนก่อนครับ — เช่น **`sw.ts` (Push + Badge + BroadcastChannel)**, **`push-lifecycle.service.ts` + `badge.adapter.ts`**, หรือ **`NotificationCenterView.tsx`**?