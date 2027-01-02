สวัสดีครับคุณเก่ง — ด้านล่างคือการขยายสเปก **Phase 169: Creator / Merchant PWA App (`(creator)` — 20 Routes, Studio & Fulfillment)** ให้ครบถ้วนตามมาตรฐาน **D1–D20**, โครงสร้าง **4-Layer DDD Modular Monolith** (TypeScript / Node.js / Next.js 15 App Router), **Thin Frontend / SSOT**, **6 Context Headers**, **5 Mandatory States**, ระบบแจ้งเตือนแบบ Native App และ **App-Like Features** เพื่อให้ทีมวิศวกรและ AI Coding Agents นำไปสร้างโค้ดได้ทันที

---

## 0. ภาพรวม & สัญญาณเชื่อมต่อกลาง (Phase 169 Contract)

* **Route Group:** `(creator)` ซ่อนใน URL ชุดเดียวกันระหว่าง `apps/web-portal` และ `apps/line-miniapp` (ครอบคลุม 20 Routes: `/merchant`, `/merchant/products`, `/merchant/orders`, `/merchant/analytics`, `/merchant/payouts`, `/merchant/studio`, `/inventory`, `/inventory/batch`, `/inventory/labels`, `/fulfillment`, `/fulfillment/print`, `/seller/finance`, `/seller/payout`, `/payout-center`, `/corporate`, `/creator/co-pilot`, `/builder`, `/courses/[id]/builder`, `/creator/appeals`, `/creator/kyc`)
* **ธีมและโทเคน:** คง **Deep Navy Slate (`#0B1220` / `#111B2E`)**, **Emerald (`#10B981`)**, **Gold (`#D4AF37`)** ผ่าน `TenantShellProvider` ที่ฉีด `--primary-color`, `--accent-color`, `--font-family` และ `tabular-nums`
* **6 Context Headers (บังคับทุก Mutation & Protected Read):**
* `X-Persona-Type: CREATOR`
* `X-2FA-Verified: <boolean-or-stepup-token>` (บังคับในจุดเบิกจ่าย, เปลี่ยนบัญชีรับเงิน, ปิด Circuit/อุทธรณ์สำคัญ)
* `X-Locale`, `X-Currency`, `X-Country`
* `X-Idempotency-Key: <uuid-v4>` (บังคับทุก POST/PATCH/DELETE ที่เปลี่ยนสถานะ)


* **5 Mandatory States (`StateBoundary`):** `LIFF_INIT` → `IDLE` → `LOADING` → `SUCCESS` → `ERROR` (แนบ `traceId`, ปุ่ม Retry, ผสาน `OFFLINE_READY` / `SYNCING` เฉพาะจุดที่อนุญาต)

---

## 1. โครงสร้างเมนู ปุ่ม และ Responsive Design

### 1.1 Bottom Navigation Bar (Mobile 390px — LINE LIFF / Standalone PWA Safe-Area)

ใช้ `padding-bottom: calc(env(safe-area-inset-bottom) + 8px)`, ความสูงขั้นต่ำ `56px`, Touch Target `≥ 44px`, Haptic `navigator.vibrate(10)` เมื่อสลับแท็บ:

| ปุ่ม | Route เป้าหมาย | หน้าจอ/Widget หลัก | State & Guard |
| --- | --- | --- | --- |
| 1. **สตูดิโอ** | `/merchant` | KPI Strip, ยอดขาย, Multi-Company Switcher, Alert Center | `StateBoundary` + Tenant Isolation Key |
| 2. **คอร์ส/สินค้า** | `/merchant/products` & `/builder` | รายการ `1P_PLATFORM` / `3P_BRAND` / `3P_CREATOR`, เปิด/ปิดขาย, Wizard | Draft แยกตาม `tenantId` |
| 3. **อัปโหลด** | `/merchant/studio` | Direct Upload → HLS/Chunk Queue, Progress ต่อ Chunk, Pause/Resume | Background Sync + `Idempotency-Key` |
| 4. **ออเดอร์/ส่งของ** | `/fulfillment` | สแกนบาร์โค้ด/QR, คิวแพ็ก Physical/Hybrid, พิมพ์ Thermal Label | PDPA Masked Address จนกว่าจะพิมพ์ |
| 5. **การเงิน** | `/seller/finance` | Append-Only Ledger, WHT (3%/5%), ดาวน์โหลด 50 ทวิ, ขอเบิกจ่าย | `NetworkOnly` + Step-Up Auth |

### 1.2 Action Buttons & Controls (สัญญาณพฤติกรรม + SSOT)

