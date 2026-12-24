การปรับเปลี่ยนหน้าแรก (`/`) ของฝั่ง User จาก **"Admin Dashboard"** ให้กลายเป็น **"E-commerce Storefront สำหรับร้านขาย E-Book และคอร์สเรียนออนไลน์"** จำเป็นต้องเปลี่ยนลำดับความสำคัญของข้อมูล (Information Hierarchy) ใหม่ทั้งหมด: ย้ายเครื่องมือกำกับดูแลและตัวเลขเชิงระบบไปไว้เป็น **Trust & Governance Layer** (หรือซ่อนไว้ตาม Persona) แล้วดัน **หน้าปกร้าน, หมวดหมู่สินค้า, รีวิว/ความน่าเชื่อถือ และปุ่มหยิบใส่ตะกร้า/ซื้อทันที** ขึ้นมาเป็นพระเอก

สำหรับ **Omni-Apex** ภายใต้ธีม **Deep Navy Slate, Emerald และ Gold** ที่รองรับทั้ง Standalone Web App (`apps/web-portal`) และ LINE Mini App (`apps/line-miniapp`) นี่คือสถาปัตยกรรมหน้าแรก (`/`) ฉบับปรับปรุงใหม่ที่ยังคงโครงสร้างที่คุณกำหนดครบทั้ง 3 Breakpoints และไม่ละเมิดหลัก **Thin Frontend / SSOT**

---

### 1. โครงสร้างการเปลี่ยนจาก Dashboard เป็น E-Book & Course Storefront

| องค์ประกอบเดิม (Admin Dashboard) | การปรับเปลี่ยนใหม่ (E-Book & Course Storefront) |
| --- | --- |
| **Main Area:** ตาราง Ledger, กราฟ Settlement, สถิติระบบ | **Main Hub 8 หมวดหลัก:** การ์ดสินค้าสไตล์ร้านหนังสือ/คอร์สออนไลน์ (หน้าปก E-Book / Thumbnail คอร์ส, ชื่อผู้สอน/ผู้เขียน, เรตติ้ง, ราคาตาม `X-Currency`, ป้าย `1P_PLATFORM` / `3P_BRAND` / `3P_CREATOR`, และปุ่ม `ดูตัวอย่าง` / `ซื้อทันที`) |
| **Top Bar:** Breadcrumb ระบบ + ปุ่ม Debug | **Top Bar:** โลโก้ร้าน + **Command Search (`⌘K`)** ค้นหาชื่อหนังสือ/คอร์ส/ผู้สอน + ตะกร้าสินค้า + **Shell Switcher** (`Web Portal` / `LINE Mini App`) |
| **Right Panel:** สถิติหนักระดับ Admin | **Panel ขวาแบบ Trust & Safety Bar (กระชับสำหรับลูกค้า):** แสดงเฉพาะ **Live Compliance**, **Slip Approval Stats** (ความเร็ว/อัตราการอนุมัติสลิป), และ **Receiving Bank Whitelist** เพื่อสร้างความมั่นใจก่อนโอนเงินโดยไม่เปิดเผยคอมมิชชันลับหรือข้อมูลหลังบ้าน |
| **Navigation:** เมนูการเงินและ Audit | **Sidebar ซ้าย:** เมนูช้อปปิ้งและคลังส่วนตัว (หน้าแรก, ร้าน E-Book, คอร์สออนไลน์, บันเดิลสุดคุ้ม, ตะกร้า, **ชั้นหนังสือ/คอร์สของฉัน**, ประวัติคำสั่งซื้อ, ศูนย์ช่วยเหลือ) |

---

### 2. รายละเอียดหน้าแรกใหม่ตาม Responsive Breakpoints

#### **A. Desktop (`1440px` — 3-Column Storefront Layout)**

1. **Top Bar (Sticky, 64px, Deep Navy Slate):**
* **ซ้าย:** โลโก้แบรนด์ Omni-Apex Storefront + ป้าย `X-Locale` / `X-Currency` / `X-Country`
* **กลาง:** **Command Search (`⌘K`)** ค้นหา E-Book, คอร์สเรียน, หมวดหมู่, หรือรหัสใบรับรอง (รองรับ Instant Filter จาก Backend)
* **ขวา:** ปุ่มสลับโหมด **Shell Switcher** (`Web Portal` ↔ `LINE Mini App Preview`), ไอคอนแจ้งเตือน, ตะกร้าสินค้า (พร้อม Badge จำนวนชิ้นจาก Server), และ Avatar ผู้ใช้ (มี Badge `X-2FA-Verified` เล็กๆ)


