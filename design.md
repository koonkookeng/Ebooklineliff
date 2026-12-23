# **design.md — Ebooklineliff Design System (Web App + LINE LIFF / Mini App)**

> **สถานะ:** Design SSOT สำหรับ Phase 166 (`Phases/phase_166:webappdesign.md`)
> **ขอบเขต:** Responsive Web Application + LINE LIFF / LINE Mini App
> **หลักการ:** ได้แรงบันดาลใจจาก pattern ของผลิตภัณฑ์อ่านหนังสือและขายหนังสือระดับโลก
> (Kindle, Apple Books, Kobo, Scribd, Audible, Meb, Amazon Books) แต่ **ไม่คัดลอก**
> โลโก้ ภาพ ฟอนต์ ข้อความ หรือหน้าตาเฉพาะของแบรนด์ใด งานนี้เป็นระบบดีไซน์ของเราเอง
> ที่เลือก pattern ที่พิสูจน์แล้วว่าผู้ใช้เข้าใจได้เร็ว

---

## **0. เอกสารที่เกี่ยวข้อง**

| เอกสาร | บทบาท |
|---|---|
| `Phases/phase_166:webappdesign.md` | เฟสที่นำ design system นี้ไปใช้ |
| `Phases/phase_156:webapplication.md` | Web workspace completion |
| `Phases/phase_157:lineminiapp-native.md` | LINE Mini App native integration |
| `Phases/phase_158:contentdelivery.md` | Reader / Player / Offline |
| `apps/frontend/styles/globals.css` | Token จริงที่ใช้งาน (SSOT ของ CSS) |
| `apps/frontend/styles/safe-area.css` | Safe-area utilities |
| `apps/frontend/platform/domain/capabilities.ts` | Capability flags ที่ UI ใช้ตัดสิน behavior |

---

## **1. Design Principles**

1. **อ่านง่ายก่อนสวย** — เนื้อหา (หนังสือ/บทเรียน) คือพระเอก UI ต้องไม่แย่งสายตา
2. **เบาบน LINE หนักได้บน Web** — shell ตัดสินจาก capability ไม่ใช่จากหน้า
3. **One URL, one page** — mobile และ desktop ใช้ page เดียว ปรับด้วย layout
4. **ทุก state ต้องมีหน้าตา** — INIT / IDLE / LOADING / SUCCESS / ERROR ครบเสมอ
5. **เงินและสิทธิ์ต้องชัด** — ราคา สถานะชำระ สิทธิ์ที่ได้ ต้องอ่านแล้วไม่ต้องเดา
6. **ปลอดภัยโดย default** — PII ถูก mask, ลายน้ำทำงาน, ไม่มีข้อมูลลับใน UI
7. **เร็วคือฟีเจอร์** — skeleton, prefetch, lazy load ตาม budget ไม่ใช่ของแถม

---

## **2. Shell Model & Breakpoints**

### **2.1 สอง Shell, หนึ่ง Core**

| มิติ | LINE LIFF / Mini App | Web App |
|---|---|---|
| Layout | Single-column fluid | Multi-column enterprise grid |
| Navigation | Sticky bottom nav 5 tabs + LINE back | Persistent sidebar + mega menu + breadcrumb |
| Header | LINE native header + dynamic title | Header ของเรา + search + user menu |
| Safe area | `env(safe-area-inset-*)` บังคับ | ปกติ |
| Touch target | ≥ 44px | ≥ 32px + hover/focus |
| Motion | ลดลง | เต็มที่ (เคารพ reduced-motion) |
| RAM budget | 30MB | 512MB |
| JS budget | ≤ 180KB gzip | ≤ 250KB gzip |

### **2.2 Breakpoints**

| Token | ค่า | ใช้กับ |
|---|---|---|
| `--bp-sm` | 480px | มือถือเล็ก |
| `--bp-md` | 768px | มือถือใหญ่ / แท็บเล็ตแนวตั้ง |
| `--bp-lg` | 1024px | แท็บเล็ตแนวนอน / desktop ขนาดเล็ก |
| `--bp-xl` | 1280px | desktop workspace (เริ่ม multi-pane) |
| `--bp-2xl` | 1440px | max content width ของ workspace |