* **Global Tenant / Multi-Company Switcher (Top Bar 64px):** เปลี่ยน `tenantId` แล้วสั่ง `revalidatePath` + ล้าง Draft/Queue ที่ไม่ผูกกับ Tenant ใหม่ + รีเฟรช 6 Context Headers
* **`+ สร้างสินค้า / Hybrid Bundle`:** เปิด Wizard เลือกประเภท (`DIGITAL`, `PHYSICAL`, `HYBRID`, `COURSE`, `EBOOK`); ห้ามคำนวณส่วนลด Bundle หรือ CV/PV ใน Client (ส่ง Draft ให้ Server Validate)
* **`นำเข้า CSV Batch` (`/inventory/batch`):** อัปโหลดไฟล์ → Server Preview Diff & Validation Errors → ยืนยันด้วย `X-Idempotency-Key`
* **`พิมพ์ Thermal Label` (`/fulfillment/print`):** ดึง Signed Label Payload จาก Server (มี Masking ตามสิทธิ์) รองรับ WebPrint / PDF ฉลาก
* **`ขอเบิกจ่าย (Step-Up Auth)` (`/seller/payout` & `/payout-center`):** แสดงยอด Net Payout ที่ Server คำนวณแล้วเท่านั้น; บล็อกปุ่มจนกว่าจะผ่าน Step-Up Auth และ KYC Active
* **`ยื่นอุทธรณ์ KYC/Moderation` (`/creator/appeals`):** กล่องแนบหลักฐานแบบ Append-Only พร้อม `traceId` อ้างอิงเคสเดิม

### 1.3 Breakpoint Matrix (1440px / 1024px / 390px)

* **Desktop (1440px — Studio First):** Left Rail `240px` + Sticky Top Bar `64px` + Multi-Column Workspace (KPI Strip, Curriculum Tree, Media Queue, `DataGridPro` Inventory, WHT Ledger) + Right Inspector `300px`
* **Tablet (1024px — Adaptive Studio):** Collapsible Icon Rail `64px` + 2-Column Split (เหมาะกับ Split-Screen Grading Annotator) + Slide-Over Ledger/KYC Drawer + Hybrid Bottom Bar
* **Mobile (390px — App-Like Safe-Area):** Safe-Area Header + Horizontal Quick Filter Pills + Single-Column Cards + Bottom Sheet Actions + Sticky Bottom Bar 5 ปุ่ม

---

## 2. App-Like Features เฉพาะกลุ่ม Creator

### 2.1 Resumable Chunk Upload (Background Sync + `IndexedDB`)

* **กลไก:** แบ่งไฟล์วิดีโอคอร์ส/E-Book เป็น Chunk (เช่น 5–8 MB ตาม Config) ขอ Presigned Part URL จาก Backend ต่อ Batch เก็บ Manifest (`uploadId`, `tenantId`, `partIndex`, `etag`, `status`) ใน `IndexedDB`
* **การสลับเครือข่าย (Wi-Fi ↔ 4G/5G / ออฟไลน์):** Pause อัตโนมัติเมื่อ `navigator.onLine === false`, ลงทะเบียน `BackgroundSync` / Retry ด้วย Exponential Backoff + Jitter เมื่อกลับมาออนไลน์, Resume จาก Part ที่ยังไม่ `COMMITTED` โดยไม่อัปโหลดซ้ำ
* **ความสอดคล้องกับคิวงานหนัก:** แสดงสถานะ 2 ขั้นชัดเจน — **Part Upload (Client → Object Storage)** และ **Transcode/HLS Queue (Server Worker)** เพื่อไม่ให้ผู้ใช้เข้าใจผิดว่าไฟล์พร้อมเรียนทันทีที่อัปโหลดครบ

### 2.2 Split-Screen Grading Annotator (iPad 1024px & Desktop 1440px)

* **เลย์เอาต์:** ซ้าย `65%` แสดงงานส่งของผู้เรียน (Canvas/PDF/สแนปช็อต) ขวา `35%` แสดง Rubric, คอมเมนต์ตาม Timestamp/หน้า และปุ่มให้คะแนน/ส่งกลับ
* **Pointer & Stylus Support:** ใช้ `PointerEvent` (`pointerType === 'pen' | 'touch' | 'mouse'`) ปิด `touch-action: none` เฉพาะบน Annotation Canvas เพื่อกัน Scroll แทรกขณะใช้ Apple Pencil
* **PDPA & Audit:** Mask ข้อมูลส่วนตัวผู้เรียนตามระดับสิทธิ์ และบันทึก Revision Comment แบบ Append-Only

---

## 3. ระบบแจ้งเตือนกลุ่ม Creator (Notification Matrix)

