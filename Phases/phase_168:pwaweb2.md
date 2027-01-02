สเปกฉบับสมบูรณ์สำหรับ **Phase 168: Client PWA App (`(client)` — 49 Routes, Storefront, Reader & Offline UX)** ขยายรายละเอียดทางสถาปัตยกรรม, สัญญา API/IndexedDB, UI/Component Tree, State Machine, ระบบแจ้งเตือน, และเกณฑ์การตรวจรับระดับ Production เพื่อให้นักพัฒนาและ AI Coding Agent นำไปสร้างโค้ดได้ทันทีโดยไม่หลุด Guardrail ครับ

---

## 1. สถาปัตยกรรมโฟลเดอร์ (Next.js 15 App Router — 4-Layer DDD)

```text
apps/web-portal/src/
├── app/(client)/
│   ├── layout.tsx                      # TenantShellProvider + ClientAppShell + MiniPlayerHost
│   ├── (entry)/                        # /, /login, /login/success, /auth, /auth/qr-login, /scan-login, /consent, /maintenance
│   ├── (storefront)/                   # /storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview, /resolve
│   ├── (commerce)/                     # /cart, /cart/recover, /checkout, /checkout/address, /checkout/[orderId], /checkout/payment, /checkout/slip-upload, /wallet, /receipt/[orderId]
│   ├── (learning)/                     # /library, /orders, /orders/[id]/tracking, /reader/[productId], /reader/[productId]/social, /preview/[productId], /player/[lessonId], /course/[courseId]/lesson/[lessonId], /quiz/[lessonId], /ai-chat/[productId], /live/[sessionId], /verify/cert/[id]
│   ├── (social)/                       # /profile, /profile/kyc, /affiliate, /gamification, /squads, /squads/[squadId], /support, /dispute, /security/unusual-activity, /tax, /b2b/claim, /gift/send, /gift/claim, /group-buy/[roomId]
│   └── verify/certificate/[certificateNo]/page.tsx
├── domain/client-pwa/
│   ├── schemas/                        # Zod schemas: CartQuote, SlipStatus, ProgressSyncEvent, Entitlement
│   └── constants/                      # CACHE_POLICIES, ROUTE_GROUPS, HR06_TOLERANCE_META
├── application/client-pwa/
│   ├── use-install-prompt.ts           # beforeinstallprompt + standalone detection
│   ├── use-progress-sync.ts            # IndexedDB queue + Background Sync flush
│   └── use-step-up-auth.ts             # WebAuthn / OTP gate orchestration
├── infrastructure/client-pwa/
│   ├── idb-client.ts                   # idb store (progress_queue, preview_pages, ui_prefs)
│   ├── api-client.ts                   # Auto-inject 6 Context Headers + traceId parsing
│   └── push-client.ts                  # VAPID subscription + Badging API bridge
└── presentation/client-pwa/
    ├── ClientAppShell.tsx              # Adaptive Shell (390px / 1024px / 1440px)
    ├── InstallBanner.tsx               # Slim top install prompt (auto-hidden in standalone)
    ├── BottomNavBar.tsx                # Mobile 5-tab bar (safe-area-inset-bottom)
    ├── SlidingWindowCanvasReader.tsx   # N-1, N, N+1 canvas manager + Watermark + <30MB RAM
    ├── StickyMiniVideoPlayer.tsx       # Persistent HLS mini-player across route transitions
    └── StepUpAuthSheet.tsx             # Bottom sheet (Mobile) / Modal (Desktop) for 2FA/WebAuthn

```

---

## 2. สเปก Navigation, เมนู, ปุ่ม และ Responsive Breakpoints

### 2.1 Bottom Navigation Bar (Mobile 390px — 5 ปุ่มหลัก)