**กฎ:** page เดียวกันเปลี่ยนเฉพาะ layout ที่ breakpoint; ห้ามซ่อนฟีเจอร์หลักเพราะจอเล็ก ให้ย้ายไป bottom sheet หรือ drawer แทน

---

## **3. Design Tokens**

Token ที่มีอยู่แล้วใน `apps/frontend/styles/globals.css` ถูก **ต่อยอด** ไม่สร้างชุดใหม่:

### **3.1 สี (Semantic)**

| Token | ค่าเริ่มต้น | ความหมาย |
|---|---|---|
| `--primary` / `--primary-color` | `#059669` | แบรนด์หลัก, ปุ่มหลัก |
| `--primary-foreground` | `#ffffff` | ข้อความบน primary |
| `--secondary` / `--secondary-color` | `#10b981` | รอง |
| `--accent` / `--accent-color` | `#f59e0b` | เน้น, badge, ราคาลด |
| `--background` | `#ffffff` | พื้นหลัง |
| `--foreground` | `#0f172a` | ข้อความหลัก |
| `--muted-foreground` | `#64748b` | ข้อความรอง |
| `--radius` | `0.5rem` | มุมโค้ง |

### **3.2 สีสถานะ (เพิ่มใหม่)**

| Token | Light | Dark | ใช้กับ |
|---|---|---|---|
| `--success` | `#16a34a` | `#4ade80` | ชำระแล้ว, ผ่าน |
| `--warning` | `#d97706` | `#fbbf24` | รอตรวจ, ใกล้หมด |
| `--danger` | `#dc2626` | `#f87171` | ผิดพลาด, ยกเลิก |
| `--info` | `#0284c7` | `#38bdf8` | ข้อมูล, กำลังโหลด |
| `--surface` | `#ffffff` | `#0b1220` | การ์ด/ชีต |
| `--surface-muted` | `#f8fafc` | `#111827` | พื้นรอง |
| `--border` | `#e2e8f0` | `#1e293b` | เส้นขอบ |

**Contrast rule:** ข้อความหลักต้อง ≥ 4.5:1 และข้อความใหญ่ ≥ 3:1 ทุกคู่สี; tenant theme ที่ contrast ต่ำต้องถูกปฏิเสธหรือปรับอัตโนมัติ

### **3.3 Typography**

| Token | ค่า | ใช้กับ |
|---|---|---|
| `--font-tenant` | `'Prompt', sans-serif` | ฟอนต์หลักของ tenant |
| `--font-reading` | `'Sarabun', 'Noto Serif', serif` | เนื้อหาหนังสือ
| `--font-mono` | `ui-monospace, monospace` | ตัวเลข, ราคา, code |
| `--text-xs` … `--text-4xl` | scale 12/14/16/18/20/24/30/36 | ตามระดับ |

**Scale:** 12 / 14 / 16 (base) / 18 / 20 / 24 / 30 / 36; line-height 1.5 สำหรับเนื้อหา 1.25 สำหรับ heading

### **3.4 Spacing / Radius / Elevation / Z-Index**

| หมวด | Scale |
|---|---|
| Spacing | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 |
| Radius | `--radius-sm` 4px, `--radius` 8px, `--radius-lg` 16px, `--radius-full` 9999px |
| Elevation | `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl` |
| Z-index | content 0, sticky 10, header 20, bottom-nav 30, sheet 40, modal 50, toast 60, watermark 70 |

### **3.5 Motion**

| Token | ค่า | ใช้กับ |
|---|---|---|
| `--motion-fast` | 120ms | hover, press |
| `--motion-base` | 200ms | sheet, tab |
| `--motion-slow` | 320ms | page transition |

**Reduced motion:** `@media (prefers-reduced-motion: reduce)` ปิด transform/parallax ทั้งหมด

### **3.6 Safe Area**

ใช้ `--sat`, `--sar`, `--sab`, `--sal` จาก `styles/safe-area.css` และ utility `.pt-safe`, `.pb-safe`, `.px-safe`, `.safe-bottom-bar`

### **3.7 Memory / Performance Tokens**

| Token | LIFF | Web |
|---|---|---|
| `--ram-budget-mb` | 30 | 512 |
| `--initial-js-kb` | 180 | 250 |
| `--image-max-width` | 2x ของ viewport | ตาม container |
| `--skeleton-min-ms` | 150 | 150 |

---

