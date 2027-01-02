## Phase 170: Admin HQ PWA App (`(admin)` — 18 Routes เฉพาะทาง + สิทธิ์คุม 92 Routes) — Engineering & Design Specification

เอกสารฉบับนี้ขยายสเปก **Phase 170** ให้สมบูรณ์ระดับพร้อมลงมือพัฒนาบน **Next.js 15 App Router** (4-Layer DDD Modular Monolith: `domain/`, `application/`, `infrastructure/`, `presentation/`) โดยรักษาหลัก **Thin Frontend / SSOT**, **Shared URL & Adaptive Shell** (`apps/web-portal` และ `apps/line-miniapp`), ธีม **Deep Navy Slate / Emerald / Gold** และความสอดคล้องกับ `client-design.md` / `creator-design.md`

---

## 1. โครงสร้างโฟลเดอร์ & Route Registry (18 Routes เฉพาะทาง + สิทธิ์คุม 92 Routes)

* **App Router Layout Contract**
* ซ่อน Route Group `(admin)` เพื่อคง URL ชุดเดียวกันทั้ง Standalone PWA และ LINE Mini App
* ผูก `TenantShellProvider` + `StateBoundary` (`LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR`) + `StepUpAuthProvider`
* บังคับ `export const dynamic = 'force-dynamic'` และ `Cache-Control: no-store` ในระดับ Route Segment สำหรับหมวดการเงินและกำกับดูแล


* **18 Routes เฉพาะทางของ Admin HQ**
* **Operations, Users, KYC & Moderation:** `/sandbox`, `/admin/users`, `/admin/kyc-queue`, `/admin/kyc`, `/moderation`, `/users/[id]/inspector`, `/hr-dashboard`
* **Financial Clearinghouse, Slip Review & Reconciliation:** `/admin/finance/clearing`, `/admin/reconciliation`, `/finance/receiving-banks`, `/finance/slip-review`, `/financial-clearinghouse`
* **Platform Analytics, Audit, Storage, Fulfillment & Multi-Tenant:** `/admin/analytics`, `/dashboard/audit-logs`, `/dashboard/storage-management`, `/fulfillment/batch-print`, `/notifications`, `/super-admin/tenants`


* **Cross-Persona RBAC/ABAC Inspection**
* เปิดโหมด Read-Only / Step-Up Override บน 49 Routes ของกลุ่ม A และ 20 Routes ของกลุ่ม B เฉพาะผู้มี Policy ตรงกัน พร้อม `X-Persona-Type: ADMIN_HQ` และ `traceId` ทุกคำขอ



---

## 2. โครงสร้างเมนู ปุ่ม และ Responsive Design

### 2.1 Bottom Navigation Bar (Mobile 390px — LINE LIFF Safe-Area)

* **Safe-Area & Ergonomics:** สูง `≥ 56px` บวก `env(safe-area-inset-bottom)`, Touch Target แต่ละปุ่ม `≥ 48px`, รองรับ Haptic Feedback เบาๆ เมื่อสลับแท็บ และแสดง Badge จำนวนคิวจาก Server เท่านั้น
* **5 ปุ่มหลัก**
1. **HQ** (Executive Dashboard) — SLA `99.9%+`, Circuit Breaker Pill, 4 Financial & Risk KPI Cards
2. **สลิป/เคลียริ่ง** (`/finance/slip-review`) — คิว Layer 1/2 & `HR-06 ±5%`
3. **KYC** (`/admin/kyc-queue`) — คิวอนุมัติ/ปฏิเสธตัวตน
4. **R2/DLQ** (`/dashboard/storage-management`) — สุขภาพคิว DLQ และ Cloudflare R2 Storage
5. **Audit** (`/dashboard/audit-logs`) — Append-Only Trail พร้อม `traceId` และ SHA-256 Digest



### 2.2 Breakpoint Parity Matrix (`390px` / `1024px` / `1440px`)