| ลำดับ | Label | Route | Icon / Badge | Behavior |
| --- | --- | --- | --- | --- |
| 1 | หน้าแรก | `/` | Home Icon | Scroll-to-top ถ้าอยู่หน้าเดิม, แตะค้างเรียก Quick Filter |
| 2 | หมวดหมู่ | `/catalog` | Grid Icon | เปิดพร้อมตัวกรอง `1P_PLATFORM` / `3P_BRAND` / `3P_CREATOR` |
| 3 | คลังของฉัน | `/library` | BookOpen Icon | แสดงป้าย Dot สี Emerald เมื่อมีรายการปลดล็อกใหม่ |
| 4 | ตะกร้า | `/cart` | ShoppingBag + **Server Badge** | ตัวเลขจาก API เท่านั้น (ห้ามบวก/ลบจำนวนค้างใน Local State โดยไม่ Sync) |
| 5 | โปรไฟล์ | `/profile` | User + `2FA` Indicator | KYC, พอยต์, ใบรับรอง, ตั้งค่าการแจ้งเตือน |

* **Ergonomics:** ความสูง `64px + env(safe-area-inset-bottom)`, Touch Target แต่ละปุ่ม `≥ 48×48px`, แตะแล้วเรียก `navigator.vibrate?.(10)` (ถ้าเบราว์เซอร์รองรับ) และปิดอัตโนมัติในโหมด Reader Fullscreen

### 2.2 Quick Action Buttons & Floating Controls

* **`InstallBanner` (Slim Top Banner):**
* สูง `40px`, แสดงเฉพาะเมื่อ `window.matchMedia('(display-mode: standalone)').matches === false` และผู้ใช้ยังไม่เคยกดปิดใน `7 วัน`
* ปุ่ม **`ติดตั้งแอป`** (Emerald `#10B981`) เรียก `deferredPrompt.prompt()` สำหรับ Android/Desktop หรือเปิด Guide Sheet สำหรับ iOS Safari (`กด Share → เพิ่มไปยังหน้าจอโฮม`)


* **Product Card & PDP Sticky Footer (`/pdp/[slug]`):**
* ปุ่ม **`ทดลองอ่านฟรี`** (Outline Slate → ไป `/preview/[productId]`)
* ปุ่ม **`เพิ่มลงตะกร้า`** (Secondary Gold `#D4AF37` → Disable + Spinner กันกดซ้ำด้วย `X-Idempotency-Key`)
* ปุ่ม **`ซื้อทันที`** (Primary Emerald `#10B981` → ไป `/checkout`)


* **`Verify Bank Account` Control:**
* Desktop (`1440px`): แสดงใน Right Panel (`300px`)
* Tablet (`1024px`): แสดงใน Trust Accordion / Drawer ด้านข้าง
* Mobile (`390px`): แสดงเป็น Bottom Sheet เมื่อแตะ Banner หรือลิงก์ใน `/profile` และ `/checkout/slip-upload`



---

## 3. สเปก App-Like Features เฉพาะกลุ่ม Client

### 3.1 `SlidingWindowCanvasReader` (Offline Preview & `< 30MB` RAM Guard)

1. **Sliding Window Algorithm:** เก็บ `HTMLCanvasElement` / `Blob URL` ใน Memory เฉพาะ **3 หน้า** คือ `currentPage - 1`, `currentPage`, และ `currentPage + 1`
2. **Memory Cleanup:** ทันทีที่เปลี่ยนหน้า ต้องเรียก `URL.revokeObjectURL(url)` กับหน้าที่หลุดออกจาก Window และล้าง `canvas.width = 0; canvas.height = 0` ก่อนคืนให้ GC
3. **PDPA Watermark Layer:** วาด Overlay ทแยงมุมโปร่งแสง (opacity `0.08`) แสดง `userId (masked)` + `email (masked)` + `traceId/timestamp` ลงบน Canvas โดยตรงเพื่อป้องกันการแคปหน้าจอแบบเปล่า
4. **Offline Preview:** แคชเฉพาะหน้า `1..previewLimit` ลง `IndexedDB` (`preview_pages`) แบบกำหนดอายุ `TTL 24 ชม.` และลบอัตโนมัติเมื่อ Logout

### 3.2 `StickyMiniVideoPlayer`