## **4. Layout System**

### **4.1 LIFF / Mobile**

```
┌─────────────────────────────┐
│ LINE native header (title)  │
├─────────────────────────────┤
│ Page header (logo/actions)  │
│ Content (single column)     │
│                             │
│ Sticky CTA (ถ้ามี)           │
├─────────────────────────────┤
│ Bottom nav: 5 tabs          │
└─────────────────────────────┘
   + safe-area top/bottom
```

* Bottom nav 5 tabs: `หน้าแรก` / `คลังของฉัน` / `สแกน/สร้าง` / `ข่าวสาร` / `โปรไฟล์`
* หน้าเนื้อหาแบบ reader/player ซ่อน bottom nav เพื่อคืนพื้นที่
* ทุกหน้าใช้ `min-height: 100dvh` (ไม่ใช้ `100vh`)

### **4.2 Web Desktop**

```
┌───────────────────────────────────────────────────────────┐
│ Header: logo | mega menu | predictive search | user menu   │
├──────────┬────────────────────────────────────────────────┤
│ Sidebar  │ Breadcrumb                                     │
│ 280px    │ Page content (max 1440px)                      │
│          │  ┌──────────────────────┬───────────────────┐  │
│          │  │ Primary pane         │ Secondary pane    │  │
│          │  └──────────────────────┴───────────────────┘  │
└──────────┴────────────────────────────────────────────────┘
```

* Sidebar collapse ได้ที่ `< 1280px`
* Multi-pane เฉพาะเมื่อ `canUseMultiPane`
* ตารางข้อมูลต้อง virtualize ที่ 1,000+ rows

---

## **5. Core Component Library**

### **5.1 Primitives**

| Component | Variants | State |
|---|---|---|
| `Button` | primary, secondary, ghost, danger, outline | default/hover/active/disabled/loading |
| `IconButton` | sm, md, lg | + `aria-label` บังคับ |
| `Input` | text, search, password, number | default/focus/error/disabled |
| `Textarea` | — | counter, error |
| `Select` | native บน LIFF, custom บน Web | — |
| `Checkbox` / `Radio` / `Switch` | — | checked/disabled/error |
| `Badge` | neutral, success, warning, danger, brand | sm/md |
| `Avatar` | image, initials | sm/md/lg |
| `Tooltip` | Web เท่านั้น | hover/focus |
| `Toast` | info, success, warning, error | auto-dismiss 4s + ปุ่มปิด |
| `Skeleton` | text, card, table, chart | shimmer เฉพาะเมื่อไม่ reduced-motion |
| `EmptyState` | — | icon + title + description + action |
| `ErrorState` | inline, full-page | retry + support link |
| `Tabs` | underline, pill | scrollable บน LIFF |
| `Chip` | filter, removable | selected |
| `Accordion` | — | single/multiple |
| `BottomSheet` | LIFF | snap points 50/90% |
| `Drawer` | Web (right) | focus trap |
| `Modal` | centered | focus trap + Esc |
| `Stepper` | horizontal, vertical | — |
| `Pagination` | Web | — |

### **5.2 Domain Components**

| Component | ใช้ที่ | หมายเหตุ |
|---|---|---|
| `ProductCard` | A1, A2 | ปก 3:4, ชื่อ 2 บรรทัด, ราคา, badge ประเภท |
| `PriceTag` | ทุกที่ | รองรับราคาลด + ราคาเต็มขีดฆ่า + สกุลเงิน |
| `RatingStars` | A2, A3 | แสดงจำนวนรีวิว |
| `ProductTypeBadge` | A1–A3 | Physical / E-Book / Course / Bundle |
| `QuickBuyDrawer` | A2 | เลือกปก/ของแถม |
| `FormatTabs` | A3 | Physical / E-Book / Course |
| `StickyCtaBar` | A3, A4 | ราคา + ปุ่ม |
| `PromptPayQr` | A4 | QR + countdown + refresh |
| `SlipUploader` | A4 | photo picker / drag-drop / ตรวจไฟล์
| `CartLineItem` | A1, A4 | digital vs physical
| `OrderStatusTimeline` | A7 | stepper พัสดุ
| `StreakCalendar` | A8 | เช็กอิน
| `AffiliateLinkBox` | A9 | copy + share
| `ReaderToolbar` | A5 | top bar + bottom sheet
| `ReaderWatermarkLayer` | A5 | foreground canvas
| `HlsPlayerControls` | A6 | play/quality/speed/watermark
| `QuizSheet` | A6 | ปรนัย + feedback
| `LessonPlaylist` | A6 | scrollable