| Breakpoint | Shell & Navigation | Main Hub & Data Density | Governance / Drawer |
| --- | --- | --- | --- |
| **Mobile (390px)** | Safe-Area Top Strip + 5-Button Bottom Nav | Quick Triage Mode (1 Card / Screen) + Filter Pills | Slide-Up Action Sheet สำหรับ Reject Reason / Step-Up Auth |
| **Tablet (1024px)** | Collapsible Icon Rail (`64px`) + Hybrid Bottom Nav | 2-Column KPI Grid + Compact `DataGridPro` | Split `AuditDrawer` (50% Width) เมื่อกด Inspect |
| **Desktop (1440px)** | Sticky Sidebar (`240px`) + Top Executive Strip (`64px`) | 4 KPI Cards + Virtualized `DataGridPro` + Funnel & R2/DLQ Split | Sticky `AuditDrawer` / Inspector Rail (`360px`–`420px`) |

### 2.3 Action Buttons, Controls & State Contracts

* **Top Executive Strip**
* **Tenant Context Switcher:** เปลี่ยน Tenant (`X-Tenant-Id`) พร้อมล้าง State/Cache ชั่วคราวใน Memory และเรียก Re-hydrate จาก Server
* **SLA Status Pill:** แสดงสถานะ Real-Time (`99.9%+` / Degraded) จาก Telemetry Endpoint
* **Circuit Breaker Toggle:** บังคับเปิด **Step-Up Auth (`X-2FA-Verified`)** + กล่องระบุเหตุผล (Reason Code) + `X-Idempotency-Key` ก่อนส่ง Mutation


* **Decision & Inspection Controls**
* **อนุมัติสลิป (`Approve Slip`):** เรียก Step-Up Auth, แนบ `Idempotency-Key`, แสดงสถานะผลต่างจาก Server (ห้ามคำนวณ `HR-06 ±5%` เอง)
* **ตีกลับพร้อมเหตุผล (`Reject with Reason`):** บังคับเลือก `reasonCode` จาก Schema และแนบหมายเหตุสั้นๆ ก่อน Submit
* **Inspect User (`/users/[id]/inspector`):** เปิดโปรไฟล์เชิงลึกแบบ Field-Level Masked ข้ามคำสั่งซื้อ, สลิป, KYC และ Attribution
* **Unmask PDPA (30s Lease):** แสดงข้อมูลดิบชั่วคราว **30 วินาที** พร้อม Countdown Timer, Watermark User/Admin ID, บันทึก `AuditEvent` ทันที และ Auto-Mask กลับอัตโนมัติเมื่อครบเวลา



---

## 3. App-Like Features เฉพาะกลุ่ม Admin HQ

### 3.1 Virtualized `DataGridPro` & `AuditDrawer`

* **60fps Table Engine:** ใช้ Row Virtualization + Fixed Row Height + Column Pinning บน `1024px`/`1440px`, รองรับ Server-Side Cursor Pagination และ Multi-Select Bulk Action เฉพาะรายการที่ผ่าน Policy
* **PDPA Field Masking Default:** ค่าเริ่มต้นแสดงเลขบัญชี/บัตร/เบอร์โทรแบบ Masked จาก Server หรือ Masking Guard; ปุ่ม Unmask แยกตาม Field
* **Append-Only `AuditDrawer`:** แสดง Timeline เรียงตามเวลา (`actorId`, `role`, `action`, `targetId`, `traceId`, `sha256Digest`, `before/afterDiffHash`) พร้อมปุ่ม Copy `traceId`

### 3.2 Quick Triage Mode (Mobile 390px)

* **Single-Case Focus Card:** แสดงเฉพาะเคสด่วน (Slip Mismatch / KYC Pending / Escalated Dispute) พร้อม Evidence Preview แบบ Masked และ `traceId`
* **Biometric Step-Up Gate:** ปุ่มตัดสินใจขนาด `≥ 48px` (`Approve`, `Reject`, `Hold`) ป้องกันการกดพลาดด้วย Confirmation Step + WebAuthn/OTP Challenge ทุกครั้ง

---

## 4. ระบบแจ้งเตือนกลุ่ม Admin HQ (Push, Badge & Deep Link)

