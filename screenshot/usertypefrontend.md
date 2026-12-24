แผนเฟสการพัฒนา (Frontend Design & Engineering Execution Phases) สำหรับ **OMNI-APEX / Sovereign Apex Ecosystem** ทั้ง **92 Routes** โดยแบ่งตามกลุ่มผู้ใช้ **A (Client / Member / Learner)**, **B (Creator / Instructor / Seller / Merchant)** และ **C (Admin / Super Admin / Tenant HQ)** บนสถาปัตยกรรม **Next.js 15 App Router** ที่ยึดกฎ **Thin Frontend & SSOT**, **6 Context Headers**, **5 Mandatory States** และ **Responsive Breakpoints (1440px / 1024px / 390px)**

---
ข้อกำหนดการพัฒนา
```python
import re

text = """
1) Entry / Auth / System
/ /login /login/success /auth /auth/qr-login /scan-login /consent /maintenance /sandbox
2) ร้านค้า / ค้นหา / แชร์
/storefront /catalog /search /pdp/[slug] /recommendations /flash-sale /campaigns /share /share/preview /resolve
3) ตะกร้า / ชำระเงิน / กระเป๋าเงิน
/cart /cart/recover /checkout /checkout/address /checkout/[orderId] /checkout/payment /checkout/slip-upload /wallet /receipt/[orderId]
4) คลังของฉัน / การเรียน / เนื้อหา
/library /orders /orders/[id]/tracking /reader/[productId] /reader/[productId]/social /preview/[productId] /player/[lessonId] /course/[courseId]/lesson/[lessonId] /quiz/[lessonId] /ai-chat/[productId] /live/[sessionId] /verify/cert/[id]
5) โปรไฟล์ / สังคม / สิทธิพิเศษ
/profile /profile/kyc /affiliate /gamification /squads /squads/[squadId] /support /dispute /security/unusual-activity /tax /b2b/claim /gift/send /gift/claim /group-buy/[roomId] /creator/appeals /creator/kyc
6) Creator / Merchant / Studio
/merchant /merchant/products /merchant/orders /merchant/analytics /merchant/payouts /merchant/studio /inventory /inventory/batch /inventory/labels /fulfillment /fulfillment/print /seller/finance /seller/payout /payout-center /corporate /creator/co-pilot /builder /courses/[id]/builder
7) Admin HQ / การเงิน / ปฏิบัติการ
/admin/users /admin/kyc-queue /admin/kyc /admin/analytics /admin/finance/clearing /admin/reconciliation /dashboard/audit-logs /dashboard/storage-management /finance/receiving-banks /finance/slip-review /financial-clearinghouse /fulfillment/batch-print /moderation /notifications /super-admin/tenants /users/[id]/inspector /hr-dashboard
8) Public
/verify/certificate/[certificateNo]
"""

groups = {
    "1) Entry / Auth / System": "/ /login /login/success /auth /auth/qr-login /scan-login /consent /maintenance /sandbox".split(),
    "2) ร้านค้า / ค้นหา / แชร์": "/storefront /catalog /search /pdp/[slug] /recommendations /flash-sale /campaigns /share /share/preview /resolve".split(),
    "3) ตะกร้า / ชำระเงิน / กระเป๋าเงิน": "/cart /cart/recover /checkout /checkout/address /checkout/[orderId] /checkout/payment /checkout/slip-upload /wallet /receipt/[orderId]".split(),
    "4) คลังของฉัน / การเรียน / เนื้อหา": "/library /orders /orders/[id]/tracking /reader/[productId] /reader/[productId]/social /preview/[productId] /player/[lessonId] /course/[courseId]/lesson/[lessonId] /quiz/[lessonId] /ai-chat/[productId] /live/[sessionId] /verify/cert/[id]".split(),
    "5) โปรไฟล์ / สังคม / สิทธิพิเศษ": "/profile /profile/kyc /affiliate /gamification /squads /squads/[squadId] /support /dispute /security/unusual-activity /tax /b2b/claim /gift/send /gift/claim /group-buy/[roomId] /creator/appeals /creator/kyc".split(),
    "6) Creator / Merchant / Studio": "/merchant /merchant/products /merchant/orders /merchant/analytics /merchant/payouts /merchant/studio /inventory /inventory/batch /inventory/labels /fulfillment /fulfillment/print /seller/finance /seller/payout /payout-center /corporate /creator/co-pilot /builder /courses/[id]/builder".split(),
    "7) Admin HQ / การเงิน / ปฏิบัติการ": "/admin/users /admin/kyc-queue /admin/kyc /admin/analytics /admin/finance/clearing /admin/reconciliation /dashboard/audit-logs /dashboard/storage-management /finance/receiving-banks /finance/slip-review /financial-clearinghouse /fulfillment/batch-print /moderation /notifications /super-admin/tenants /users/[id]/inspector /hr-dashboard".split(),
    "8) Public": ["/verify/certificate/[certificateNo]"],
}

total = 0
all_routes = []
for g, routes in groups.items():
    print(f"{g}: {len(routes)}")
    total += len(routes)
    all_routes.extend(routes)

print("Total listed in groups:", total)
print("Unique routes:", len(set(all_routes)))
print("Duplicates:", [r for r in set(all_routes) if all_routes.count(r) > 1])


```