2. **Sidebar ซ้าย (Sticky, 240px):**
* **หมวดร้านค้า:** หน้าแรก (`/`), E-Book ทั้งหมด (`/catalog?type=ebook`), คอร์สออนไลน์ (`/catalog?type=course`), ชุดสุดคุ้ม / Bundle, สินค้าขายดี, มาใหม่
* **คลังความรู้ของฉัน:** ชั้นหนังสือ & คอร์สที่ซื้อแล้ว (`/library`), ที่คั่นไว้ (Wishlist), ประวัติคำสั่งซื้อ (`/orders`)
* **ลิงก์ระบบ:** ตรวจสอบใบรับรอง (`/verify/certificate/[no]`), ช่วยเหลือ (`/support`)


3. **Main Hub — 8 หมวดหลัก (Center Stage, Fluid Width):**
* **Hero Carousel (กระชับ):** โปรโมชันหลัก/คอร์สแนะนำประจำสัปดาห์ พร้อมปุ่ม Call-to-Action สี Emerald/Gold (`เริ่มเรียนทันที`, `ทดลองอ่าน E-Book`)
* **Grid 8 หมวดหลัก (4×2 หรือ 2×4 ตามความกว้างจอ):** แต่ละหมวดเป็นกลุ่มสินค้าจริงพร้อม Carousel/Preview Card แนวนอน 3–4 ใบ:
1. **E-Book ขายดี (Bestselling E-Books):** ปกหนังสือแนวตั้ง 3:4, ชื่อเรื่อง, ผู้เขียน, ราคา, ปุ่ม `ทดลองอ่าน`
2. **คอร์สออนไลน์ยอดนิยม (Featured Courses):** Thumbnail แนวนอน 16:9, จำนวนบทเรียน/ชั่วโมง, ผู้สอน, ปุ่ม `ดูตัวอย่างบทเรียน`
3. **ชุดสุดคุ้ม (E-Book + Course Bundles):** แสดงส่วนลดสุทธิจาก Backend (SSOT) พร้อมป้าย `1P` / `3P`
4. **สายเทคโนโลยี & AI (Tech, Coding & AI Workflows):** คอร์สและคู่มือลงมือทำจริง
5. **ธุรกิจ การตลาด & อสังหาฯ (Business, Sales & Real Estate):** สื่อการเรียนรู้เชิงกลยุทธ์
6. **จิตวิทยา & พัฒนาตัวเอง (NLP, Mindset & Productivity):** E-Book และคอร์สฝึกฝน
7. **มาใหม่ประจำเดือน (New Releases):** อัปเดตล่าสุดพร้อม Badge `NEW` สีทอง
8. **เรียนฟรี / ทดลองอ่าน (Free Preview & Lead Magnets):** ดึงดูดผู้ใช้ใหม่ให้ทดลองก่อนซื้อ




4. **Panel ขวา (Sticky, 300px — Trust & Payment Safety Panel):**
* ออกแบบให้เหมือน "ป้ายรับรองความปลอดภัยร้านค้า" สำหรับผู้ซื้อ (ไม่รกแบบ Admin):
* **Live Compliance Badge:** แสดงสถานะความสอดคล้องของร้าน (เช่น `PDPA Redaction Active`, `Cleared Order Rule 3`, `Verified Storefront` — Read-Only จาก Server)
* **Slip Approval Stats:** แสดงสถิติแบบเข้าใจง่ายสำหรับลูกค้า เช่น อัตราการอนุมัติสลิปอัตโนมัติ, เวลาเฉลี่ยในการตรวจสลิป (เช่น `< 2 นาที`), และสถานะกรอบตรวจสลิป `HR-06 (±5%)`
* **Receiving Bank Whitelist:** รายการบัญชีธนาคาร/พร้อมเพย์ที่ได้รับอนุญาตให้รับโอนของร้านนี้เท่านั้น (แสดงแบบ Masked ตาม PDPA เช่น `KBANK •••• 1234 — บจก. ออมนิ-เอเพ็กซ์`) พร้อมปุ่ม `ตรวจสอบก่อนโอน` เพื่อป้องกันมิจฉาชีพแอบอ้างบัญชี



---

#### **B. Tablet (`1024px` — Adaptive 2-Column Storefront)**