### **5.3 Component Contract (ทุกตัวต้องมี)**

1. รับ `className` และ `data-testid`
2. รองรับ disabled/loading
3. ผ่าน keyboard และ screen reader
4. ไม่มี `any` ใน props
5. ไม่เช็ค `navigator.userAgent` / `window.liff` เอง — ใช้ capability prop

---

## **6. Page Patterns (A1–A9)**

### **A1: Home / Dynamic Storefront Discovery**
* **LIFF:** header logo + scan + notification; hero carousel (snap, 60fps); quick action grid 4×2; sticky bottom nav
* **Web:** mega menu; predictive search (debounce 200ms, แสดงรูป); featured rows; footer
* **States:** skeleton rows ระหว่างโหลด; error แสดง retry ทั้งหน้า; empty แสดง CTA ไป catalog
* **Data:** `storefront.schema.ts`, `catalog.zod.ts`

### **A2: Product Catalog & Search**
* Filter panel: type, price range, rating, category tree
* LIFF: filter เป็น bottom sheet; Web: sticky left filter rail
* Grid: 2 คอลัมน์ LIFF / 4–6 Web; toggle grid/list บน Web
* Quick buy drawer
* **States:** loading skeleton grid, no-result พร้อมล้างตัวกรอง

### **A3: Universal PDP**
* Tab: Physical / E-Book / Course
* Gallery + title + rating + price + stock
* E-Book → Read Sample (10 หน้าแรก), Course → Preview Video
* Sticky CTA bar: add to cart / buy now
* **Security:** preview ต้องไม่ส่ง content เต็ม

### **A4: Checkout & PromptPay**
* Address → summary (digital แยก physical) → coupon/points → payment
* QR + countdown 15 นาที + refresh
* Slip upload → verifying → success (tick เขียว) / needs-review / error
* **States:** ต้องไม่แสดง success ก่อน server ยืนยัน

### **A5: E-Book Reader**
* Full-bleed canvas; top bar (back, title, chapter, bookmark, settings)
* Bottom sheet: slider, TOC, settings (brightness, dark, font)
* Foreground watermark: ชื่อ, user hash, timestamp, เคลื่อนที่ช้าๆ
* Memory: sliding window `[N-1, N, N+1]`; เปลี่ยนหน้า → revoke N-2
* Gesture map: LIFF tap/swipe; Web ←/→, Space, +/−, Esc

### **A6: HLS Course Player**
* Web: 70/30 split (player / playlist + quiz)
* LIFF: 16:9 fixed top + tabs (เนื้อหา, PDF, แบบทดสอบ, ถาม-ตอบ)
* Controls: quality, speed 0.5–2.0, resume toast, watermark
* Quiz: หยุดวิดีโอจนตอบ, feedback ทันที, ปลดล็อกบทถัดไป

### **A7: Orders & Entitlements**
* Tabs: ทั้งหมด / รอชำระ / กำลังจัดส่ง / สำเร็จ / ยกเลิก-คืนเงิน
* Detail modal: shipment stepper + copy tracking; digital quick access (อ่านเลย/เรียนเลย)
* **States:** empty per tab, error per order, partial data

### **A8: Profile & Gamification**
* Level badge, streak counter, daily check-in calendar
* Connect LINE account (name/avatar), link email/password
* Wallet summary + reward points
* **States:** already-checked-in, cooldown, error

### **A9: Affiliate Dashboard**
* Overview: commission, pending, clicks, conversions
* Link generator + LINE Flex share
* Withdrawal: amount, bank account, WHT 3% preview, submit
* **States:** not-verified KYC, insufficient balance, pending payout

---

## **7. Reader & Player Visual Specs**

### **7.1 Reader**
| Element | Spec |
|---|---|
| Canvas | full width, preserve aspect ratio, devicePixelRatio capped |
| Watermark | opacity 0.08–0.15, rotated −20°, เคลื่อนที่ทุก 15s |
| Toolbar | auto-hide 3s หลังแตะ, แสดงเมื่อแตะกลางจอ |
| Slider | thumb ใหญ่ ≥ 44px บน LIFF |
| Dark mode | พื้นหลัง `#0b1220`, ข้อความ `#e2e8f0` |
| Brightness | overlay div ลดแสง ไม่แตะ canvas pixel |