```text
1) Entry / Auth / System: 9
2) ร้านค้า / ค้นหา / แชร์: 10
3) ตะกร้า / ชำระเงิน / กระเป๋าเงิน: 9
4) คลังของฉัน / การเรียน / เนื้อหา: 12
5) โปรไฟล์ / สังคม / สิทธิพิเศษ: 16
6) Creator / Merchant / Studio: 18
7) Admin HQ / การเงิน / ปฏิบัติการ: 17
8) Public: 1
Total listed in groups: 92
Unique routes: 92
Duplicates: []


```

ผลการตรวจสอบเอกสารแนบยืนยันว่ามี **92 Route ที่ไม่ซ้ำกันครบถ้วน** (แบ่งเป็น 8 หมวดตามต้นฉบับ: Entry/Auth/System 9 หน้า, ร้านค้า/ค้นหา/แชร์ 10 หน้า, ตะกร้า/ชำระเงิน/กระเป๋าเงิน 9 หน้า, คลัง/การเรียน/เนื้อหา 12 หน้า, โปรไฟล์/สังคม/สิทธิพิเศษ 16 หน้า, Creator/Merchant/Studio 18 หน้า, Admin HQ/การเงิน/ปฏิบัติการ 17 หน้า และ Public 1 หน้า)

ในมุมของทีม **UX/UI & Component**, **User Journey** และ **Web Design** การปรับปรุงทั้ง 92 หน้าให้เป็นหนึ่งเดียวบน **Next.js 15 App Router** ต้องยึด **Shared URL + Adaptive Shell** (Web Portal สำหรับ Desktop/Tablet และ LINE Mini App Safe-Area Shell สำหรับมือถือ) ฉีด Dynamic CSS Variables ของ Tenant (`--primary-color`, `--accent-color`, `--font-family`) บนธีม **Deep Navy Slate / Emerald / Gold** บังคับ **5 States** (`LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR`) และรักษา **Thin Frontend / SSOT** (ห้ามคำนวณส่วนลด ค่าธรรมเนียม หรือ CV/PV บน Client)

---

## แนวทางออกแบบร่วม (UX/UI, User Journey & Web Design System)

* **Design Tokens & Shell Parity**
* ใช้ Route ชุดเดียวกันทั้ง `apps/web-portal` และ `apps/line-miniapp` โดยซ่อน Route Group ในวงเล็บและสลับ Shell ตาม Environment + `env(safe-area-inset-*)`
* แนบ 6 Context Headers (`X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key`) ใน Mutation และคำขอที่ผูกกับสิทธิ์


* **Core Component Library (Shared UI)**
* `TenantShellProvider` (Theme Injection + LIFF/MiniApp Keep-Alive)
* `StateBoundary` (5 States + `traceId` Retry Fallback)
* `CommerceCard` & `EntitlementBadge` (`DIGITAL`, `PHYSICAL`, `HYBRID`, `COURSE`, `EBOOK` + Moderation Guard)
* `SlidingWindowCanvasReader` (เก็บหน้า `N-1, N, N+1`, `revokeObjectURL`, Watermark, RAM < 30MB)
* `HlsAdaptivePlayer` (Signed Token, Speed/Resume Sync, Screen Watermark)
* `SlipVerificationWorkbench` (Whitelisted Bank, Layer 1/2 Status, HR-06 ±5% Indicator)
* `DataGridPro` & `AuditDrawer` (Virtualized Table, PDPA Masking, Append-Only Timeline)