* วาง Provider (`MiniPlayerHost`) ไว้ใน `app/(client)/layout.tsx` เพื่อไม่ให้ Component ถูก Unmount เมื่อเปลี่ยนหน้า
* **Trigger:** เมื่อผู้เรียนกำลังเล่นวิดีโอที่ `/player/[lessonId]` หรือ `/course/[courseId]/lesson/[lessonId]` แล้วกดเปลี่ยนไปหน้า `/`, `/catalog`, `/library` ให้ย่อเป็น Floating Mini Player (`280×158px` มุมล่างขวาบน Desktop / `full-width 64px` เหนือ Bottom Bar บน Mobile)
* **Controls:** Play/Pause, แถบ Progress บาง `2px`, ปุ่มขยายกลับไปหน้าเดิม, ปุ่มปิด (บันทึก timestamp ล่าสุดลง `progress_queue` ทันที)

### 3.3 `StepUpAuthSheet`

* **จุดบังคับใช้:** `/checkout/payment`, `/checkout/slip-upload`, และ `/dispute` (ตอนยกระดับข้อพิพาท)
* **Flow:** ตรวจสอบ Header `X-2FA-Verified` จาก Session → หากไม่ผ่านหรือหมดอายุ (`> 15 นาที`) ให้เปิด Bottom Sheet (Mobile) / Modal (Desktop) ให้เลือกยืนยันด้วย **WebAuthn / Passkey (Biometric)** หรือ **OTP 6 หลัก** → ได้ Token ใหม่แล้วค่อยยิง Mutation เดิมซ้ำพร้อม `X-Idempotency-Key` เดิม

---

## 4. Storage, Caching & Background Sync (`IndexedDB` + Service Worker)

### 4.1 โครงสร้าง `IndexedDB` (`omni-apex-client-v1`)

```ts
// Object Store: progress_queue
interface ProgressSyncRecord {
  id: string;                // uuid
  tenantId: string;
  productId: string;
  lessonId?: string;
  kind: 'EBOOK_PAGE' | 'VIDEO_TIMESTAMP';
  position: number;          // page number or seconds
  idempotencyKey: string;
  createdAt: number;
  retryCount: number;
}

// Object Store: preview_pages
interface PreviewPageRecord {
  key: string;               // `${tenantId}:${productId}:p${pageNo}`
  blob: Blob;
  expiresAt: number;         // Date.now() + 86_400_000
}

```

### 4.2 Service Worker Caching Matrix (Zero Stale Financial Data)

| URL Pattern | Strategy | เหตุผล |
| --- | --- | --- |
| `/_next/static/*`, `/icons/*`, Fonts | `CacheFirst` | โหลดเร็วแบบ Native App |
| `/api/v1/catalog*`, `/pdp/*` | `StaleWhileRevalidate` | แสดงรายการสินค้าได้ทันทีแม้ออฟไลน์ |
| `/api/v1/library*`, `/api/v1/orders*` | `NetworkFirst` (Timeout `3s`) | ดึงข้อมูลล่าสุดก่อน Fallback |
| `/api/v1/cart*`, `/checkout/*`, `/wallet*`, `/receipt/*`, `/api/v1/finance/*` | **`NetworkOnly`** | **ห้ามแคชยอดเงิน ส่วนลด สลิป หรือสถานะเคลียริ่งเด็ดขาด** |

---

## 5. ระบบแจ้งเตือนกลุ่ม Client (Web Push + Badging + Deep Link)