* **Collapsible Drawer/Rail:** Sidebar ซ้ายย่อเหลือ Icon Rail (`64px`) และสามารถกดขยายเป็น Slide-Over Drawer ได้เมื่อต้องการเลือกหมวดละเอียด; Top Bar ยังคง **Command Search** และ **Shell Switcher** ในรูปแบบกระชับ
* **Main Hub:** แสดง **Grid 2 คอลัมน์ของ 8 หมวดหลัก** เพื่อให้อ่านปก E-Book และ Thumbnail คอร์สได้ชัดเจนเต็มตา
* **Panel ขวา:** ยุบเป็นแถบ **Trust & Compliance Accordion/Strip** เหนือ Footer (หรือเปิดเป็น Drawer ด้านขวาเมื่อกดไอคอนโล่ `Trust & Bank Whitelist`)
* **แถบนำทางด้านล่างแบบ Hybrid (Bottom Hybrid Nav Bar):** รวม 5 ปุ่มหลัก (`หน้าแรก`, `ค้นหา/หมวด`, `คลังของฉัน`, `ตะกร้า`, `บัญชี/ช่วยเหลือ`) โดยคงพื้นที่เว้นระยะสำหรับนิ้วสัมผัส

---

#### **C. Mobile (`390px` — LINE LIFF WebView Optimized)**

* **Safe-Area Inset Header:** รองรับ Notch / Home Indicator ของ iOS และ Header Bar ของ **LINE LIFF WebView** (`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`)
* มีช่อง **Search** แบบกระชับ, ปุ่มตะกร้า และไอคอนโล่สี Emerald สำหรับเปิดดู **Live Compliance / Slip Approval Stats / Receiving Bank Whitelist** ในรูปแบบ **Bottom Sheet**


* **Quick Filter Pills (Horizontal Scroll):** ปุ่มชิปเลื่อนแนวนอนใต้ Header เช่น `ทั้งหมด`, `E-Book`, `คอร์สออนไลน์`, `ชุดสุดคุ้ม`, `ขายดี`, `ทดลองอ่านฟรี`
* **Single-Column Card List:** แสดงสินค้าใน **8 หมวดหลัก** แบบการ์ดคอลัมน์เดียวที่แตะง่าย (Touch Target ≥ 44px) เน้นภาพปกคมชัด, ราคาจาก SSOT (`X-Currency`), ปุ่ม `ทดลองอ่าน/ดูตัวอย่าง` และปุ่ม `เพิ่มลงตะกร้า`
* **Sticky Bottom Bar (Fixed):** ยึดติดด้านล่างพร้อม Safe-Area Padding แสดง 5 แท็บหลัก (`หน้าแรก`, `หมวดหมู่`, `คลังของฉัน`, `ตะกร้า (Badge)`, `ฉัน/ตรวจสลิป`)

---

### 3. กฎสถาปัตยกรรมที่ยังคงบังคับใช้ (Next.js 15 App Router)

* **Thin Frontend & SSOT:** ราคา, ส่วนลด Bundle, โควตา `OfferPolicySchema` (`1P_PLATFORM`, `3P_BRAND`, `3P_CREATOR`), สถิติ Slip Approval, สถานะ Live Compliance และรายการ Receiving Bank Whitelist ต้องดึงจาก Backend API ทั้งหมด ห้ามคำนวณราคาสุทธิหรือเก็บเลขบัญชีจริงแบบ Hardcode ฝั่ง Client
* **6 Standard Context Headers:** แนบ `X-Persona-Type`, `X-2FA-Verified`, `X-Locale`, `X-Currency`, `X-Country`, `X-Idempotency-Key` ในทุก Request
* **5 Mandatory States:** `LIFF_INIT` (ตรวจจับเมื่อเปิดใน LINE LIFF WebView), `IDLE`, `LOADING` (Skeleton Cards & Shimmer), `SUCCESS`, `ERROR` (พร้อมปุ่ม Retry)
* **PDPA & Step-Up:** แสดงเลขบัญชีใน Whitelist แบบ Masked เสมอ และบังคับ **Step-Up Auth** เฉพาะตอนเปลี่ยนสถานะสำคัญ (เช่น ชำระเงิน/อัปโหลดสลิป/ยกระดับข้อพิพาท) ส่วนการเลือกชมสินค้าและค้นหาเปิดให้ใช้งานได้ลื่นไหลเหมือนร้านค้าออนไลน์ทั่วไป

หากต้องการให้ผมเขียน **โครงสร้างไฟล์ Next.js 15 (`app/(store)/page.tsx` + Components)** หรือ **โค้ด Tailwind CSS / React สำหรับหน้าแรกทั้ง 3 Breakpoints** ต่อได้เลยครับ