| เหตุการณ์ (Trigger) | ช่องทาง | การกระทำเมื่อแตะ (Deep Link) | เงื่อนไขความปลอดภัย / UX |
| --- | --- | --- | --- |
| DLQ พุ่งเกิน Threshold / Circuit Breaker เปิด | Web Push (Critical) + Red Banner | `/dashboard/storage-management` | แสดง `traceId` และปุ่มเปิด Quick Triage |
| สลิป Layer 1/2 Mismatch หรือเกิน `HR-06 ±5%` | Web Push + App Badge Count | `/finance/slip-review` | ไม่แนบยอดเงินหรือเลขบัญชีดิบใน Payload ของ Push |
| คิว KYC ค้างเกิน SLA | In-App Alert + Push Digest | `/admin/kyc-queue` | จัดกลุ่มตาม Tenant เพื่อลด Notification Fatigue |
| เคสโต้แย้ง (Dispute) ถูกยกระดับ | Web Push (High Priority) | `/dispute` | ตรวจสอบ RBAC/ABAC ก่อนเปิด Case Detail |
| คำขอ Override / Unmask PDPA จากแอดมินอื่น | Immutable Audit Push | `/dashboard/audit-logs` | เปิดตรงไปยัง Audit Record ที่อ้างอิง |

* **Push Payload Hygiene:** ห้ามส่ง PII, Slip Image URL แบบ Public หรือยอดเงินเต็มผ่าน Web Push Payload; ดึงรายละเอียดสดผ่าน Authenticated Fetch หลังเปิดแอป

---

## 5. ขอบเขตการพัฒนาตามมาตรฐาน D1–D20 & Gate 100/100

* **D7/D8 Zero-Cache Financial Policy**
* Service Worker (`sw.ts`) กำหนด `NetworkOnly` สำหรับ `/admin/*` และ `/finance/*` รวมถึง API ที่เกี่ยวกับ Ledger, Clearing, Slip Review และ KYC Documents
* ห้ามเขียนข้อมูลการเงิน, ไฟล์สลิป, เอกสาร KYC หรือผล Unmask PDPA ลง `Cache Storage` หรือ `IndexedDB` (และสั่ง `clearSensitiveMemory()` เมื่อ Logout / Switch Tenant / `visibilitychange` หมดอายุ)


* **6 Context Headers & SSOT**
* แนบ `X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key` ในทุก Mutation
* ห้ามคำนวณส่วนลด, WHT (3%/5%), CV/PV หรือ Tolerance `HR-06 ±5%` ฝั่ง Client


* **D20 Exit Criteria (Checklist สำหรับ AI & QA)**
* **RBAC/ABAC:** ทดสอบ Deny-by-Default ทุก Route ของกลุ่ม C และ Cross-Persona Inspection ของกลุ่ม A/B
* **PDPA Masking & 30s Unmask:** ยืนยันว่า Unmask หมดอายุใน 30 วินาทีและเกิด Audit Log ทุกครั้ง
* **Append-Only Audit Integrity:** ทุกการอนุมัติ/ปฏิเสธ/Override มี `traceId` และ `sha256Digest` ตรวจสอบย้อนกลับได้
* **5 States & Viewports:** ผ่าน `LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR` บน `390px`, `1024px`, `1440px` พร้อมปุ่ม Retry



---

## 6. Prompt-Ready Implementation Blueprint (สำหรับส่งต่อให้ Coding Agent)

```text
Implement Phase 170 (Admin HQ PWA App) under Next.js 15 App Router using 4-layer DDD:
1. Enforce NetworkOnly SW rules for /admin/* and /finance/*; zero IndexedDB/CacheStorage persistence for financial & KYC data.
2. Attach 6 context headers (X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key) on mutations.
3. Build TenantShellProvider + StateBoundary (5 states + traceId) + StepUpAuthModal for Circuit Breaker, Approve/Reject Slip, and 30s PDPA Unmask.
4. Implement Virtualized DataGridPro (60fps), AuditDrawer (append-only traceId + sha256Digest), Mobile 390px 5-tab Bottom Nav, and Quick Triage Mode (>=48px targets).
5. Integrate Web Push deep links without PII payloads and sync navigator.setAppBadge() from server counts.

```

ต้องการให้ผมเขียน **โค้ด TypeScript เริ่มต้น** สำหรับ `StepUpAuth + 30s PDPA Unmask Hook` หรือ `DataGridPro + AuditDrawer Contract` ของ Phase 170 ต่อเลยไหมครับ?