| เหตุการณ์ (Trigger) | Priority / Channel | Payload Key & Deep Link | Action เมื่อแตะ |
| --- | --- | --- | --- |
| สลิปผ่านการตรวจสอบ / ปลดล็อกคลัง | Normal / Web Push + In-App Toast + `setAppBadge` | `type: 'SLIP_APPROVED'`, `url: '/library'` หรือ `'/receipt/[orderId]'` | อัปเดต Badge และเปิดหน้าคลังหรือใบเสร็จ |
| สลิปไม่ผ่าน / ติดเงื่อนไข `HR-06 ±5%` | **High** / Web Push + Top Banner | `type: 'SLIP_ACTION_REQUIRED'`, `url: '/checkout/slip-upload?orderId=...'` | เปิดหน้าอัปโหลดสลิปซ้ำพร้อมแสดงเหตุผลจาก Server |
| Flash Sale / โปรโมชันเริ่มทำงาน | Normal / Web Push (เฉพาะผู้เปิด Consent) | `type: 'FLASH_SALE_START'`, `url: '/flash-sale'` | เปิดหน้าโปรโมชันพร้อม Server-Synced Countdown |
| คอร์สใหม่ / ไลฟ์กำลังเริ่ม | Normal / Web Push + In-App Bell | `type: 'LIVE_STARTING'`, `url: '/live/[sessionId]'` | เข้าสู่หน้า Live (ตรวจ Entitlement Gate ก่อน) |
| แจ้งเตือนอุปกรณ์/IP แปลกปลอม | **Critical** / Web Push + Full-Screen Alert | `type: 'SECURITY_ALERT'`, `url: '/security/unusual-activity'` | เปิดหน้าตรวจสอบอุปกรณ์และปุ่มยกเลิก Session |

---

## 6. ข้อกำหนดเสริมสำหรับ Checkout & Thin Frontend Guardrails

* **แยกกลุ่มสินค้าใน `/cart` และ `/checkout`:** จัดกลุ่มแสดงผลตาม `sellerType` จาก Server (`1P_PLATFORM`, `3P_BRAND`, `3P_CREATOR`) ชัดเจน ห้ามรวมยอดคำนวณส่วนลดหรือค่าส่งเองบน Client
* **Drift Re-quote Guard:** เมื่อผู้ใช้กด `ดำเนินการชำระเงิน` หรือสลับที่อยู่ ให้เรียก API Re-quote ทุกครั้ง หาก `serverTotal !== displayedTotal` ให้บล็อกการจ่ายเงินและแสดง Banner เปรียบเทียบยอดเดิม/ยอดใหม่ให้ผู้ใช้กดยืนยัน
* **Attribution Lock (`/resolve`):** เมื่อเข้ามาผ่านลิงก์แชร์ ให้คงค่า `enroller` / `campaign` ไว้ใน Session โดย **ไม่เขียนทับ `binary_placements`**
* **Logout Cleanup:** เมื่อออกจากระบบหรือสลับ Tenant ต้องรัน `idb.clear()` + `caches.delete(userCaches)` + `pushSubscription.unsubscribe()` + `navigator.clearAppBadge()`

---

## 7. Checklist สำหรับ AI Agent & ทีม QA (Exit Criteria 100/100)

* [ ] **Shared URL & Headers:** ทุก Mutation แนบครบ 6 Context Headers (`X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key`)
* [ ] **5 States (`StateBoundary`):** ทดสอบครบ `LIFF_INIT`, `IDLE`, `LOADING`, `SUCCESS`, `ERROR` (แสดง `traceId` และปุ่ม Retry)
* [ ] **Responsive Check:** ทดสอบ `/`, `/catalog`, `/pdp/[slug]`, `/cart`, `/library`, `/reader/[productId]` ที่ `390px`, `1024px`, `1440px` ไม่มี Horizontal Overflow และ Touch Target `≥ 44px`
* [ ] **Reader Memory Gate:** เปิด E-Book ต่อเนื่อง 50 หน้าใน DevTools Memory Snapshot ต้องมี Canvas/Blob ค้างไม่เกิน 3 หน้า และ **`RAM < 30MB`**
* [ ] **Zero Stale Finance:** ปิดเน็ตใน DevTools แล้วเปิด `/cart` หรือ `/checkout` ต้องแสดง `OFFLINE` Fallback ไม่แสดงตัวเลขยอดเงินเก่าจาก Cache
* [ ] **Step-Up Auth:** เข้า `/checkout/payment`, `/checkout/slip-upload`, `/dispute` ขณะ `X-2FA-Verified: false` ต้องเด้ง `StepUpAuthSheet` ทุกครั้ง

ต้องการให้เขียนโค้ดตั้งต้นของ **`SlidingWindowCanvasReader.tsx`**, **`idb-client.ts`**, หรือ **`sw.ts` (Workbox/Serwist)** ต่อเลยไหมครับ?