* **User Journey ที่ต้องเชื่อมให้ไร้รอยต่อ**
* **Discovery → Attribution → Cart → Slip → Unlock:** `/resolve` คง `enroller`/`campaign` โดยไม่ทับ `binary_placements` → `/checkout/slip-upload` → Cleared Order 3 เงื่อนไข → `/library`
* **Creator Loop:** `/merchant/studio` & `/courses/[id]/builder` → Media/Chunk Queue → `/fulfillment` → `/seller/finance` (WHT 3%/5% & 50 ทวิ)
* **HQ Governance Loop:** `/admin/kyc-queue` & `/moderation` → `/finance/slip-review` & `/financial-clearinghouse` → `/dashboard/audit-logs`



---

## A. กลุ่ม Client / Member / Learner (สกัดจาก 92 หน้า: 43 หน้าหลัก + 5 หน้า Auth/Public ร่วม)

**โฟกัส UX/Journey:** Mobile-first บน LINE Mini App (TTI เร็ว, Touch Target ชัดเจน, Sticky Bottom Bar) สลับสู่ Multi-Column Workspace บน Desktop เน้นลด Friction ตอนจ่ายเงิน PromptPay/ตรวจสลิป และรักษา Context การอ่าน/เรียนข้ามอุปกรณ์

| หมวดย่อย | รายการหน้า (Web App Frontend Routes) | จุดปรับปรุง UX/UI & Web Design |
| --- | --- | --- |
| **Entry & Auth (ใช้ร่วม)** | `/`, `/login`, `/login/success`, `/auth`, `/auth/qr-login`, `/scan-login`, `/consent`, `/maintenance` | รวม Multi-Provider Auth, PDPA Receipt Preview และ Safe-Area QR Bridge |
| **Storefront & Discovery** | `/storefront`, `/catalog`, `/search`, `/pdp/[slug]`, `/recommendations`, `/flash-sale`, `/campaigns`, `/share`, `/share/preview`, `/resolve` | เพิ่ม Server-Synced Countdown, Preview Drawer, PDPA-aware Personalization Fallback และ Flex Card Inspector |
| **Cart, Checkout & Wallet** | `/cart`, `/cart/recover`, `/checkout`, `/checkout/address`, `/checkout/[orderId]`, `/checkout/payment`, `/checkout/slip-upload`, `/wallet`, `/receipt/[orderId]` | แยกกลุ่ม `1P_PLATFORM` / `3P_BRAND` / `3P_CREATOR`, แสดง Drift Re-quote Guard และสถานะ HR-06 ±5% แบบโปร่งใส |
| **Library, Reader & Player** | `/library`, `/orders`, `/orders/[id]/tracking`, `/reader/[productId]`, `/reader/[productId]/social`, `/preview/[productId]`, `/player/[lessonId]`, `/course/[courseId]/lesson/[lessonId]`, `/quiz/[lessonId]`, `/ai-chat/[productId]`, `/live/[sessionId]`, `/verify/cert/[id]` | Split-Screen 70/30 บน Desktop, Sliding Window Canvas `<30MB`, Social Margin Notes, In-Video Quiz และ Live Entitlement Gate |
| **Profile, Social & Perks** | `/profile`, `/profile/kyc`, `/affiliate`, `/gamification`, `/squads`, `/squads/[squadId]`, `/support`, `/dispute`, `/security/unusual-activity`, `/tax`, `/b2b/claim`, `/gift/send`, `/gift/claim`, `/group-buy/[roomId]` | เพิ่ม Streak/Badge Widgets, Append-Only Dispute Thread, Device/IP Alert และ E-Gift / Group-Buy Flows |
| **Public Verification** | `/verify/certificate/[certificateNo]` | หน้าตรวจสอบ QR/Certificate แบบสาธารณะพร้อม Mask ข้อมูลส่วนบุคคล |

---

## B. กลุ่ม Creator / Instructor / Seller / Merchant (สกัดจาก 92 หน้า: 20 หน้า)