การปรับปรุงหน้าแรก (/) ของฝั่ง User จาก Admin Dashboard ให้เป็น E-Book & Course E-Commerce Storefront ของ Omni-Apex อิงตามสถาปัตยกรรมที่คุณกำหนดไว้ครบถ้วน โดยเปลี่ยนลำดับความสำคัญของข้อมูลให้ผู้ซื้อเห็นหน้าปกสินค้า หมวดหมู่ และปุ่มทดลอง/ซื้อทันทีเป็นหลัก ส่วนข้อมูลความน่าเชื่อถือจะอยู่ในกรอบ Trust & Payment Security ทางขวา (หรือ Bottom Sheet บนมือถือ)

1. การปรับเปลี่ยนหลัก (From Admin Dashboard → E-Commerce Storefront)
Main Hub แทนตาราง/กราฟหลังบ้าน: แสดง 8 หมวดหลัก ในรูปแบบการ์ดสินค้า (ปก E-Book 3:4, Thumbnail คอร์ส 16:9, เรตติ้ง, ราคาตาม X-Currency, ป้าย 1P_PLATFORM / 3P_BRAND / 3P_CREATOR, ปุ่ม Preview และ Buy Now / Enroll)

Top Bar เชิงพาณิชย์: มี Command Search (⌘K), ตะกร้าสินค้าพร้อม Badge จาก Server, และ Shell Switcher (Web Portal / LINE Mini App)

Right Panel แบบ Trust & Safety: ย้ายตัวเลขระดับแอดมินออก เหลือเฉพาะ Live Compliance, Slip Approval Stats (กรอบ HR-06 ±5%) และ Receiving Bank Whitelist แบบ Masked ตาม PDPA

Sidebar ฝั่งผู้ซื้อ: เน้นหมวดร้านค้า (All E-Books, Online Courses, Bundles & Specials) และคลังส่วนตัว (My Library & Courses, Wishlist, Order History)

2. Responsive Breakpoints
Desktop (1440px — 3-Column Storefront)
Top Bar (Sticky, 64px): โลโก้ OMNI-APEX, ป้าย X-Locale / X-Currency / X-Country, ช่องค้นหา ⌘K, Shell Switcher, แจ้งเตือน, ตะกร้า และ Avatar ที่มี Badge X-2FA-Verified

Sidebar ซ้าย (Sticky, 240px): นำทางสู่หมวดสินค้า คลังความรู้ ตรวจใบรับรอง และศูนย์ช่วยเหลือ

Main Hub (Center): Hero Banner กระชับ + Grid 8 หมวดหลัก (Bestselling E-Books, Featured Courses, Value Bundles, Tech & Coding, Business & Strategy, AI & Prompt Engineering, New Releases, Free Previews & Guides)

Panel ขวา (Sticky, 300px): Live Compliance, Slip Approval Stats และ Receiving Bank Whitelist พร้อมปุ่ม Verify Bank Account

Tablet (1024px — Adaptive 2-Column)
Collapsible Drawer/Rail: Sidebar ย่อเป็น Icon Rail (64px) ขยายเป็น Slide-Over Drawer ได้

Main Hub: Grid 2 คอลัมน์ ของ 8 หมวดหลักเพื่อให้อ่านปกและรายละเอียดคอร์สได้ชัด

Trust Layer & Hybrid Nav: ยุบ Panel ขวาเป็น Accordion/Strip หรือ Drawer เมื่อกดไอคอนโล่ พร้อมแถบนำทางด้านล่างแบบ Hybrid (5 ปุ่มหลัก)

Mobile (390px — LINE LIFF WebView Safe-Area)
Safe-Area Inset Header: เคารพ env(safe-area-inset-top) / env(safe-area-inset-bottom) พร้อมปุ่มเปิด Trust & Bank Whitelist แบบ Bottom Sheet

Quick Filter Pills: แถบเลื่อนแนวนอน (ทั้งหมด, E-Book, คอร์สออนไลน์, ชุดสุดคุ้ม, ขายดี, ทดลองอ่านฟรี)

Single-Column Card List: การ์ดคอลัมน์เดียว Touch Target ≥ 44px

Sticky Bottom Bar: 5 แท็บหลักพร้อม Badge ตะกร้า

3. กฎ Next.js 15 App Router ที่ต้องคงไว้
Thin Frontend & SSOT: ราคา, ส่วนลด Bundle, สถิติ Slip Approval, สถานะ Compliance และ Bank Whitelist มาจาก Backend เท่านั้น

6 Context Headers: X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key

5 Mandatory States: LIFF_INIT, IDLE, LOADING, SUCCESS, ERROR (พร้อม Retry) และบังคับ Step-Up Auth เฉพาะจุดเปลี่ยนสถานะสำคัญ (ชำระเงิน/อัปโหลดสลิป/ยกระดับข้อพิพาท)