### **7.2 Player**
| Element | Spec |
|---|---|
| Aspect | 16:9, object-fit contain |
| Controls | แสดงเมื่อ hover/แตะ, auto-hide 3s |
| Quality | auto → เรียง 1080/720/480/360 |
| Speed | 0.5, 0.75, 1.0, 1.25, 1.5, 2.0 |
| Watermark | ชื่อ + hash, foreground layer |
| Quiz | หยุด playback, overlay sheet, ปิดไม่ได้จนตอบ |

---

## **8. Multi-Tenant Theming**

* Middleware ส่ง header `x-primary-color`, `x-brand-name`, `x-liff-id` และ cookie `tenant-theme`
* Root container ฉีด CSS variables: `--primary-color`, `--accent-color`, `--font-tenant`, `--brand-logo-url`
* `DynamicCompanyThemeProvider` โหลด theme จาก `/api/v1/tenant/company-theme`
* **Contrast guard:** ถ้า tenant color ชนกับ foreground ให้ปรับ lightness อัตโนมัติ
* **Fallback:** ถ้าโหลด theme ไม่ได้ ใช้ค่า default ของ `styles/globals.css`
* ห้าม hardcode สีแบรนด์ใน component; ใช้ token เท่านั้น

---

## **9. Accessibility, i18n & Motion**

* WCAG 2.1 AA: contrast, focus visible, label, error text, target size
* Focus trap ใน modal/drawer/sheet; คืน focus เมื่อปิด
* ภาษาไทยเป็นหลัก, อังกฤษเป็น fallback; ห้าม concatenate ประโยคจากชิ้นส่วน
* รองรับ `prefers-reduced-motion`, `prefers-color-scheme`
* รูปทั้งหมดมี `alt` (หรือ `alt=""` เมื่อ decorative)
* วิดีโอมี captions ถ้ามีคำบรรยาย

---

## **10. Content & Microcopy**

| บริบท | โทน |
|---|---|
| ปุ่มหลัก | กริยาสั้นชัด: `ซื้อทันที`, `หยิบใส่ตะกร้า`, `อ่านต่อ` |
| Error | บอกสาเหตุ + ทางแก้ + ปุ่ม retry |
| Empty | ชวนทำสิ่งถัดไป ไม่ตำหนิผู้ใช้ |
| Money | ทศนิยม 2 ตำแหน่ง, คั่นหลักพัน, `฿` |
| Status | ใช้คำเดียวทั้งระบบ: `รอชำระ`, `กำลังตรวจสอบ`, `สำเร็จ`, `ยกเลิก` |

---

## **11. Performance Budgets ที่ดีไซน์ต้องเคารพ**

| Metric | LIFF | Web |
|---|---|---|
| Initial JS (gzip) | ≤ 180KB | ≤ 250KB |
| LCP | ≤ 2.5s | ≤ 2.5s |
| Reader page load | ≤ 800ms | ≤ 800ms |
| Video start | ≤ 1.5s | ≤ 1.5s |
| RAM | ≤ 30MB | ≤ 512MB |
| รูป first view | lazy + responsive | lazy + responsive |

**Design rules:** ใช้ SVG icon (ไม่ใช้ภาพใหญ่), skeleton แทน spinner, ไม่มี animation ที่ trigger layout, พรีโหลดเฉพาะ above-the-fold

---

## **12. Handoff & Naming**

* **Figma → CSS:** token ชื่อตรงกัน (`color/primary` → `--primary`)
* **Component API:** `Button({ variant, size, loading })`
* **Test ID:** `data-testid="{page}-{component}-{element}"` เช่น `pdp-buy-cta`
* **State names:** ใช้ `LIFF_INIT | IDLE | LOADING | SUCCESS | ERROR` ตรงกันทุกหน้า
* ทุก component ใหม่ต้องมี story/example และ a11y note

---

## **13. Do & Don't**

**Do**
* ใช้ token เดิมก่อนเพิ่มใหม่
* แสดงราคาและสิทธิ์ที่ได้ชัดเจนก่อนจ่าย
* ให้ mobile เป็น bottom sheet และ desktop เป็น panel
* ทดสอบจอ 320px และ 1440px