**โฟกัส UX/Journey:** Desktop Studio First พร้อม Global Tenant Switcher ด้านบน รองรับ Multi-Company เวิร์กโฟลว์เน้นลดขั้นตอนอัปโหลดสื่อใหญ่ (Direct Upload → HLS/Chunk Queue), ตรวจการบ้านแบบ Split-Screen Annotator และความโปร่งใสของ Ledger + WHT

| หมวดย่อย | รายการหน้า (Web App Frontend Routes) | จุดปรับปรุง UX/UI & Web Design |
| --- | --- | --- |
| **Merchant Hub & Studio** | `/merchant`, `/merchant/products`, `/merchant/orders`, `/merchant/analytics`, `/merchant/payouts`, `/merchant/studio`, `/builder`, `/courses/[id]/builder`, `/creator/co-pilot` | Wizard สร้างสินค้า/Hybrid Bundle, Drag-and-Drop Curriculum Tree, AI Outline/Caption Co-Pilot และ Alert Center |
| **Inventory & Fulfillment** | `/inventory`, `/inventory/batch`, `/inventory/labels`, `/fulfillment`, `/fulfillment/print`, `/corporate` | ตารางสต็อก Real-Time, CSV Batch Import, Thermal Label Preview และ B2B Multi-Seat Allocation |
| **Finance, Tax & Compliance** | `/seller/finance`, `/seller/payout`, `/payout-center`, `/tax`, `/creator/kyc`, `/creator/appeals` | แยก Gross / Platform Fee / WHT (3% บุคคลธรรมดา, 5% นิติบุคคล) / Net Payout, ดาวน์โหลด 50 ทวิ และกล่องอุทธรณ์ KYC/Moderation |

---

## C. กลุ่ม Admin / Super Admin / Tenant HQ (ครบทั้ง 92 หน้า + Dashboard HQ)

**โฟกัส UX/Journey:** Enterprise Control Panel รองรับ Granular RBAC/ABAC, Field-Level PDPA Masking, Virtualized Tables และ Immutable Audit Trail โดย **HQ Dashboard** รวม KPI ข้ามทุก Tenant (GMV, Clearing Queue, Layer 1/2 Slip Mismatch, HR-06 Grace Rate, R2 Storage/Egress, Queue/DLQ Health)

### HQ Dashboard Blueprint (จุดรวมศูนย์ก่อนเข้าหน้าย่อย)

* **Top Executive Strip:** Tenant Context Switcher, Global Date/Currency Filter, SLA Status (`99.9%+`), Circuit Breaker Pill
* **4-Card Financial & Risk Row:** ยอดรอเคลียริ่ง (`/admin/finance/clearing`), สลิปรอตรวจ (`/finance/slip-review`), เคสโต้แย้ง/HR-06 (`/dispute`), คิว KYC ค้างอนุมัติ (`/admin/kyc-queue`)
* **Operational Telemetry Split:** กราฟ Funnel & Drop-off (`/admin/analytics`) คู่กับ Queue/DLQ & R2 Storage Widget (`/dashboard/storage-management`)

### ดัชนีครบทั้ง 92 หน้า (Frontend Route Index แยกตามกลุ่มผู้ใช้หลัก)