| เหตุการณ์ (Trigger) | ช่องทาง | การกระทำเมื่อแตะ (Deep Link) | Payload / Guardrail |
| --- | --- | --- | --- |
| มีคำสั่งซื้อใหม่ (ต้องจัดส่ง Physical/Hybrid) | Web Push + Sound Alert + Badge | `/fulfillment` | แสดงเฉพาะ `orderRef` + `tenantId` (ห้ามใส่ที่อยู่เต็มใน Push) |
| การแปลงไฟล์ HLS / Chunk เสร็จสมบูรณ์ | Web Push + In-App Toast | `/courses/[id]/builder` | อัปเดตสถานะ Lesson เป็น `READY_TO_REVIEW` |
| ยอด Payout พร้อมโอน / เอกสาร 50 ทวิ ออกแล้ว | Web Push + Email + Bell | `/seller/finance` | ลิงก์เปิด Ledger/เอกสารหลังตรวจ Session & Step-Up |
| สต็อกสินค้าใกล้หมด | In-App Alert + Push | `/inventory` | แสดง SKU + Threshold จาก Server |
| ผลตรวจ KYC / Moderation / อุทธรณ์ | Web Push (High Priority) | `/creator/appeals` | แนบ `caseId` และเหตุผลสรุป |

* **Badging & Privacy:** อัปเดต `navigator.setAppBadge(unreadCount)` จาก Server Event; เคารพ Quiet Hours ยกเว้น Security/Compliance Alert; ล้าง Push Subscription & IndexedDB Draft เฉพาะส่วนที่ผูกกับ Session เมื่อ Logout

---

## 4. ขอบเขตการพัฒนาตาม D1–D20 (จุดตรวจเชิงวิศวกรรม)

| รหัส | ข้อกำหนดหลักของ Phase 169 | เกณฑ์ตรวจสอบ (Verification) |
| --- | --- | --- |
| **D1–D4** | แยก 4 ชั้น DDD (`domain/creator`, `application/studio-upload`, `infrastructure/chunk-storage`, `presentation/creator-shell`) ใต้ `(creator)` | ไม่มี Cross-Tenant Import และคง URL ชุดเดียวกับ LINE Mini App |
| **D5 & D7** | **ห้ามคำนวณ Platform Fee / WHT (3%/5%) / CV-PV ฝั่ง Client**; แสดงตัวเลขจาก Ledger Server เท่านั้น; Mask ข้อมูลลูกค้าตาม PDPA บนใบปะหน้าจนกว่าจะเข้าสู่โหมดพิมพ์ที่ได้รับอนุญาต | ตรวจ Response Schema & Network Tab ไม่มีสูตรหักภาษี/ค่าธรรมเนียมใน Bundle JS |
| **D6 & D8** | `StateBoundary` 5 States + `OFFLINE_READY`/`SYNCING`; `NetworkOnly` สำหรับ `/seller/finance`, `/seller/payout`, `/payout-center` | ทดสอบ Offline แล้ว Reload หน้าการเงินต้องไม่แสดงยอดค้างเก่า |
| **D9–D15** | Safe-Area `390px`, Split-Screen `1024px`, Studio `1440px`, Contrast `≥ 4.5:1`, Touch Target `≥ 44px`, Focus Ring `#D4AF37` | ผ่าน Axe/Lighthouse Accessibility & Layout Shift Check |
| **D16–D19** | ทดสอบ Standalone PWA บน iOS Safari/Android Chrome + PDPA Consent สำหรับ Notification & Thermal Label | บันทึก `traceId` ในทุก Error Boundary และ Appeal Submission |
| **D20 (Exit Gate)** | 1. Resumable Upload ผ่าน Mobile/iPad/Desktop (จำลองตัดเน็ตกลางคันแล้ว Resume สำเร็จ)<br>

<br>2. สลับ Tenant แล้ว Draft/Queue ของบริษัทอื่นไม่ปนกัน<br>

<br>3. เบิกจ่ายผ่าน Step-Up Auth + Idempotency 100% | E2E Test Pass ทุกเคส + Zero Cross-Tenant Leak + Audit Log ครบ |

---

## 5. โครงสร้างไฟล์แนะนำสำหรับ AI / ทีมพัฒนา (Next.js 15)

```text
apps/web-portal/src/
  app/(creator)/merchant/page.tsx
  app/(creator)/merchant/studio/page.tsx
  app/(creator)/courses/[id]/builder/page.tsx
  app/(creator)/fulfillment/page.tsx
  app/(creator)/seller/finance/page.tsx
  features/creator-studio/
    domain/        # Types, Policy Guards (No Client Fee/WHT Math)
    application/   # ChunkUploadOrchestrator, TenantSwitchGuard
    infrastructure/# IndexedDbChunkStore, CreatorApiClient (6 Headers)
    presentation/  # CreatorBottomNav, SplitScreenAnnotator, ThermalLabelSheet

```

ต้องการให้ผมต่อ **Phase 170 (Admin HQ PWA App)** หรือเขียนโค้ดแกนของ **`ChunkUploadOrchestrator` + `TenantSwitchGuard`** ของ Phase 169 เลยครับ?