**Don't**
* ห้ามคัดลอกโลโก้/ภาพ/ข้อความจากแบรนด์อื่น
* ห้ามใช้ `100vh` บน LIFF
* ห้ามซ่อนปุ่มหลักด้วย hover-only
* ห้าม hardcode สีแบรนด์
* ห้ามแสดงข้อมูล PII เต็มโดยไม่มีสิทธิ์
* ห้ามใช้ animation หนักบน LINE WebView

---

## **14. Visual QA Checklist**

- [ ] 320 / 375 / 768 / 1024 / 1280 / 1440 px
- [ ] Light / Dark / Tenant theme
- [ ] 5 states ครบทุกหน้า
- [ ] Safe-area บน iOS notch + Android
- [ ] Keyboard อย่างเดียวใช้งานได้ (Web)
- [ ] Screen reader: ชื่อปุ่ม ฟอร์ม ข้อความ error
- [ ] Contrast ผ่าน AA
- [ ] ไม่มี layout shift จากรูป/ฟอนต์
- [ ] ราคาและสถานะตรงกับ server
- [ ] ไม่มี LIFF SDK ในหน้า Web

---

## **15. Visual Reference Map (pattern-inspired)**

| Pattern | แรงบันดาลใจ | สิ่งที่เรานำมา | สิ่งที่เราไม่ทำ |
|---|---|---|---|
| Book-first hero | Kindle / Apple Books | เน้นปกหนังสือและ CTA อ่าน | ไม่คัดลอก shelving UI |
| Sample reading | Amazon Look Inside / Kobo | 10 หน้าแรกฟรีก่อนซื้อ | ไม่คัดลอกหน้าการอ่าน |
| Reader minimalism | Apple Books / Kindle | toolbar ซ่อนได้, โหมดมืด | ไม่คัดลอก animation หรือ font |
| Storefront discovery | Meb / Shopee Books | หมวดหมู่ + โปรโมชัน + ค้นหา | ไม่คัดลอกการ์ด/สี |
| Course learning | Coursera / Udemy | curriculum tree + resume | ไม่คัดลอก player UI |
| Social proof | Goodreads / Kobo | rating + รีวิว | ไม่คัดลอก layout รีวิว |
| Kids-friendly reading settings | Kobo / Apple Books | font size, brightness | ไม่คัดลอก icon set |

> ทุก asset (logo, icon, illustration, ฟอนต์ที่ bundled) ต้องเป็นของเราเองหรือมี license ชัดเจน

---

## **16. Design → Code Mapping**

| Design artifact | Code path |
|---|---|
| Tokens | `apps/frontend/styles/globals.css` |
| Safe area | `apps/frontend/styles/safe-area.css` |
| Theme injection | `apps/frontend/components/theme/DynamicThemeProvider.tsx` |
| Reading theme | `apps/frontend/providers/theme-provider.tsx` |
| Shells | `apps/frontend/platform/presentation/liff-shell.tsx`, `web-shell.tsx` |
| Storefront | `apps/frontend/components/storefront/StorefrontHome.tsx` |
| Search | `apps/frontend/components/search/predictive-search-bar.tsx` |
| PDP | `apps/frontend/components/pdp/ProductDetailPage.tsx` |
| Checkout | `apps/frontend/components/checkout/*` |
| Reader | `apps/frontend/components/reader/*` |
| Player | `apps/frontend/components/player/*` |
| Orders | `apps/frontend/components/orders/OrderList.tsx` |
| Gamification | `apps/frontend/components/gamification/*` |
| Affiliate | `apps/frontend/components/affiliate/AffiliateDashboard.tsx` |

---

## **17. สรุป**

design.md นี้เป็นสัญญาการออกแบบเดียวที่ทั้ง LIFF และ Web ใช้: token ชุดเดียว, component ชุดเดียว, layout ปรับตาม shell, และทุกหน้าจอมี state ครบ 5 แบบ การออกแบบเลือก pattern จากแพลตฟอร์มระดับโลกเฉพาะส่วนที่ผู้ใช้เข้าใจอยู่แล้ว แต่สร้างหน้าตาและ asset ของเราเองทั้งหมด