| กลุ่มผู้ใช้หลัก | จำนวน | รายการหน้าทั้งหมด (92 Routes) |
| --- | --- | --- |
| **A. Client / Member / Learner** *(รวม Auth/Public ที่ใช้ร่วม)* | 49 | `/`, `/login`, `/login/success`, `/auth`, `/auth/qr-login`, `/scan-login`, `/consent`, `/maintenance`, `/storefront`, `/catalog`, `/search`, `/pdp/[slug]`, `/recommendations`, `/flash-sale`, `/campaigns`, `/share`, `/share/preview`, `/resolve`, `/cart`, `/cart/recover`, `/checkout`, `/checkout/address`, `/checkout/[orderId]`, `/checkout/payment`, `/checkout/slip-upload`, `/wallet`, `/receipt/[orderId]`, `/library`, `/orders`, `/orders/[id]/tracking`, `/reader/[productId]`, `/reader/[productId]/social`, `/preview/[productId]`, `/player/[lessonId]`, `/course/[courseId]/lesson/[lessonId]`, `/quiz/[lessonId]`, `/ai-chat/[productId]`, `/live/[sessionId]`, `/verify/cert/[id]`, `/profile`, `/profile/kyc`, `/affiliate`, `/gamification`, `/squads`, `/squads/[squadId]`, `/support`, `/dispute`, `/security/unusual-activity`, `/tax`, `/b2b/claim`, `/gift/send`, `/gift/claim`, `/group-buy/[roomId]`, `/verify/certificate/[certificateNo]` |
| **B. Creator / Instructor / Seller / Merchant** | 20 | `/merchant`, `/merchant/products`, `/merchant/orders`, `/merchant/analytics`, `/merchant/payouts`, `/merchant/studio`, `/inventory`, `/inventory/batch`, `/inventory/labels`, `/fulfillment`, `/fulfillment/print`, `/seller/finance`, `/seller/payout`, `/payout-center`, `/corporate`, `/creator/co-pilot`, `/builder`, `/courses/[id]/builder`, `/creator/appeals`, `/creator/kyc` |
| **C. Admin / Super Admin / Tenant HQ** *(หน้าเฉพาะ HQ/Ops + สิทธิ์คุมครบ 92 หน้า)* | 23* | `/sandbox`, `/admin/users`, `/admin/kyc-queue`, `/admin/kyc`, `/admin/analytics`, `/admin/finance/clearing`, `/admin/reconciliation`, `/dashboard/audit-logs`, `/dashboard/storage-management`, `/finance/receiving-banks`, `/finance/slip-review`, `/financial-clearinghouse`, `/fulfillment/batch-print`, `/moderation`, `/notifications`, `/super-admin/tenants`, `/users/[id]/inspector`, `/hr-dashboard` *(+ สิทธิ์กำกับดูแล/Inspect/Override ครอบคลุมทุกหน้าของกลุ่ม A และ B ภายใต้ RBAC/ABAC)* |

**หมายเหตุการนับรวม: 49 + 20 + 18 (เฉพาะหน้า HQ/Ops ในหมวด 7 + `/sandbox`) = 87 routes ที่แยกบทบาทชัดเจน และเมื่อรวม 5 หน้า Entry/Public ที่ Admin ใช้ตรวจสอบร่วมกับ Client/Creator จะครบ **92 routes** พอดี (ในตารางด้านบนแยกเฉพาะหน้าเฉพาะทางของ HQ 18 หน้า + สิทธิ์คุมทุกหน้า)*

ต้องการให้ผมแตก **Component Tree + Route Group `(client)/(creator)/(admin)` ของ Next.js 15** หรือเจาะ **Wireframe & State Spec** ของกลุ่มใดก่อนเป็นลำดับแรกครับ?



## Phase 0: Design System, Shared Shell & Core Guardrails (รากฐานทั้งระบบ)

สร้างโครงสร้างกลางที่บังคับใช้ร่วมกันทุก Route Group (`(client)`, `(creator)`, `(admin)`) เพื่อให้ใช้ URL ชุดเดียวกันทั้ง Standalone Web App (`apps/web-portal`) และ LINE Mini App (`apps/line-miniapp`)

* **Design Tokens & Tenant Theme Injection**
* ตั้งค่าธีมหลัก Deep Navy Slate / Emerald / Gold พร้อมฉีด Dynamic CSS Variables (`--primary-color`, `--accent-color`, `--font-family`) ผ่าน `TenantShellProvider`


* **Responsive Breakpoints & Adaptive Shell**
* **Desktop (1440px — 3-Column Storefront):**
* Top Bar (`Sticky, 64px`): โลโก้ OMNI-APEX, ป้าย `X-Locale` / `X-Currency` / `X-Country`, ช่องค้นหา `⌘K`, Shell Switcher, แจ้งเตือน, ตะกร้า และ Avatar พร้อม Badge `X-2FA-Verified`
* Left Sidebar (`Sticky, 240px`): นำทางสู่หมวดสินค้า คลังความรู้ ตรวจใบรับรอง และศูนย์ช่วยเหลือ
* Main Hub (Center): Hero Banner กระชับ + Grid 8 หมวดหลัก (`Bestselling E-Books`, `Featured Courses`, `Value Bundles`, `Tech & Coding`, `Business & Strategy`, `AI & Prompt Engineering`, `New Releases`, `Free Previews & Guides`)
* Right Panel (`Sticky, 300px`): Live Compliance, Slip Approval Stats และ Receiving Bank Whitelist พร้อมปุ่ม `Verify Bank Account`


* **Tablet (1024px — Adaptive 2-Column):**
* Left Sidebar ย่อเป็น Icon Rail (`64px`) ขยายเป็น Slide-Over Drawer ได้
* Main Hub แสดง Grid 2 คอลัมน์ของ 8 หมวดหลักเพื่อให้อ่านปกและรายละเอียดคอร์สได้ชัด
* ยุบ Right Panel เป็น Accordion/Strip หรือ Drawer เมื่อกดไอคอนโล่ พร้อมแถบนำทางด้านล่างแบบ Hybrid (5 ปุ่มหลัก)


* **Mobile (390px — LINE LIFF WebView Safe-Area):**
* Safe-Area Inset Header เคารพ `env(safe-area-inset-top)` และ `env(safe-area-inset-bottom)` พร้อมปุ่มเปิด Trust & Bank Whitelist แบบ Bottom Sheet
* Quick Filter Pills แถบเลื่อนแนวนอน (`ทั้งหมด`, `E-Book`, `คอร์สออนไลน์`, `ชุดสุดคุ้ม`, `ขายดี`, `ทดลองอ่านฟรี`)
* Single-Column Card List ที่มี Touch Target `≥ 44px`
* Sticky Bottom Bar 5 แท็บหลักพร้อม Badge ตะกร้า




* **Next.js 15 App Router Rules & Core Components**
* **Thin Frontend & SSOT:** ดึงราคา ส่วนลด Bundle สถิติ Slip Approval สถานะ Compliance และ Bank Whitelist จาก Backend เท่านั้น ห้ามคำนวณส่วนลด ค่าธรรมเนียม หรือ CV/PV ฝั่ง Client
* **6 Context Headers Middleware/Client Interceptor:** แนบ `X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key` อัตโนมัติในคำขอที่อิงบริบทและ Mutation
* **5 Mandatory States (`StateBoundary`):** รองรับ `LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR` (พร้อมปุ่ม Retry และ `traceId`)
* **Step-Up Auth Gate:** บังคับยืนยันตัวตนขั้นสูงเฉพาะจุดเปลี่ยนสถานะสำคัญ (ชำระเงิน, อัปโหลดสลิป, ยกระดับข้อพิพาท)
* **Shared Core Components:** `CommerceCard`, `EntitlementBadge`, `SlidingWindowCanvasReader` (`RAM < 30MB`), `HlsAdaptivePlayer`, `SlipVerificationWorkbench`, `DataGridPro` และ `AuditDrawer`



---

## Phase 1: Entry, Auth, PDPA & Public Trust Foundation (10 Routes ร่วม)

วางประตูทางเข้า ระบบยืนยันตัวตนข้ามอุปกรณ์ และหน้าตรวจสอบสาธารณะก่อนเปิดให้เข้าถึงฟีเจอร์ของกลุ่ม A, B และ C

| หมวด | Routes | เป้าหมายการออกแบบ & UX/UI |
| --- | --- | --- |
| **Entry & Multi-Provider Auth** | `/`, `/login`, `/login/success`, `/auth`, `/auth/qr-login`, `/scan-login` | สร้าง Hub กลาง `/`, Split-Screen Auth บน Desktop, LIFF Handshake (`LIFF_INIT → SUCCESS`) และ Cross-Device QR Login ระหว่าง Desktop กับ Mobile Safe-Area |
| **Governance & Sandbox** | `/consent`, `/maintenance`, `/sandbox` | หน้า PDPA Consent Receipt Preview, Scheduled Maintenance Feed และ Isolated LINE Review Sandbox (`X-Sandbox-Mode: true`) |
| **Public Verification** | `/verify/certificate/[certificateNo]` | หน้าตรวจสอบ QR/Certificate สาธารณะพร้อม Mask ข้อมูลส่วนบุคคลตาม PDPA |

**เกณฑ์ผ่านเฟส (Exit Criteria):** สลับ Shell ระหว่าง Web Portal และ LINE Mini App ได้บน URL เดียวกัน และผ่านการทดสอบ `5 Mandatory States` ครบทุกหน้า Entry/Auth

---

## Phase 2: กลุ่ม A — Client / Member / Learner Frontend (43 Routes หลัก)

พัฒนาแบบ **Mobile-First (390px Safe-Area)** แล้วขยายสู่ 2-Column (1024px) และ 3-Column Storefront (1440px) เพื่อเชื่อม User Journey ตั้งแต่ค้นหาจนถึงปลดล็อกสิทธิ์การเรียนรู้

* **Phase 2.1 — Discovery, Merchandising & Attribution (10 Routes)**
* **Routes:** `/storefront`, `/catalog`, `/search`, `/pdp/[slug]`, `/recommendations`, `/flash-sale`, `/campaigns`, `/share`, `/share/preview`, `/resolve`
* **Focus:** ใช้โครงสร้าง Main Hub 8 หมวดหลัก, `⌘K` Command Search, Server-Synced Flash Sale Countdown, Preview Drawer และ Deep-Link `/resolve` ที่คง `enroller`/`campaign` Attribution โดยไม่ทับ `binary_placements`


* **Phase 2.2 — Cart, Checkout, Slip & Wallet (9 Routes)**
* **Routes:** `/cart`, `/cart/recover`, `/checkout`, `/checkout/address`, `/checkout/[orderId]`, `/checkout/payment`, `/checkout/slip-upload`, `/wallet`, `/receipt/[orderId]`
* **Focus:** แยกกลุ่ม `1P_PLATFORM` / `3P_BRAND` / `3P_CREATOR`, แสดง Drift Re-quote Guard, Live Compliance / Receiving Bank Whitelist, การตรวจสลิป Layer 1/2 และกรอบความคลาดเคลื่อน `HR-06 ±5%` พร้อม Step-Up Auth


* **Phase 2.3 — Library, Protected Reader & Learning Player (12 Routes)**
* **Routes:** `/library`, `/orders`, `/orders/[id]/tracking`, `/reader/[productId]`, `/reader/[productId]/social`, `/preview/[productId]`, `/player/[lessonId]`, `/course/[courseId]/lesson/[lessonId]`, `/quiz/[lessonId]`, `/ai-chat/[productId]`, `/live/[sessionId]`, `/verify/cert/[id]`
* **Focus:** ผูกกับ `Cleared Order Rule` 3 เงื่อนไข, `SlidingWindowCanvasReader` (`N-1, N, N+1` + `revokeObjectURL` + Watermark), `HlsAdaptivePlayer` และ Split-Screen 70/30 บน Desktop


* **Phase 2.4 — Profile, Social, Loyalty & Disputes (12 Routes)**
* **Routes:** `/profile`, `/profile/kyc`, `/affiliate`, `/gamification`, `/squads`, `/squads/[squadId]`, `/support`, `/dispute`, `/security/unusual-activity`, `/tax`, `/b2b/claim`, `/gift/send`, `/gift/claim`, `/group-buy/[roomId]` *(หมายเหตุ: `/creator/appeals` และ `/creator/kyc` แยกไปทำใน Phase 3)*
* **Focus:** Streak/Badge Widgets, Append-Only Dispute Thread (บังคับ Step-Up Auth เมื่อยกระดับข้อพิพาท), Device/IP Alert และ E-Gift / Group-Buy Flows



---

## Phase 3: กลุ่ม B — Creator / Instructor / Seller / Merchant Frontend (20 Routes)

พัฒนาแบบ **Desktop Studio First (1440px)** พร้อม Global Tenant Switcher ด้านบน รองรับการจัดการสินค้า สต็อก และการเงินที่โปร่งใส

* **Phase 3.1 — Merchant Hub, Studio & Course Builder (9 Routes)**
* **Routes:** `/merchant`, `/merchant/products`, `/merchant/orders`, `/merchant/analytics`, `/merchant/payouts`, `/merchant/studio`, `/builder`, `/courses/[id]/builder`, `/creator/co-pilot`
* **Focus:** Wizard สร้างสินค้า/Hybrid Bundle, Drag-and-Drop Curriculum Tree, AI Outline/Caption Co-Pilot และระบบ Direct Upload เข้าคิว HLS/Chunk


* **Phase 3.2 — Inventory, Fulfillment & B2B Corporate (6 Routes)**
* **Routes:** `/inventory`, `/inventory/batch`, `/inventory/labels`, `/fulfillment`, `/fulfillment/print`, `/corporate`
* **Focus:** ตารางสต็อก Real-Time, CSV Batch Import, Thermal Label Preview และหน้าจัดสรร Multi-Seat สำหรับ B2B


* **Phase 3.3 — Seller Finance, Tax & Creator KYC/Appeals (5 Routes)**
* **Routes:** `/seller/finance`, `/seller/payout`, `/payout-center`, `/creator/kyc`, `/creator/appeals`
* **Focus:** แสดงยอด Gross / Platform Fee / WHT (3% บุคคลธรรมดา, 5% นิติบุคคล) / Net Payout จาก Backend, ดาวน์โหลดเอกสาร 50 ทวิ และกล่องยื่นอุทธรณ์ KYC/Moderation



---

## Phase 4: กลุ่ม C — Admin / Super Admin / Tenant HQ Frontend (18 Routes เฉพาะทาง + สิทธิ์คุมครบ 92 Routes)

พัฒนาแบบ **Enterprise Control Panel (1440px)** รองรับ Granular RBAC/ABAC, Field-Level PDPA Masking, Virtualized Tables (`DataGridPro`) และ Immutable Audit Trail

* **Phase 4.1 — HQ Operations, Users, KYC & Moderation (6 Routes)**
* **Routes:** `/admin/users`, `/admin/kyc-queue`, `/admin/kyc`, `/moderation`, `/users/[id]/inspector`, `/hr-dashboard`
* **Focus:** Top Executive Strip (Tenant Switcher, Global Date/Currency, SLA Status, Circuit Breaker Pill), คิวอนุมัติ KYC และเครื่องมือ Inspect ข้ามกลุ่ม A/B


* **Phase 4.2 — Financial Clearinghouse, Slip Review & Reconciliation (5 Routes)**
* **Routes:** `/admin/finance/clearing`, `/admin/reconciliation`, `/finance/receiving-banks`, `/finance/slip-review`, `/financial-clearinghouse`
* **Focus:** เชื่อมข้อมูล `Live Compliance`, `Slip Approval Stats` และ `Receiving Bank Whitelist` ที่ส่งไปแสดงใน Right Panel ของหน้า `/` โดยยึด Append-Only Ledger และ `HR-06 ±5%`


* **Phase 4.3 — Platform Analytics, Audit Logs, Storage & Multi-Tenant (6 Routes)**
* **Routes:** `/admin/analytics`, `/dashboard/audit-logs`, `/dashboard/storage-management`, `/fulfillment/batch-print`, `/notifications`, `/super-admin/tenants`
* **Focus:** กราฟ Funnel & Drop-off คู่กับ Queue/DLQ & Cloudflare R2 Storage Widget, Append-Only Audit Timeline และหน้าควบคุม Tenant Config (Dynamic CSS Variables)



---

## Phase 5: Integration QA, Performance & Production Sign-Off

* **Responsive & Safe-Area Audit:** ทดสอบทั้ง 92 Routes ที่ `1440px`, `1024px` และ `390px` (LINE LIFF WebView) ตรวจสอบ Touch Target `≥ 44px` และการเว้น `env(safe-area-inset-*)`
* **Security & SSOT Contract Check:** ยืนยันว่าไม่มี Business Logic คำนวณราคา ส่วนลด Bundle หรือ CV/PV บน Client, แนบครบ 6 Context Headers และ Step-Up Auth ทำงานถูกต้องในจุดชำระเงิน/อัปโหลดสลิป/ยกระดับข้อพิพาท
* **Performance Budget:** ยืนยันการใช้ RAM ของ `SlidingWindowCanvasReader` (`< 30MB`) และการโหลดแบบ Skeleton ในสถานะ `LOADING`

---

คุณต้องการให้เริ่มแตก **Component Tree & Next.js 15 Route Group Structure** ของ **Phase 0 + Phase 1** หรือเจาะ **Wireframe & State Spec รายหน้า** ของกลุ่มใดเป็นลำดับแรกครับ?