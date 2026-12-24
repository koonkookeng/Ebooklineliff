

จงออกแบบหน้าเว็บไซ สร้าง screenshot จับ screenshot ทั้ง desktop (1440) / tablet (1024) / mobile (390) ของหน้า เว็บแอ็บ ในหน้าต่อไปนี้ โดยจะทำทีละหน้า และพิมพ์หน้าต่อไปเพื่อออกแบบ screenshot ของหน้าต่อไป โดยจะออกแบบหน้าต่อไปนี้ และให้สอดคล้องสวยงามกลมกลืนเป็นหนึ่งเดียวทั้งโปรเจ็ค หน้าได้แก่ ระบบ frontend เป็น Next.js 15 App Router มี 92 หน้า (route group ในวงเล็บไม่ปรากฏใน URL) ใช้ URL ชุดเดียวกันทั้ง Web App และ LINE Mini App โดย shell เลือกตาม environment ครับ

1) Entry / Auth / System

URL หน้า

/ หน้า hub รวมลิงก์ทั้งหมด

/login, /login/success เข้าสู่ระบบ / ยืนยันสำเร็จ

/auth ยืนยันตัวตน LINE

/auth/qr-login ล็อกอินด้วย QR จากมือถือ (desktop)

/scan-login สแกน QR (ฝั่งมือถือ)

/consent ความยินยอม PDPA

/maintenance หน้าแจ้งปิดปรับปรุง

/sandbox หน้าทดสอบ LINE review sandbox

2) ร้านค้า / ค้นหา / แชร์

/storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview, /resolve

3) ตะกร้า / ชำระเงิน / กระเป๋าเงิน

/cart, /cart/recover, /checkout (web), /checkout/address, /checkout/[orderId], /checkout/payment, /checkout/slip-upload, /wallet (web), /receipt/[orderId]

4) คลังของฉัน / การเรียน / เนื้อหา

/library, /orders, /orders/[id]/tracking, /reader/[productId], /reader/[productId]/social, /preview/[productId], /player/[lessonId], /course/[courseId]/lesson/[lessonId], /quiz/[lessonId], /ai-chat/[productId], /live/[sessionId], /verify/cert/[id]

5) โปรไฟล์ / สังคม / สิทธิพิเศษ

/profile, /profile/kyc, /affiliate, /gamification, /squads, /squads/[squadId], /support, /dispute, /security/unusual-activity, /tax, /b2b/claim, /gift/send, /gift/claim, /group-buy/[roomId], /creator/appeals, /creator/kyc

6) Creator / Merchant / Studio

/merchant, /merchant/products, /merchant/orders, /merchant/analytics, /merchant/payouts, /merchant/studio, /inventory, /inventory/batch, /inventory/labels, /fulfillment, /fulfillment/print, /seller/finance, /seller/payout, /payout-center, /corporate, /creator/co-pilot, /builder, /courses/[id]/builder

7) Admin HQ / การเงิน / ปฏิบัติการ

/admin/users, /admin/kyc-queue, /admin/kyc, /admin/analytics, /admin/finance/clearing, /admin/reconciliation, /dashboard/audit-logs, /dashboard/storage-management, /finance/receiving-banks, /finance/slip-review, /financial-clearinghouse, /fulfillment/batch-print, /moderation, /notifications, /super-admin/tenants, /users/[id]/inspector, /hr-dashboard

8) Public

/verify/certificate/[certificateNo] — ตรวจสอบใบรับรองแบบสาธารณะ

สรุปกลุ่มหลัก: ฝั่งลูกค้า ~45 หน้า, ฝั่ง Creator/Merchant/Studio ~18 หน้า, ฝั่ง Admin/Operation ~21 หน้า, public/auth/system ~8 หน้า
 สร้างโดย AI
หน้า 1 / 92: / — หน้า Hub รวมลิงก์ทั้งหมด (Sovereign Apex Ecosystem Hub)
Design System & Shell Parity

ใช้ URL ชุดเดียวกัน (/) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) โดยเลือก Shell ตาม Environment และฉีด Dynamic CSS Variables (--primary-color, --accent-color, --font-family) จาก Tenant Config

ธีมหลักโทน Deep Slate / Emerald / Gold พร้อมสถานะ 5 State (LIFF_INIT, IDLE, LOADING, SUCCESS, ERROR) และรักษาหลัก Thin Frontend

Responsive Breakpoints

Desktop (1440px): Sidebar ซ้าย + Top Bar มี Command Search และ Shell Switcher + Main Hub 8 หมวดหลัก + Panel ขวาแสดง Live Compliance, Slip Approval Stats และ Receiving Bank Whitelist

Tablet (1024px): Collapsible Drawer/Rail + Grid 2 คอลัมน์ของ 8 หมวด + แถบนำทางด้านล่างแบบ Hybrid

Mobile (390px): Single-Column Card List แบบ Safe-Area Inset + Quick Filter Pills + Sticky Bottom Bar (รองรับ LINE LIFF WebView)

โครงสร้างลิงก์ภายในหน้า / (เชื่อม 8 กลุ่มตามสเปก)

Entry / Auth / System (/login, /login/success, /auth, /auth/qr-login, /scan-login, /consent, /maintenance, /sandbox)

ร้านค้า / ค้นหา / แชร์ (/storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview, /resolve)

ตะกร้า / ชำระเงิน / กระเป๋าเงิน (/cart, /cart/recover, /checkout, /checkout/address, /checkout/[orderId], /checkout/payment, /checkout/slip-upload, /wallet, /receipt/[orderId])

คลังของฉัน / การเรียน / เนื้อหา (/library, /orders, /orders/[id]/tracking, /reader/[productId], /reader/[productId]/social, /preview/[productId], /player/[lessonId], /course/[courseId]/lesson/[lessonId], /quiz/[lessonId], /ai-chat/[productId], /live/[sessionId], /verify/cert/[id])

โปรไฟล์ / สังคม / สิทธิพิเศษ (/profile, /profile/kyc, /affiliate, /gamification, /squads, /squads/[squadId], /support, /dispute, /security/unusual-activity, /tax, /b2b/claim, /gift/send, /gift/claim, /group-buy/[roomId], /creator/appeals, /creator/kyc)

Creator / Merchant / Studio (/merchant, /merchant/products, /merchant/orders, /merchant/analytics, /merchant/payouts, /merchant/studio, /inventory, /inventory/batch, /inventory/labels, /fulfillment, /fulfillment/print, /seller/finance, /seller/payout, /payout-center, /corporate, /creator/co-pilot, /builder, /courses/[id]/builder)

Admin HQ / การเงิน / ปฏิบัติการ (/admin/users, /admin/kyc-queue, /admin/kyc, /admin/analytics, /admin/finance/clearing, /admin/reconciliation, /dashboard/audit-logs, /dashboard/storage-management, /finance/receiving-banks, /finance/slip-review, /financial-clearinghouse, /fulfillment/batch-print, /moderation, /notifications, /super-admin/tenants, /users/[id]/inspector, /hr-dashboard)

Public (/verify/certificate/[certificateNo])

หน้าถัดไป: /login, /login/success (เข้าสู่ระบบ / ยืนยันสำเร็จ) — พิมพ์ยืนยันหรือระบุหน้าถัดไปเพื่อสร้าง Screenshot ชุดถัดไปได้เลยครับ

หน้าถัดไป

 สร้างโดย AI
หน้า 2 / 92: /login, /login/success — เข้าสู่ระบบ / ยืนยันสำเร็จ
Design System & Shell Parity

ใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App โดยคงธีม Deep Navy Slate, Emerald และ Gold ตามหน้า Hub (/)

รองรับ Multi-Provider Authentication แบบไม่ผูกติด LINE อย่างเดียว (LINE Login, Email/Password หรือ OTP และปุ่มลัดสแกน QR Cross-Login)

Responsive Breakpoints

Desktop (1440px): Split-Screen Auth Layout ฝั่งซ้ายแสดงจุดเด่นด้านความปลอดภัยและ 2FA ฝั่งขวาแสดงฟอร์มเข้าสู่ระบบ พร้อม Toast ยืนยันสำเร็จมุมขวาล่าง

Tablet (1024px): Centered Card แสดงสถานะ /login/success พร้อม Emerald Checkmark, รายละเอียด Session Token และ Progress Bar พาไปยังหน้า Hub

Mobile (390px): Single-Column Safe-Area Layout ปรับเป็น LINE Mini App Adaptive Shell พร้อมปุ่มลัดและแถบแจ้งเตือนยืนยันสำเร็จด้านล่าง

หน้าถัดไป: /auth (ยืนยันตัวตน LINE) — พิมพ์ยืนยันหรือระบุหน้าถัดไปเพื่อสร้าง Screenshot ชุดถัดไปได้เลยครับ

หน้าถัดไป: /auth (ยืนยันตัวตน LINE)

 สร้างโดย AI
หน้า 3 / 92: /auth — ยืนยันตัวตน LINE (LINE LIFF & OAuth Handshake)
Design System & Shell Parity

ใช้ธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/) และหน้าเข้าสู่ระบบ (/login) พร้อมใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App

รองรับ 5 Mandatory States (LIFF_INIT → IDLE → LOADING → SUCCESS → ERROR) โดยแสดงสถานะการจับมือ (Handshake) ระหว่าง LINE Platform กับ Sovereign Apex อย่างโปร่งใส

Responsive Breakpoints

Desktop (1440px): Centered Verification Card แสดงสัญลักษณ์เชื่อมโยง LINE Official Account กับโลโก้ Sovereign Apex, วงแหวนความคืบหน้าสีเขียวมรกต (กำลังยืนยันตัวตนผ่าน LINE...), ป้าย PDPA Compliant และปุ่มสำรอง เข้าสู่ระบบด้วยอีเมล / OTP

Tablet (1024px): แสดงการ์ด LINE LIFF Profile Handshake พร้อมชื่อผู้ใช้แบบ Masked, tenantId และรายการตรวจสอบความปลอดภัย (เชื่อมต่อ LINE Account สำเร็จ, ตรวจสอบสิทธิ์ Tenant, เข้ารหัสข้อมูล AES-256, ยินยอม PDPA)

Mobile (390px): ปรับเป็น Native LINE Mini App Adaptive Shell รองรับ Safe-Area Inset พร้อม Tenant Branding Badge, สถานะยืนยันสิทธิ์ และปุ่มดำเนินการต่อ/ยกเลิก

หน้าถัดไป: /auth/qr-login (ล็อกอินด้วย QR จากมือถือ — desktop) — พิมพ์ยืนยันหรือระบุหน้าถัดไปเพื่อสร้าง Screenshot ชุดถัดไปได้เลยครับ

หน้าถัดไป: /auth/qr-login

 สร้างโดย AI
หน้า 4 / 92: /auth/qr-login — ล็อกอินด้วย QR จากมือถือ (Desktop Cross-Device QR Login)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold พร้อมตราสัญลักษณ์ Sovereign Apex และโครงสร้าง Next.js 15 App Router ให้กลมกลืนกับหน้า /, /login, /login/success และ /auth

ใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App โดยปรับ UI ตามบริบทของอุปกรณ์ (Desktop แสดง QR เพื่อรอรับการสแกน ส่วน Mobile แนะนำทางลัดเปิดกล้อง /scan-login หรือเข้าสู่ระบบทันที)

Responsive Breakpoints

Desktop (1440px): Split-Screen Auth Card ฝั่งซ้ายแสดง QR Code ความคมชัดสูงพร้อมวงแหวนเวลานับถอยหลังสีเขียวมรกต (01:58), ป้ายสถานะ รอสแกนจากมือถือ (Waiting for scan...) และปุ่ม รีเฟรช QR Code ฝั่งขวาแสดงขั้นตอน 3 ขั้น (เปิด LINE Mini App หรือเว็บมือถือ → ไปที่หน้า /scan-login → สแกน QR เพื่ออนุมัติ) พร้อมปุ่มสำรอง เข้าสู่ระบบด้วยอีเมล / OTP

Tablet (1024px): Centered QR Login Card พร้อม Progress Bar นับถอยหลัง แสดงขั้นตอนการสแกนแบบกระชับและปุ่มสำรองเข้าสู่ระบบด้วยอีเมล/OTP

Mobile (390px): Adaptive LINE Mini App Shell แจ้งสถานะว่าเปิดอยู่บนมือถือ พร้อมปุ่ม CTA เปิดกล้องสแกน /scan-login สำหรับช่วยอนุมัติเครื่องอื่น และปุ่ม เข้าสู่ระบบทันทีด้วยบัญชีนี้

หน้าถัดไป: /scan-login (สแกน QR — ฝั่งมือถือ) — พิมพ์ยืนยันหรือระบุหน้าถัดไปเพื่อสร้าง Screenshot ชุดถัดไปได้เลยครับ

หน้าถัดไป: /scan-login

 สร้างโดย AI
หน้า 5 / 92: /scan-login — สแกน QR Code เพื่อเข้าสู่ระบบ (ฝั่งมือถือ / Cross-Device Approval)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold พร้อมตราสัญลักษณ์ Sovereign Apex และโครงสร้าง Next.js 15 App Router ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า /, /login, /login/success, /auth และ /auth/qr-login

ใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App โดยปรับหน้าตาตามบริบทของอุปกรณ์ (Mobile เน้นเปิดกล้องสแกน, Tablet แสดงสถานะยืนยันหลังสแกน และ Desktop แจ้งแนะนำให้เปิดบนมือถือพร้อมทางลัดกลับไปหน้า /auth/qr-login)

Responsive Breakpoints

Mobile (390px): หน้าหลักของโหมด LINE Mini App Safe-Area Adaptive Shell แสดงช่องมองกล้องสแกนแบบเต็มพื้นที่พร้อมกรอบมุมเรืองแสงสีเขียวมรกต, ปุ่มเปิดแฟลช/สลับกล้อง และ Bottom Sheet สำหรับ เลือกรูป QR จากคลังภาพ (Upload QR Image)

Tablet (1024px): การ์ดสถานะยืนยันหลังสแกน QR Code แสดงข้อมูลเครื่องที่ร้องขอ (Google Chrome • macOS), ตำแหน่ง/IP แบบ Masked, Session ID, ปุ่มสีเขียวมรกต อนุมัติเข้าสู่ระบบ (Approve Login) และปุ่ม ปฏิเสธคำขอ (Deny Request)

Desktop (1440px): การ์ดแจ้งสถานะแบบ Adaptive (หน้านี้สำหรับสแกนจากกล้องมือถือหรือ LINE Mini App) พร้อมปุ่มกลับไปหน้า /auth/qr-login และกล่องทางเลือกสำรองสำหรับเปิดกล้องเว็บแคมทดสอบ

หน้าถัดไป: /consent (ความยินยอม PDPA) — พิมพ์ยืนยันหรือระบุหน้าถัดไปเพื่อสร้าง Screenshot ชุดถัดไปได้เลยครับ

หน้าถัดไป: /consent (ความยินยอม PDPA)

 สร้างโดย AI
หน้า 6 / 92: /consent — ความยินยอม PDPA (PDPA Consent & Privacy Governance)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/) และชุด Auth/Entry ก่อนหน้า พร้อมใช้ URL เดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp)

เคารพหลัก Thin Frontend และ Non-Repudiation โดยแสดงตัวอย่าง Consent Receipt (รหัสผู้ใช้แบบ Masked, tenantId, เวลา และ SHA-256 Digest) สำหรับบันทึกเข้า Append-Only Audit Log หลังยืนยัน

Responsive Breakpoints

Desktop (1440px): 2-Column Privacy Governance Layout ฝั่งซ้ายเป็น Toggle Cards แยกหมวด (Essential Session & Security, Analytics & Performance, Marketing & LINE OA Alerts, AI Personalization & Slip Forensics) พร้อม Accordion สรุปนโยบาย ฝั่งขวาเป็น Live Consent Receipt Preview และปุ่ม CTA (ยืนยันและบันทึกความยินยอม, ปฏิเสธหมวดที่ไม่จำเป็น)

Tablet (1024px): Consent Matrix Card แบบกระชับ มีสวิตช์เปิด-ปิด ลิงก์เอกสารนโยบาย และ Sticky Action Bar ด้านล่าง

Mobile (390px): LINE Mini App Safe-Area Adaptive Consent Sheet พร้อม PDPA Shield Badge, Toggle รายหมวด และปุ่มเต็มความกว้าง ยอมรับและดำเนินการต่อ

หน้าถัดไป: /maintenance (หน้าแจ้งปิดปรับปรุง) — พิมพ์ยืนยันหรือระบุหน้าถัดไปเพื่อสร้าง Screenshot ชุดถัดไปได้เลยครับ

หน้าถัดไป: /maintenance (หน้าแจ้งปิดปรับปรุง)

 สร้างโดย AI
หน้า 7 / 92: /maintenance — หน้าแจ้งปิดปรับปรุง (Scheduled Maintenance & Incident Status)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold พร้อมตราสัญลักษณ์ Sovereign Apex และโครงสร้าง Next.js 15 App Router ให้ต่อเนื่องเป็นหนึ่งเดียวกับชุด Entry/Auth/PDPA ก่อนหน้า โดยใช้ URL เดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp)

เคารพหลัก Thin Frontend และ Non-Repudiation โดยแสดงสถานะระบบจาก Health/Incident Feed ที่ปลอดภัย (ยืนยันว่า Append-Only Ledger, Database PITR และ Cloudflare R2 ยังคงปลอดภัย)

Responsive Breakpoints

Desktop (1440px): 2-Column Maintenance Layout ฝั่งซ้ายแสดงไอคอนโล่/ประแจสีทอง, ตัวนับถอยหลัง (00:42:15), เวลาคาดการณ์เสร็จสิ้น และชิปโมดูลที่ได้รับผลกระทบ (Slip Engine v2, Ledger Sync) ฝั่งขวาแสดง Live Status Feed และปุ่ม CTA (ตรวจสอบสถานะอีกครั้ง, สมัครรับแจ้งเตือนเมื่อเปิดใช้งาน)

Tablet (1024px): Centered Maintenance Card พร้อมแถบความคืบหน้า, รหัสอ้างอิง Incident ID และลิงก์ติดต่อฝ่ายสนับสนุน

Mobile (390px): LINE Mini App Safe-Area Adaptive Shell แสดงข้อความสถานะภาษาไทยชัดเจน, ป้ายเวลานับถอยหลัง และปุ่มเต็มความกว้างสำหรับรีเฟรชสถานะหรือเปิด LINE OA แจ้งเตือน

หน้าถัดไป: /sandbox (หน้าทดสอบ LINE review sandbox) — พิมพ์ยืนยันหรือระบุหน้าถัดไปเพื่อสร้าง Screenshot ชุดถัดไปได้เลยครับ

หน้าถัดไป: /sandbox (หน้าทดสอบ LINE review sandbox) สร้างรูปไม่ได้ ใช้การฮธิบายก็ได้

หน้า 8 / 92: /sandbox — หน้าทดสอบ LINE Review Sandbox (คำอธิบายสถาปัตยกรรมและ UI แบบละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับชุด Entry/Auth/PDPA/Maintenance ก่อนหน้า โดยใช้ URL เดียวกัน (/sandbox) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp)

มี Sandbox Mode Watermark / Banner ชัดเจนด้านบนสุด (SANDBOX • LINE REVIEW ENVIRONMENT • MOCK/ISOLATED) เพื่อป้องกันการปะปนกับข้อมูลจริงหรือการเขียนทับ Append-Only Ledger ของ Production

เคารพหลัก Thin Frontend โดยการจำลอง Webhook, LIFF Context, Slip Verification Mock และ HR-06 Scenarios จะถูกส่งผ่าน Endpoint แยกของ Sandbox ที่มี X-Sandbox-Mode: true และห้ามมีผลต่อยอดเงินจริงหรือ CV/PV

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Split-Screen QA & Review Workbench):

Left Sidebar / Nav: เลือกหมวดทดสอบ (LIFF Handshake, Flex/Service Msg, Slip Dual-Layer Mock, HR-06 Tolerance, QR Login Bridge, PDPA Consent)

Center Canvas: แสดงตัวอย่างหน้าจอตาม Shell ที่เลือก (Web Portal หรือ LINE Mini App) พร้อมปุ่มสลับ State (LIFF_INIT, IDLE, LOADING, SUCCESS, ERROR)

Right Inspector Panel: แผงควบคุม Payload JSON, Header 6 ตัว (X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key), ปุ่ม Run Scenario และ Copy Review Bundle สำหรับแนบส่งตรวจ LINE Review

Tablet (1024px — Collapsible Inspector + Preview Matrix):

แถบเลือก Scenario ด้านบน + Preview Card ขนาดกลาง + Drawer แบบพับเก็บได้สำหรับดู Request/Response Headers, Trace ID และสถานะ Circuit Breaker ของ Layer 1 / Layer 2

Mobile (390px — Native LINE Mini App Safe-Area Shell):

แสดงหน้าจอจำลองในกรอบ Safe-Area พร้อม Floating Sandbox Pill (แสดง LIFF SDK v2.x, env, tenantId แบบ Masked) ด้านล่างมี Bottom Sheet สำหรับยิง Test Event (Simulate Scan, Mock Slip 95% HR-06, Trigger Error Retry) และปุ่ม Reset State

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

Guard ปิดสิทธิ์ใน Production (อนุญาตเฉพาะ Role PLATFORM_EXEC_OPS, SYSTEM_OPERATOR_SUPPORT หรือ Flag NEXT_PUBLIC_ENABLE_REVIEW_SANDBOX=true)

แผงตรวจสอบ Checklist ของ LINE Review (เช่น การขอสิทธิ์กล้อง/ตำแหน่ง, การปิดหน้าต่าง LIFF, การแสดงผลบนจอเล็ก, การ Fallback เมื่ออยู่นอก LINE)

ปุ่ม Export Diagnostics (Sanitized) ที่ Mask Token, Secret และเลขบัญชีธนาคารอัตโนมัติก่อนดาวน์โหลด

หน้าถัดไป (เริ่มกลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /storefront — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (เริ่มกลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /storefront สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 9 / 92: /storefront — หน้าร้านค้าหลัก (Sovereign Apex Storefront — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1 (Entry/Auth/System) และใช้ URL ชุดเดียวกัน (/storefront) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) โดยเลือก Shell ตาม Environment และฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคา สต็อก ส่วนลด Flash Sale และป้ายสิทธิ์ Digital/Physical/Hybrid มาจาก Server/Contract เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV บน Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข และ Enroller Lineage โดยแสดงเฉพาะข้อมูลโปร่งใสตามสิทธิ์ของผู้ชม (เช่น ไม่เปิดเผยคอมมิชชันลับหรือข้อมูลส่วนบุคคลตาม PDPA)

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Editorial Commerce Hub):

Top Utility & Shell Bar: ช่องค้นหาเชื่อม /search, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency, ปุ่มตะกร้าพร้อม Badge จำนวนชิ้น (/cart) และทางลัดกระเป๋าเงิน (/wallet)

Hero Banner & Campaign Strip: แบนเนอร์แคมเปญหลักเชื่อม /campaigns และ /flash-sale พร้อมตัวนับถอยหลังและป้ายหมวดสินค้า (E-Book/Reader, Course, Creator Bundle, Physical/Hybrid)

Main Merchandising Grid (3–4 คอลัมน์): การ์ดสินค้าแสดงภาพจาก Cloudflare R2, ประเภทสินค้า, ราคา, ป้ายโปรโมชัน, ปุ่มดูรายละเอียด (/pdp/[slug]), ปุ่มดูตัวอย่าง (/preview/[productId]) และปุ่ม เพิ่มลงตะกร้า

Right/Sticky Discovery Rail: สินค้าแนะนำเฉพาะบุคคล (/recommendations), ห้องรวมกลุ่ม (/group-buy/[roomId]) และลิงก์แชร์สร้างรายได้ (/share)

Tablet (1024px — Adaptive Catalog Matrix):

Collapsible Filter Drawer ด้านซ้าย + Grid 2–3 คอลัมน์ + แถบหมวดหมู่แบบ Horizontal Scroll พร้อม Quick Action สำหรับเปิด /share/preview หรือบันทึกเข้า Wishlist

Mobile (390px — LINE Mini App Safe-Area Storefront):

Safe-Area Header แบบกระชับ + Search Pill + Flash Sale Strip + Single/2-Column Product Cards ที่ปุ่มกดมีขนาด Touch Target เพียงพอ + Sticky Bottom Bar (หน้าหลัก /storefront, ค้นหา /search, แชร์ /share, ตะกร้า /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (กรณีเปิดใน LINE), IDLE, LOADING (Skeleton Cards), SUCCESS, ERROR (พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้

Deep-Link Resolver Integration: รองรับการเปิดจาก /resolve และ /share โดยคง Attribution (enroller / campaign) แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage

Tenant & Compliance Guard: แสดงป้ายแจ้งเตือน/เงื่อนไขการจัดส่งและภาษี (รวมถึง WHT/ใบกำกับภาษีตามบริบท) และรองรับการซ่อนสินค้าที่ถูกระงับจาก /moderation ทันที

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /catalog — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /catalog - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 10 / 92: /catalog — แคตตาล็อกสินค้าและบริการ (Sovereign Apex Catalog — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้สอดคล้องกับหน้า Hub (/) และหน้าร้านค้าหลัก (/storefront) โดยใช้ URL ชุดเดียวกัน (/catalog) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ตัวกรอง ราคา สต็อก ป้ายประเภทสินค้า (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) และสถานะการเปิดขายมาจาก Server/Contract เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับระบบ Moderation / Compliance และ Cleared Order Rule 3 เงื่อนไข โดยซ่อนสินค้าที่ถูกระงับทันที และแสดงเงื่อนไขการจัดส่ง/สิทธิ์ดิจิทัลอย่างโปร่งใสตาม PDPA

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Faceted Catalog Workbench):

Top Context & Search Strip: ช่องค้นหาเชื่อม /search, ตัวเลือก Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency, จำนวนรายการที่พบ และปุ่มตะกร้า (/cart)

Left Faceted Filter Rail (Sticky): หมวดหมู่หลัก/ย่อย, ช่วงราคา, ประเภทสินค้า (E-Book, Course, Creator Bundle, Physical/Hybrid), แคมเปญ/Flash Sale, รองรับใบกำกับภาษี/WHT และปุ่ม รีเซ็ตตัวกรอง

Main Product Grid (3–4 คอลัมน์): การ์ดสินค้าแสดงภาพจาก Cloudflare R2, ชื่อผู้สร้าง/ร้านค้า (BRAND_VENDOR / SOCIAL_SELLER_CREATOR), ป้ายสถานะสต็อก, ปุ่มเข้าหน้ารายละเอียด (/pdp/[slug]), ปุ่มดูตัวอย่าง (/preview/[productId]), ปุ่มแชร์ลิงก์ (/share) และปุ่ม เพิ่มลงตะกร้า

Toolbar & Pagination: ตัวเรียงลำดับ (แนะนำ, ยอดนิยม, ราคาต่ำ-สูง, ล่าสุด), สลับมุมมอง Grid/List และ Pagination ที่ Sync กับ URL Search Params (?category=&type=&sort=&page=)

Tablet (1024px — Slide-Over Facets & Balanced Grid):

แถบ Filter Chips ด้านบนพร้อมปุ่มเปิด Drawer ตัวกรองแบบ Slide-Over + Grid 2–3 คอลัมน์ + Quick Compare/Share Drawer

Mobile (390px — LINE Mini App Safe-Area Catalog):

Safe-Area Header + Search Bar + Horizontal Category Pills + ปุ่มเปิด Bottom Sheet ตัวกรอง + 1–2 คอลัมน์ Product Cards พร้อม Touch Target มาตรฐาน และ Sticky Bottom Bar (/storefront, /search, /share, /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Grid), SUCCESS, ERROR (พร้อมปุ่ม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ

URL Query SSOT & Deep-Link Safety: รองรับการเข้าถึงจาก /resolve และแคมเปญโดยคง Attribution (enroller / campaign) แบบไม่ไปกระทบ binary_placements

Empty & Guarded States: เมื่อไม่พบสินค้าให้แสดงคำแนะนำล้างตัวกรอง, ทางลัดไป /recommendations หรือ /flash-sale และลิงก์ขอความช่วยเหลือที่ /support

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /search — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /search- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 11 / 92: /search — หน้าค้นหาสินค้าและเนื้อหา (Sovereign Apex Search — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/), /storefront และ /catalog โดยใช้ URL ชุดเดียวกัน (/search) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ผลลัพธ์การจัดอันดับ (Relevance, Trending, Price, Type) ราคา สถานะสต็อก และป้ายสิทธิ์ (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) มาจาก Server/Search Index เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV บน Client

ผูกกับ Moderation / Compliance และ PDPA: ซ่อนรายการที่ถูกระงับทันที และไม่เปิดเผยข้อมูลผู้ขาย/ผู้สร้างหรือรหัสอ้างอิงภายในเกินขอบเขตสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Discovery & Faceted Search Workbench):

Command Search Header: ช่องค้นหาหลักแบบ Instant/Debounced พร้อมปุ่มล้างคำค้นหา, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency, จำนวนผลลัพธ์ และทางลัดไป /catalog หรือ /cart

Pre-Search / Zero-Query State: คำค้นหายอดนิยม (Trending Chips), ประวัติการค้นหาของบัญชี (Mask/ลบได้ตาม PDPA) และทางลัดไป /recommendations, /flash-sale และ /campaigns

Left Faceted Filter Rail (Sticky): หมวดหมู่, ประเภทสินค้า/เนื้อหา (E-Book, Course, Creator Bundle, Physical/Hybrid, Live/Session), ช่วงราคา, แคมเปญ/ส่วนลด, เงื่อนไขใบกำกับภาษี/WHT และปุ่ม รีเซ็ตตัวกรอง

Main Results Column (Grid/List Toggle): การ์ดผลลัพธ์แสดง Highlight คำค้นหา, รูปจาก Cloudflare R2, ป้ายประเภทสินค้า, ราคา, ปุ่มเข้าหน้ารายละเอียด (/pdp/[slug]), ปุ่มดูตัวอย่าง (/preview/[productId]), ปุ่มแชร์ลิงก์ (/share) และปุ่ม เพิ่มลงตะกร้า

Right Contextual Rail: การ์ดแนะนำใกล้เคียง (/recommendations), ห้องรวมกลุ่มที่เปิดอยู่ (/group-buy/[roomId]) และลิงก์แชร์สร้างรายได้ (/share/preview)

Tablet (1024px — Adaptive Results + Slide-Over Facets):

แถบ Search + Sort Pills ด้านบน + ปุ่มเปิด Drawer ตัวกรองแบบ Slide-Over + Grid 2–3 คอลัมน์ + แถบเทียบ/แชร์ด่วน

Mobile (390px — LINE Mini App Safe-Area Search):

Safe-Area Header + Search Input ที่โฟกัสทันที + Horizontal Filter Chips + Bottom Sheet ตัวกรอง + 1–2 คอลัมน์ Result Cards พร้อม Touch Target มาตรฐาน และ Sticky Bottom Bar (/storefront, /search, /share, /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (Zero-Query Discovery), LOADING (Skeleton Cards), SUCCESS, ERROR (พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ

URL Query SSOT & Deep-Link Attribution: Sync พารามิเตอร์ ?q=&type=&category=&sort=&page= กับ Router และคง Attribution (enroller / campaign) จาก /resolve โดยไม่กระทบ binary_placements หรือสร้าง Loop ใน Lineage

No-Results Fallback: แสดงคำแนะนำสะกดคำ, ปุ่มล้างตัวกรองทีละหมวด, ทางลัดไป /catalog หรือ /flash-sale และลิงก์ขอความช่วยเหลือที่ /support

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /pdp/[slug] — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /pdp/[slug] สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้
หน้า 12 / 92: /pdp/[slug] — หน้ารายละเอียดสินค้าและบริการ (Product Detail Page — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/), /storefront, /catalog และ /search โดยใช้ URL ชุดเดียวกัน (/pdp/[slug]) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคา สต็อก ตัวเลือก Variant/Bundle สถานะแคมเปญ และป้ายสิทธิ์ (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) มาจาก Server/Contract เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV บน Client

ผูกกับ Moderation / Compliance, Cleared Order Rule 3 เงื่อนไข และ Enroller Lineage: แสดงเงื่อนไขการปลดล็อกสิทธิ์ดิจิทัล/การจัดส่งอย่างโปร่งใสตาม PDPA โดยไม่เปิดเผยคอมมิชชันลับหรือรหัสอ้างอิงภายในเกินขอบเขตสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Editorial PDP & Conversion Workbench):

Top Context & Breadcrumb Bar: Breadcrumb (Storefront / Catalog / [Category] / [Slug]), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มตะกร้า (/cart)

Upper 2-Column Stage:

ซ้าย (Media Gallery & Preview Vault): ภาพหลักและแกลเลอรีจาก Cloudflare R2, ป้ายประเภทสินค้า, ปุ่มเปิดตัวอย่าง (/preview/[productId]), ทางลัดเข้าอ่าน/เรียนหากมีสิทธิ์แล้ว (/reader/[productId], /player/[lessonId]) และปุ่มแชร์ลิงก์ (/share, /share/preview)

ขวา (Buy Box & Compliance Summary): ชื่อสินค้า, ผู้สร้าง/ร้านค้า (BRAND_VENDOR / SOCIAL_SELLER_CREATOR), ราคา/ป้าย Flash Sale, ตัวเลือก Variant/Package, สถานะสต็อก, เงื่อนไขใบกำกับภาษี/WHT, ปุ่ม เพิ่มลงตะกร้า และ ซื้อทันที (เชื่อม /checkout) พร้อมทางลัดสร้างห้องรวมกลุ่ม (/group-buy/[roomId])

Lower Content & Trust Sections: รายละเอียดสินค้า, สเปก/สารบัญ, ตารางเปรียบเทียบแพ็กเกจ, เงื่อนไขการคืนเงิน/การรับประกัน, คำถามที่พบบ่อย (FAQ) และแถบสินค้าแนะนำ (/recommendations)

Tablet (1024px — Balanced Split & Drawer Actions):

แกลเลอรีด้านซ้าย + Buy Box ด้านขวาแบบกระชับ + แท็บสลับรายละเอียด/รีวิว/เงื่อนไข + แถบ Action ด่วนสำหรับแชร์หรือดูตัวอย่าง

Mobile (390px — LINE Mini App Safe-Area PDP):

Safe-Area Header + Swipeable Media Gallery + Title/Price/Variant Sheet + รายละเอียดแบบ Accordion + Sticky Bottom Buy Bar (ปุ่มดูตัวอย่าง/แชร์ + ปุ่ม เพิ่มลงตะกร้า / ซื้อทันที ที่รองรับ Touch Target มาตรฐาน)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Gallery & Buy Box), SUCCESS, ERROR (พร้อมปุ่ม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (addToCart, createOrder, shareAttribution)

Slug Resolution & Guard States: รองรับ Redirect/Canonical เมื่อมีการเปลี่ยน Slug, แสดงสถานะ 404 / Unavailable หรือซ่อนรายการที่ถูกระงับจาก /moderation ทันที และคง Attribution (enroller / campaign) จาก /resolve โดยไม่กระทบ binary_placements หรือสร้าง Loop ใน Lineage

Trust & Support Links: แสดงลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), นโยบาย PDPA (/consent) และช่องทางขอความช่วยเหลือ (/support, /dispute)

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /recommendations — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /recommendations - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 13 / 92: /recommendations — หน้าแนะนำสินค้าและเนื้อหาเฉพาะบุคคล (Personalized Recommendations — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/), /storefront, /catalog, /search และ /pdp/[slug] โดยใช้ URL ชุดเดียวกัน (/recommendations) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: คะแนนความเกี่ยวข้อง เหตุผลที่แนะนำ (เพราะคุณดู..., ยอดนิยมในหมวด..., ต่อยอดจากคอร์ส/อีบุ๊กที่มี) ราคา สต็อก และป้ายสิทธิ์ (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) มาจาก Server/Recommendation Engine เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV บน Client

ผูกกับ PDPA (/consent) และ Moderation: เคารพสถานะความยินยอมหมวด AI Personalization & Analytics (หากปิดยินยอม ให้ Fallback เป็น Trending / Popular in Tenant อัตโนมัติ) และซ่อนรายการที่ถูกระงับทันที

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Curated Discovery & Telemetry Workbench):

Top Context & Shell Bar: ช่องค้นหาเชื่อม /search, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency, ปุ่มตะกร้า (/cart) และลิงก์ตั้งค่าความยินยอม (/consent)

Personalization Reason Strip: แถบคัดกรองตามบริบท (สำหรับคุณ, เรียนต่อจากคลัง, ชุดคู่คุ้มค่า, มาแรงในระบบ, คุ้มค่าสำหรับสายแชร์) พร้อมป้ายสถานะ PDPA (บอกว่ากำลังใช้ Personalization หรือ Popular Fallback)

Main Recommendation Grid (3–4 คอลัมน์): การ์ดสินค้าแสดงภาพจาก Cloudflare R2, Explainability Tag (เหตุผลที่แนะนำแบบสั้น), ป้ายประเภทสินค้า, ราคา/ป้าย Flash Sale, ปุ่มเข้าหน้ารายละเอียด (/pdp/[slug]), ปุ่มดูตัวอย่าง (/preview/[productId]), ปุ่มแชร์ลิงก์ (/share) และปุ่ม เพิ่มลงตะกร้า

Right/Sticky Context Rail: สรุปสิ่งที่เพิ่งเปิดดู (Mask ตาม PDPA), ห้องรวมกลุ่มที่เปิดอยู่ (/group-buy/[roomId]) และลิงก์ไปยัง /flash-sale หรือ /campaigns

Tablet (1024px — Adaptive Shelves & Quick Actions):

Horizontal Shelf Tabs + Grid 2–3 คอลัมน์ + Drawer แบบ Slide-Over สำหรับดูเหตุผลความคล้ายคลึงหรือส่งต่อลิงก์ /share/preview

Mobile (390px — LINE Mini App Safe-Area Feed):

Safe-Area Header + Reason Chips แบบเลื่อนแนวนอน + Single/2-Column Cards ที่มี Touch Target มาตรฐาน + Sticky Bottom Bar (/storefront, /search, /share, /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Shelves), SUCCESS, ERROR (พร้อมปุ่ม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (addToCart, dismissRecommendation, shareAttribution)

Attribution & Cleared Order Safety: คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่ผูกการแสดงผลกับการปล่อย CV/PV ก่อนผ่าน Cleared Order Rule 3 เงื่อนไข

Privacy & Feedback Controls: รองรับปุ่ม ไม่สนใจรายการนี้ / รีเซ็ตคำแนะนำ ที่ส่ง Event แบบ Idempotent พร้อมลิงก์ไป /support

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /flash-sale — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /flash-sale - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 14 / 92: /flash-sale — หน้าแฟลชเซลล์แบบจำกัดเวลา (Sovereign Apex Flash Sale — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/), /storefront, /catalog, /search, /pdp/[slug] และ /recommendations โดยใช้ URL ชุดเดียวกัน (/flash-sale) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: เวลาเริ่ม/สิ้นสุดรอบ, ราคาแฟลชเซลล์, โควตาคงเหลือ, สิทธิ์จำกัดต่อบัญชี และสถานะ SOLD_OUT / ENDED มาจาก Server Clock และ Atomic Reservation/Ledger เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข และ Enroller Lineage: แสดงเงื่อนไขการปลดล็อกสิทธิ์ดิจิทัล/การจัดส่งอย่างโปร่งใสตาม PDPA โดยไม่เปิดเผยคอมมิชชันลับหรือรหัสอ้างอิงภายในเกินขอบเขตสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — High-Velocity Flash Sale Workbench):

Top Context & Live Countdown Header: ตัวนับถอยหลังแบบ Server-Synced (HH:MM:SS พร้อม Badge รอบปัจจุบัน/รอบถัดไป), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มตะกร้า (/cart)

Session Switcher & Filter Strip: แท็บสลับรอบแฟลชเซลล์ (กำลังเปิดขาย, กำลังจะเริ่ม, สิ้นสุดแล้ว) + ตัวกรองหมวดหมู่ (E-Book, Course, Creator Bundle, Physical/Hybrid) และปุ่มเปิด/ปิดการแจ้งเตือนรอบถัดไป

Main Flash Sale Grid (3–4 คอลัมน์): การ์ดสินค้าแสดงภาพจาก Cloudflare R2, ราคาปกติเทียบราคาพิเศษ, Progress Bar โควตาคงเหลือ, ปุ่มเข้าหน้ารายละเอียด (/pdp/[slug]), ปุ่มดูตัวอย่าง (/preview/[productId]), ปุ่มแชร์ลิงก์ (/share) และปุ่ม จองสิทธิ์ / ซื้อทันที (เชื่อม /checkout)

Right/Sticky Queue & Alert Rail: สรุปสิทธิ์ที่จองไว้ชั่วคราว (Reservation Timer), ทางลัดไป /campaigns หรือ /group-buy/[roomId] และสถานะระบบชำระเงิน/ตรวจสลิป (รวมถึงเงื่อนไข HR-06 เมื่อเข้าสู่ /checkout/slip-upload)

Tablet (1024px — Adaptive Round Matrix):

แถบรอบแฟลชเซลล์ + Grid 2–3 คอลัมน์ + Drawer ด้านข้างสำหรับดูรายละเอียดโควตา/เงื่อนไขการรับสิทธิ์

Mobile (390px — LINE Mini App Safe-Area Flash Sale):

Safe-Area Header + Compact Countdown Pill + Horizontal Round Tabs + Single/2-Column Cards ที่ปุ่มจองสิทธิ์มี Touch Target ชัดเจน + Sticky Bottom Bar (/storefront, /search, /share, /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Cards & Timer Placeholder), SUCCESS, ERROR (พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่เปลี่ยนสถานะ (reserveFlashSlot, addToCart, subscribeRoundAlert)

Concurrency & Attribution Safety: รองรับ 409 Conflict / Sold Out เมื่อโควตาหมดระหว่างกดซื้อ, คง Attribution (enroller / campaign) จาก /resolve โดยไม่กระทบ binary_placements หรือสร้าง Loop ใน Lineage และซ่อนรายการที่ถูกระงับจาก /moderation ทันที

Fallback & Support Links: เมื่ออยู่นอกช่วงเวลาโปรโมชันให้แสดงลิงก์กลับไป /storefront, /catalog, /recommendations และช่องทางขอความช่วยเหลือที่ /support

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /campaigns — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /campaigns - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 15 / 92: /campaigns — หน้าแคมเปญและโปรโมชัน (Sovereign Apex Campaigns — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/), /storefront, /catalog, /search, /pdp/[slug], /recommendations และ /flash-sale โดยใช้ URL ชุดเดียวกัน (/campaigns) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: เงื่อนไขแคมเปญ ช่วงเวลาเริ่ม-สิ้นสุด โควตาสิทธิ์ คูปอง/ส่วนลด บัญชีรับเงินที่รองรับ และป้ายประเภทสินค้า (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) มาจาก Server/Contract เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV บน Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข และ Enroller Lineage: แสดงเงื่อนไขการรับสิทธิ์และการปลดล็อกดิจิทัล/การจัดส่งอย่างโปร่งใสตาม PDPA โดยไม่เปิดเผยคอมมิชชันลับหรือรหัสอ้างอิงภายในเกินขอบเขตสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Campaign Hub & Merchandising Workbench):

Top Context & Shell Bar: ช่องค้นหาเชื่อม /search, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency, ปุ่มตะกร้า (/cart) และทางลัดไป /flash-sale

Featured Campaign Hero & Filter Strip: แบนเนอร์แคมเปญเรือธงพร้อมตัวนับถอยหลังแบบ Server-Synced + แท็บคัดกรอง (กำลังเปิดใช้งาน, กำลังจะเริ่ม, สำหรับสายแชร์, สายเรียน/อีบุ๊ก, ชุดรวมกลุ่ม)

Campaign Grid (3–4 คอลัมน์): การ์ดแคมเปญแสดงภาพจาก Cloudflare R2, ระยะเวลา, สรุปเงื่อนไขสำคัญ, Badge โควตา/สิทธิ์, ปุ่มเปิดหน้ารายละเอียดแคมเปญ/สินค้า (/pdp/[slug] หรือ /catalog?campaign=...), ปุ่มดูตัวอย่าง (/preview/[productId]), ปุ่มสร้างลิงก์แชร์ (/share, /share/preview) และปุ่ม เข้าร่วม / เพิ่มลงตะกร้า

Right/Sticky Attribution & Status Rail: สรุปแคมเปญที่กำลังติดตาม, ทางลัดไป /group-buy/[roomId], ข้อมูลการคง Attribution จาก /resolve และสรุปขั้นตอนชำระเงิน/ตรวจสลิป (รวมถึงเงื่อนไข HR-06 เมื่อเข้าสู่ /checkout/slip-upload)

Tablet (1024px — Adaptive Campaign Matrix):

แถบคัดกรองแคมเปญ + Grid 2–3 คอลัมน์ + Drawer ด้านข้างสำหรับอ่านกติกา/ข้อยกเว้นของแคมเปญและส่งต่อลิงก์แชร์

Mobile (390px — LINE Mini App Safe-Area Campaigns):

Safe-Area Header + Campaign Filter Pills แบบเลื่อนแนวนอน + Single/2-Column Cards ที่มี Touch Target ชัดเจน + Sticky Bottom Bar (/storefront, /search, /share, /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Cards), SUCCESS, ERROR (พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่เปลี่ยนสถานะ (joinCampaign, claimOffer, addToCart, shareAttribution)

Governance & Attribution Safety: คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage ซ่อนแคมเปญที่ถูกระงับจาก /moderation ทันที และแสดงลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) หรือขอความช่วยเหลือ (/support, /dispute) เมื่อจำเป็น

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /share — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /share - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 16 / 92: /share — ศูนย์สร้างและจัดการลิงก์แชร์ (Share & Referral Link Studio — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/), /storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale และ /campaigns โดยใช้ URL ชุดเดียวกัน (/share) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: รหัสอ้างอิงการแชร์ (Signed/Opaque Share Token), เงื่อนไขแคมเปญ, อายุลิงก์, สถานะการเปิดใช้งาน และป้ายประเภทสินค้า (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) มาจาก Server/Contract เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Enroller Lineage, Cleared Order Rule 3 เงื่อนไข และ PDPA: ลิงก์แชร์ทำหน้าที่บันทึก Attribution เท่านั้น ห้ามทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับหรือข้อมูลส่วนบุคคลของผู้รับแชร์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Share Studio & Channel Workbench):

Top Context & Shell Bar: ชื่อหน้า /share, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มลัดไป /share/preview หรือ /campaigns

Left Configuration Rail: เลือกเป้าหมายการแชร์ (สินค้า /pdp/[slug], แคมเปญ /campaigns, แฟลชเซลล์ /flash-sale, ห้องรวมกลุ่ม /group-buy/[roomId], หน้าหลัก /storefront), เลือกเทมเพลตข้อความ, กำหนด UTM/แคมเปญ และปุ่ม สร้างลิงก์ใหม่ (แนบ X-Idempotency-Key)

Center Channel & Asset Matrix: ปุ่มส่งต่อตรง (Copy Link, Share to LINE, Download QR, เปิดหน้าตรวจทาน /share/preview) + การ์ดสื่อประชาสัมพันธ์จาก Cloudflare R2 (รองรับทั้งสื่อดิจิทัล/คอร์ส และสื่อโฆษณาอสังหาฯ/แคมเปญที่มีอยู่แล้วโดยไม่ปะปนกับข้อมูลลับ)

Right Live Preview & Compliance Rail: แสดงตัวอย่าง Open Graph/LINE Flex Card แบบสด, ป้ายสถานะ Attribution (Enroller Lineage Safe), เงื่อนไขการปลดล็อกสิทธิ์หลังคำสั่งซื้อเคลียร์ 3 เงื่อนไข และปุ่มแจ้งปัญหา/ตรวจสอบสิทธิ์ (/support)

Tablet (1024px — Adaptive Builder + Preview Drawer):

แถบเลือกเป้าหมายและแคมเปญด้านบน + Grid ปุ่มแชร์ตามช่องทาง + Drawer ด้านล่าง/ด้านข้างสำหรับดูตัวอย่าง OG Card และ QR Code

Mobile (390px — LINE Mini App Safe-Area Share Sheet):

Safe-Area Header + Target Selector + Quick Share Pills (คัดลอกลิงก์, ส่งใน LINE, ดูตัวอย่าง /share/preview) + รายการลิงก์ล่าสุดแบบ Card + Sticky Bottom Bar (/storefront, /search, /share, /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Card & Token Generation), SUCCESS, ERROR (พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่เปลี่ยนสถานะ (createShareLink, revokeShareLink, trackShareDispatch)

Anti-Abuse & Moderation Guard: ปิดการสร้างลิงก์สำหรับสินค้า/แคมเปญที่ถูกระงับจาก /moderation, รองรับ Rate Limit/Cooldown และแสดงลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) หรือนโยบายความเป็นส่วนตัว (/consent)

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /share/preview — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 2 — ร้านค้า / ค้นหา / แชร์): /share/preview - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 17 / 92: /share/preview — หน้าตรวจทานตัวอย่างลิงก์แชร์และ Flex Card (Share Preview & Attribution Inspector — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้สอดคล้องกับหน้า Hub (/), /storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns และ /share โดยใช้ URL ชุดเดียวกัน (/share/preview) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ข้อมูล Open Graph (og:title, og:description, og:image), LINE Flex Message Payload, ราคา/ป้ายประเภทสินค้า (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK), วันหมดอายุของ Share Token และสถานะ Moderation มาจาก Server/Contract เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Enroller Lineage, Cleared Order Rule 3 เงื่อนไข และ PDPA: แสดงสถานะ Attribution แบบ Mask ข้อมูลส่วนบุคคลและรหัสภายใน ยืนยันชัดเจนว่าลิงก์แชร์ไม่ทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Split-Screen Preview & Compliance Studio):

Top Context & Shell Bar: Breadcrumb (Share / Preview), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency, ปุ่มกลับไปแก้ไขที่ /share และปุ่ม Copy Share URL

Left Live Channel Preview Stage: สลับมุมมองได้ 3 ช่องทาง (LINE Flex Card, Open Graph / Social Card, QR & Deep-Link Landing) แสดงภาพจาก Cloudflare R2, หัวข้อ, ราคา/แคมเปญ, ปุ่ม CTA จำลอง และป้ายตรวจสอบความยาวข้อความ/Aspect Ratio

Right Metadata, Lineage & Dispatch Rail: แสดง Token State (ACTIVE / EXPIRING / REVOKED), Attribution Scope (Enroller Lineage Safe), เงื่อนไขการปลดล็อกสิทธิ์หลังคำสั่งซื้อเคลียร์ 3 เงื่อนไข, ปุ่ม Send via LINE, Download QR, Rotate/Revoke Link และลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo])

Tablet (1024px — Adaptive Preview + Collapsible Inspector):

แถบสลับช่องทางด้านบน + Preview Card ตรงกลาง + Drawer แบบพับเก็บได้สำหรับตรวจ JSON Flex Payload, TTL และสถานะ Moderation

Mobile (390px — LINE Mini App Safe-Area Preview):

Safe-Area Header + Live Flex Card Preview ขนาดพอดีจอ + Toggle ดูรายละเอียด Token/PDPA + Sticky Bottom Bar (กลับ /share, คัดลอกลิงก์, ส่งใน LINE)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Flex Card & OG Inspector), SUCCESS, ERROR (พร้อม Retry, Fallback ไป /share และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่เปลี่ยนสถานะ (dispatchLineFlex, rotateShareToken, revokeShareToken)

Moderation & Anti-Spoofing Guard: หากเป้าหมายถูกระงับจาก /moderation ให้บล็อกการส่งต่อทันที แสดงเหตุผลระดับปลอดภัยตาม PDPA และมีทางลัดไป /support หรือ /dispute

หน้าถัดไป (เริ่มกลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /cart — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (เริ่มกลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /cart- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 18 / 92: /cart — ตะกร้าสินค้าและสรุปคำสั่งซื้อเบื้องต้น (Shopping Cart & Checkout Handoff — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1 (Entry/Auth/System) และกลุ่ม 2 (/storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview) โดยใช้ URL ชุดเดียวกัน (/cart) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาต่อหน่วย ส่วนลดแคมเปญ/Flash Sale โควตาคงเหลือ ค่าจัดส่ง/ภาษี/WHT และยอดรวมสุทธิ มาจาก Server Quote/Contract เท่านั้น ห้ามคำนวณส่วนลด ค่าธรรมเนียม หรือ CV/PV ฝั่ง Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข, Enroller Lineage และ PDPA: คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับหรือข้อมูลส่วนบุคคลเกินขอบเขตสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Split-Screen Cart & Quote Workbench):

Top Context & Shell Bar: ชื่อหน้า /cart, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency, จำนวนรายการในตะกร้า และทางลัดกลับไป /storefront หรือ /catalog

Left Line-Item Column (Grouped by Fulfillment / Offer Policy): แยกกลุ่มรายการชัดเจนตาม 1P_PLATFORM, 3P_BRAND, 3P_CREATOR และประเภทสินค้า (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) แสดงภาพจาก Cloudflare R2, Variant/Package ที่เลือก, Stepper ปรับจำนวน (เรียก Server Quote ใหม่แบบ Idempotent), ป้ายเตือนสต็อก/โควตา Flash Sale ที่ใกล้หมด และปุ่ม ลบรายการ / ย้ายไปดูรายละเอียด (/pdp/[slug])

Right Summary & Handoff Rail (Sticky): กล่องสรุปยอดจาก Server Quote (Subtotal, Promo/Flash Sale Discount, Shipping/Tax/WHT Estimate, Total Payable), ช่องกรอก/เลือกคูปองหรือแคมเปญ, ป้ายแจ้งเตือนเงื่อนไขการชำระเงินและตรวจสลิป (รวมถึงกรอบความคลาดเคลื่อน HR-06 ±5% ที่จะไปตรวจสอบต่อใน /checkout/slip-upload), ปุ่ม CTA หลัก ดำเนินการชำระเงิน (/checkout) และลิงก์ สร้างห้องรวมกลุ่ม (/group-buy/[roomId])

Tablet (1024px — Adaptive Cart + Collapsible Quote Drawer):

รายการสินค้าแบบ Card ที่อ่านง่าย + แถบเตือนโควตา/แคมเปญ + Drawer/Summary Bar สำหรับดูรายละเอียดยอดสุทธิและกดเข้าสู่ /checkout

Mobile (390px — LINE Mini App Safe-Area Cart):

Safe-Area Header + Select-All / Group Controls + รายการสินค้าแบบ Compact Card พร้อม Touch Target มาตรฐาน + Sticky Bottom Checkout Bar แสดงยอดรวมสุทธิและปุ่ม ชำระเงิน (/checkout) คู่กับ Navigation Bar หลัก (/storefront, /search, /share, /cart)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (ตะกร้าว่างพร้อมทางลัดไป /storefront, /recommendations, /flash-sale), LOADING (Skeleton Line Items & Quote), SUCCESS, ERROR (พร้อม Retry, Re-sync Quote และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุก Mutation (updateQuantity, removeItem, applyPromo, proceedToCheckout)

Drift & Moderation Guard: รองรับ 409 PRICE_CHANGED / OUT_OF_STOCK / MODERATION_LOCKED โดยแสดง Diff ชัดเจนให้ผู้ใช้ยืนยันก่อนเข้าสู่ /checkout, ป้องกันการเขียนทับ Ledger ฝั่ง Client และแนบลิงก์ตรวจสอบนโยบาย/ความช่วยเหลือ (/consent, /support, /dispute)

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /checkout — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /checkout- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 19 / 92: /checkout — หน้าชำระเงินและสรุปคำสั่งซื้อ (Sovereign Apex Checkout — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1 (Entry/Auth/System), กลุ่ม 2 (/storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview) และ /cart โดยใช้ URL ชุดเดียวกัน (/checkout) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ยอดรวมสุทธิ ส่วนลดแคมเปญ/Flash Sale ค่าจัดส่ง ภาษี/WHT บัญชีรับเงินที่ขึ้นบัญชีขาว (Whitelisted Bank Accounts) และสถานะโควตา มาจาก Server Order Quote / Contract เท่านั้น ห้ามคำนวณส่วนลด ค่าธรรมเนียม หรือ CV/PV ฝั่ง Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข, Enroller Lineage และ PDPA: คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และ Mask ข้อมูลส่วนบุคคลของผู้รับ/ผู้จ่ายตามสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Split-Screen Checkout & Verification Workbench):

Top Stepper & Shell Bar: ขั้นตอนชัดเจน (1. ข้อมูล & การจัดส่ง → 2. วิธีชำระเงิน / ตรวจสลิป → 3. ยืนยันคำสั่งซื้อ), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มกลับไปแก้ไขที่ /cart

Left Checkout Forms & Policy Column:

ที่อยู่ / ช่องทางรับสิทธิ์: แยกจัดการระหว่างสินค้ากายภาพ (PHYSICAL / HYBRID) และสิทธิ์ดิจิทัล (DIGITAL / COURSE / EBOOK) พร้อมตัวเลือกใบกำกับภาษี/ข้อมูล WHT ตามบริบท

ช่องทางชำระเงิน: เลือกโอนเงินผ่านบัญชี Whitelisted (เชื่อมไปอัปโหลดสลิปที่ /checkout/slip-upload พร้อมแจ้งกรอบความคลาดเคลื่อน HR-06 ±5% และนโยบาย Approved by Grace), ช่องทาง Gateway ตาม Tenant หรือยอดคงเหลือที่ได้รับอนุญาต

ความยินยอม PDPA & เงื่อนไข: กล่องยืนยันนโยบายเชื่อม /consent และสรุปเงื่อนไขปลดล็อกสิทธิ์หลังคำสั่งซื้อเคลียร์ 3 เงื่อนไข

Right Order Summary & Action Rail (Sticky): รายการแยกตาม 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Snapshot ราคาจาก Server Quote, Badge กัน Drift (Price/Stock Lock Timer), ปุ่ม ยืนยันคำสั่งซื้อและไปหน้าอัปโหลดสลิป (แนบ X-Idempotency-Key) และลิงก์ขอความช่วยเหลือ (/support, /dispute)

Tablet (1024px — Adaptive Checkout + Collapsible Summary):

ฟอร์มที่อยู่และวิธีชำระเงินแบบ 2 ส่วนย่อย + แถบสรุปยอดที่พับ/กางได้ + ปุ่มดำเนินการต่อแบบ Sticky

Mobile (390px — LINE Mini App Safe-Area Checkout):

Safe-Area Header + Step Indicator แบบย่อ + Accordion สำหรับที่อยู่/วิธีชำระเงิน/ใบกำกับภาษี + Sticky Bottom Checkout Bar แสดงยอดชำระและปุ่ม CTA ขนาด Touch Target มาตรฐาน คู่กับทางลัดกลับไป /cart

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Order Quote & Bank Whitelist), SUCCESS (พร้อม Order Reference & Handoff ไป /checkout/slip-upload หรือสถานะคำสั่งซื้อ), ERROR (พร้อม Retry, Re-sync Quote และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำสั่ง (createOrderQuote, submitCheckout, selectPaymentChannel)

State Machine & Drift Protection: รองรับ 409 QUOTE_EXPIRED / PRICE_CHANGED / MODERATION_LOCKED ให้ Re-quote ก่อนสร้าง Order (DRAFT → PENDING_PAYMENT), ห้ามเขียนทับ Append-Only Ledger ฝั่ง Client และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อมีรายการที่เกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /checkout/slip-upload — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /checkout/slip-upload - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 20 / 92: /checkout/slip-upload — หน้าอัปโหลดและตรวจสอบสลิปการโอนเงิน (Slip Verification & HR-06 Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1 (Entry/Auth/System), กลุ่ม 2 (/storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview), /cart และ /checkout โดยใช้ URL ชุดเดียวกัน (/checkout/slip-upload) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ผลการตรวจสลิป สถานะ Layer 1 / Layer 2 ความต่างของยอดเทียบกับ HR-06 (±5% shortfall) สิทธิ์ Approved by Grace และรายชื่อบัญชี Whitelisted มาจาก Server/Verification Engine เท่านั้น ห้ามคำนวณส่วนลด ค่าธรรมเนียม หรือ CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Cleared Order Rule 3 เงื่อนไข และ PDPA: การอัปโหลดสลิปสร้างหลักฐานแนบ (Proof Artifact) และ Event บันทึกแบบ Idempotent โดยห้ามแก้ไข/ลบ Ledger เดิม และ Mask เลขบัญชี/ข้อมูลส่วนตัวของผู้โอนตามสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Split-Screen Slip Forensics & Order Guard Workbench):

Top Context & Shell Bar: Breadcrumb (Checkout / Slip Upload), เลขที่คำสั่งซื้อ (orderRef), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และลิงก์ไป /support หรือ /dispute

Left Upload & Verification Stage:

Whitelisted Bank Target Card: แสดงบัญชีรับเงินที่ขึ้นบัญชีขาวตาม Order Snapshot พร้อมปุ่มคัดลอกและคำเตือนห้ามโอนนอกบัญชี

Dropzone / Camera Capture: รองรับอัปโหลดไฟล์ภาพ/PDF (หรือเปิดกล้องใน LINE Mini App) พร้อมตรวจคุณภาพเบื้องต้น (ความคมชัด, ขนาดไฟล์, รูปแบบ) และปุ่มสลับไฟล์ซ้ำ (Re-upload สร้าง Version ใหม่แบบ Append-Only)

2-Layer Hybrid Status Matrix: แสดงสถานะ Layer 1 (OCR/QR/Reference Match) และ Layer 2 (Forensic/Cross-Check) พร้อมป้าย HR-06 (±5%) และสถานะ Approved by Grace เมื่ออยู่ในเกณฑ์ที่ระบบอนุญาต

Right Order Snapshot & Audit Rail (Sticky): ยอดตาม Order Quote, ส่วนต่างที่ตรวจพบ, สถานะเงื่อนไขการปลดล็อกสิทธิ์ (Cleared Order Rule 3 เงื่อนไข: ชำระ/ตรวจผ่าน, ไม่มีการโต้แย้งค้าง, สอดคล้องกับ Lineage โดยไม่ทับ binary_placements), ปุ่ม ส่งสลิปเพื่อตรวจสอบ (แนบ X-Idempotency-Key) และลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อคำสั่งซื้อเสร็จสมบูรณ์

Tablet (1024px — Adaptive Verification Matrix):

การ์ดบัญชี Whitelisted ด้านบน + Dropzone & Layer Status ตรงกลาง + Drawer/Card สรุปยอดและเงื่อนไข HR-06 ด้านล่าง

Mobile (390px — LINE Mini App Safe-Area Slip Upload):

Safe-Area Header + Compact Bank Whitelist Sheet + ปุ่มเปิดกล้องถ่ายสลิป/เลือกจากคลังภาพขนาดใหญ่ + สถานะ Layer 1/Layer 2 แบบ Badge + Sticky Bottom Action Bar (ส่งสลิปตรวจสอบ และทางลัดกลับไป /checkout หรือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Upload Progress & Skeleton Forensics), SUCCESS (Verified / Approved by Grace / Pending Review พร้อม traceId), ERROR (Duplicate Slip, Amount Mismatch Beyond HR-06, Unwhitelisted Account, Timeout พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุก Mutation (requestUploadUrl, submitSlipProof, appealMismatch)

Anti-Fraud & Escalation Guard: บล็อกสลิปซ้ำ (Idempotency / Hash Conflict), แสดงคำแนะนำชัดเจนเมื่อยอดขาดเกิน HR-06 ±5% พร้อมปุ่มเปิดเคสโต้แย้งที่ /dispute และรักษา Attribution (enroller / campaign) จาก /resolve โดยไม่สร้าง Loop ใน Lineage

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /checkout/status (หรือหน้าถัดไปตามลำดับ Route List ของคุณ) — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /checkout/status- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 21 / 92: /checkout/status — หน้าติดตามสถานะคำสั่งซื้อและการปลดล็อกสิทธิ์ (Order Status & Entitlement Tracker — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1 (Entry/Auth/System), กลุ่ม 2 (/storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview), /cart, /checkout และ /checkout/slip-upload โดยใช้ URL ชุดเดียวกัน (/checkout/status) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะคำสั่งซื้อ (State Machine จาก DRAFT → PENDING_PAYMENT → SLIP_UNDER_REVIEW → CLEARED / DISPUTED ฯลฯ), ผลตรวจสลิป Layer 1 / Layer 2, กรอบความคลาดเคลื่อน HR-06 (±5% shortfall), สถานะ Approved by Grace, เงื่อนไข Cleared Order Rule 3 เงื่อนไข และสิทธิ์การเข้าถึงสินค้า (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) มาจาก Server/Ledger เท่านั้น ห้ามคำนวณยอดเงิน ส่วนลด หรือ CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: แสดง Timeline ของ Event แบบ Read-Only/Append-Only โดยห้ามแก้ไขหรือลบประวัติเดิม คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และ Mask เลขบัญชี/ข้อมูลส่วนตัวตามสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Order Lifecycle & Entitlement Workbench):

Top Context & Shell Bar: เลขที่คำสั่งซื้อ (orderRef), ป้ายสถานะปัจจุบัน, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Lifecycle & Verification Stage:

State Machine Stepper & Audit Timeline: แสดงลำดับเหตุการณ์ตั้งแต่สร้าง Quote, ชำระเงิน/อัปโหลดสลิป, ตรวจ Layer 1 / Layer 2, ผล HR-06 (±5% / Approved by Grace) จนถึงการเคลียร์คำสั่งซื้อ

3-Condition Cleared Order Checklist: แสดงสถานะครบทั้ง 3 เงื่อนไขของการปลดล็อก (การยืนยันการชำระ/ตรวจสลิปผ่าน, ไม่มีข้อพิพาท/การโต้แย้งค้าง, ความสอดคล้องกับ Lineage โดยไม่ทับ binary_placements)

Entitlement & Fulfillment Matrix: แยกตาม 1P_PLATFORM, 3P_BRAND, 3P_CREATOR พร้อมปุ่มเข้าใช้งานทันทีเมื่อปลดล็อกแล้ว (อ่านอีบุ๊ก /reader/[productId], เรียนคอร์ส /player/[lessonId], ติดตามพัสดุ) และปุ่มตรวจสอบใบรับรอง (/verify/certificate/[certificateNo])

Right Summary & Escalation Rail (Sticky): Snapshot ยอดตาม Order Quote, ยอดที่ตรวจพบ/ส่วนต่าง HR-06, ปุ่ม อัปโหลดสลิปใหม่ / เพิ่มเติม (เชื่อม /checkout/slip-upload), ปุ่ม เปิดเคสโต้แย้ง (/dispute), ปุ่ม ขอความช่วยเหลือ (/support) และลิงก์นโยบายความเป็นส่วนตัว (/consent)

Tablet (1024px — Adaptive Status Matrix):

การ์ดสถานะหลัก + Stepper ด้านบน + แท็บสลับระหว่าง Timeline, รายการสินค้า/สิทธิ์ และ หลักฐานสลิป + Drawer Action สำหรับไป /checkout/slip-upload หรือ /dispute

Mobile (390px — LINE Mini App Safe-Area Tracker):

Safe-Area Header + Status Pill + Compact Checklist 3 เงื่อนไข + Timeline แบบย่อ + Sticky Bottom Action Bar (ปุ่มหลักตามบริบท เช่น เข้าใช้งานสิทธิ์ / อัปโหลดสลิป / ติดต่อฝ่ายสนับสนุน พร้อม Touch Target มาตรฐาน)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (รอการอัปเดตสถานะ), LOADING (Skeleton Timeline & Entitlements), SUCCESS (แสดงสถานะล่าสุดพร้อม Polling/Refresh แบบ Idempotent), ERROR (พร้อม Retry, Fallback และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (refreshOrderStatus, requestReceipt, openDispute)

Security, Drift & Dispute Guard: ป้องกันการแสดงสิทธิ์ดิจิทัลก่อนผ่าน Cleared Order Rule 3 เงื่อนไข, รองรับการแสดงเหตุผลเมื่อยอดขาดเกิน HR-06 ±5% หรือถูก Flag จาก /moderation และแนบ traceId ทุกครั้งเมื่อส่งต่อให้ /support หรือ /dispute

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /dispute (หรือหน้าถัดไปตามลำดับ Route List ของคุณ) — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 3 — ตะกร้า / ชำระเงิน / ตรวจสลิป): /dispute- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 22 / 92: /dispute — ศูนย์เปิดเคสโต้แย้งและระงับข้อพิพาทคำสั่งซื้อ (Order Dispute & Resolution Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้าก่อนหน้าในกลุ่ม 1–3 (/maintenance, /sandbox, /storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview, /cart, /checkout, /checkout/slip-upload, /checkout/status) โดยใช้ URL ชุดเดียวกัน (/dispute) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะข้อพิพาท (State Machine ของคำสั่งซื้อและการโต้แย้ง), ผลตรวจสลิป Layer 1 / Layer 2, กรอบความคลาดเคลื่อน HR-06 (±5% shortfall), สถานะ Approved by Grace, เงื่อนไข Cleared Order Rule 3 เงื่อนไข และสิทธิ์การคืนเงิน/ชดเชย มาจาก Server/Ledger เท่านั้น ห้ามคำนวณยอดเงิน ส่วนลด ค่าธรรมเนียม หรือ CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: การเปิดเคสและส่งหลักฐานสร้าง Event แบบ Append-Only และ Idempotent ห้ามแก้ไขหรือลบประวัติเดิม คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และ Mask เลขบัญชี/ข้อมูลส่วนตัวตามสิทธิ์

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Split-Screen Dispute Intake & Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Checkout Status / Dispute), เลขที่คำสั่งซื้อ (orderRef), รหัสเคส (disputeId หากมี), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Case Intake & Evidence Stage:

Reason Selector & Policy Guard: เลือกหมวดข้อพิพาท (ยอดโอนไม่ตรง / เกินกรอบ HR-06 ±5%, สลิปซ้ำหรือถูกปฏิเสธ, สินค้าไม่ตรงปก/เสียหาย, ไม่ได้รับสิทธิ์ดิจิทัลหลังเคลียร์, ข้อสงสัยด้านใบกำกับภาษี/WHT) พร้อมแสดงกฎ Cleared Order Rule 3 เงื่อนไข แบบย่อ

Evidence Upload & Hash Vault: อัปโหลดหลักฐานเพิ่ม (ภาพ/PDF/บันทึกการโอนจาก Cloudflare R2 หรือเปิดกล้องใน LINE Mini App) พร้อมตรวจขนาด/รูปแบบไฟล์และแสดงเวอร์ชันหลักฐานแบบ Append-Only

Append-Only Message & Audit Thread: กล่องโต้ตอบระหว่างผู้ซื้อ/ผู้ขาย/ผู้ดูแลระบบ (SYSTEM_OPERATOR_SUPPORT / PLATFORM_EXEC_OPS) ที่แสดง timestamp, actorRole (แบบ Mask ตาม PDPA) และสถานะการรับเรื่อง

Right Order Snapshot & Escalation Rail (Sticky): สรุปยอดตาม Order Quote, ยอดที่ตรวจพบ/ส่วนต่าง HR-06, รายการสินค้าแยกตาม 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, ปุ่ม ส่งคำร้องโต้แย้ง (แนบ X-Idempotency-Key), ทางลัดไป /checkout/slip-upload หรือ /checkout/status, ปุ่มยกระดับไป /support และลิงก์นโยบายความเป็นส่วนตัว (/consent)

Tablet (1024px — Adaptive Dispute Matrix):

การ์ดสรุปคำสั่งซื้อและสถานะ HR-06 ด้านบน + แท็บสลับระหว่าง เปิดเคส/หลักฐาน, ไทม์ไลน์ข้อพิพาท และ เงื่อนไขสิทธิ์ + Drawer ปุ่มส่งหลักฐานเพิ่มเติม

Mobile (390px — LINE Mini App Safe-Area Dispute):

Safe-Area Header + Status/Dispute Pill + Accordion สำหรับเลือกเหตุผลและอัปโหลดหลักฐาน + รายการข้อความแบบ Compact + Sticky Bottom Action Bar (ส่งหลักฐาน / ยืนยันเคส พร้อม Touch Target มาตรฐาน คู่กับปุ่มกลับไป /checkout/status)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (พร้อมเปิดเคสหรือดูเคสที่มีอยู่), LOADING (Skeleton Case & Evidence Upload), SUCCESS (แสดง disputeId และ traceId), ERROR (Duplicate Case, Invalid Order State, Upload Rejected พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุก Mutation (createDisputeCase, appendDisputeEvidence, postDisputeMessage, requestEscalation)

Freeze & Lineage Guard: เมื่อคำสั่งซื้อเข้าสู่สถานะ DISPUTED ให้ระบบฝั่ง Server ระงับการปลดล็อกสิทธิ์ใหม่หรือการปล่อย CV/PV อัตโนมัติจนกว่าจะผ่านการตรวจทานตาม Cleared Order Rule 3 เงื่อนไข โดยคง Attribution (enroller / campaign) และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (เริ่มกลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /library — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (เริ่มกลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /library - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 23 / 92: /library — คลังความรู้และสื่อดิจิทัลของผู้ใช้ (Personal Knowledge & Digital Library — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้าก่อนหน้าในกลุ่ม 1–3 (/maintenance, /sandbox, /storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview, /cart, /checkout, /checkout/slip-upload, /checkout/status, /dispute) โดยใช้ URL ชุดเดียวกัน (/library) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: รายการสิทธิ์ในคลัง (EBOOK, COURSE, DIGITAL, HYBRID, BUNDLE), ความคืบหน้าการอ่าน/เรียน, สถานะการปลดล็อกตาม Cleared Order Rule 3 เงื่อนไข และสถานะการระงับเนื้อหาจาก /moderation มาจาก Server/Entitlement Service เท่านั้น ห้ามคำนวณสิทธิ์ส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: แสดงเฉพาะสิทธิ์ที่ปลดล็อกอย่างถูกต้องตามสถานะคำสั่งซื้อ ไม่เปิดเผยข้อมูลส่วนตัวหรือคอมมิชชันลับ และคง Attribution (enroller / campaign) จาก /resolve โดยไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Knowledge Vault & Learning Workbench):

Top Context & Shell Bar: ชื่อหน้า /library, ช่องค้นหาเฉพาะในคลัง, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มกลับไป /storefront หรือ /catalog

Left Filter & Entitlement Rail (Sticky): กรองตามประเภทสิทธิ์ (ทั้งหมด, E-Book, Course, Hybrid/Bundle, กำลังเรียน/อ่าน, จบแล้ว, รอการเคลียร์คำสั่งซื้อ) และผู้จัดหา (1P_PLATFORM, 3P_BRAND, 3P_CREATOR) พร้อมปุ่ม รีเซ็ตตัวกรอง

Main Library Grid (3–4 คอลัมน์): การ์ดสื่อแสดงภาพปกจาก Cloudflare R2, Progress Bar ความคืบหน้า, ป้ายสถานะสิทธิ์ (UNLOCKED, PENDING_CLEARANCE, PAUSED_BY_MODERATION), ปุ่มเข้าใช้งานตรง (อ่านต่อ /reader/[productId], เรียนต่อ /player/[lessonId], ดูตัวอย่าง /preview/[productId]), ปุ่มดูใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มแชร์ต่อ (/share)

Right/Sticky Resume & Status Rail: การ์ด Resume Last Session (ต่อจากจุดล่าสุดทั้งอีบุ๊กและคอร์ส), สรุปคำสั่งซื้อที่อยู่ระหว่างตรวจสลิป/HR-06 (±5%) เชื่อมไป /checkout/status, ทางลัดไป /recommendations และลิงก์ขอความช่วยเหลือ (/support, /dispute)

Tablet (1024px — Adaptive Shelf Matrix):

แถบ Filter Chips ด้านบน + Grid 2–3 คอลัมน์ + Drawer ด้านข้างสำหรับดูรายละเอียดใบรับรอง เงื่อนไขสิทธิ์ และลิงก์ /checkout/status

Mobile (390px — LINE Mini App Safe-Area Library):

Safe-Area Header + Search Input + Horizontal Category Pills + Resume Banner ขนาดใหญ่ + 1–2 คอลัมน์ Library Cards พร้อม Touch Target มาตรฐาน และ Sticky Bottom Bar (คลัง /library, ร้านค้า /storefront, ค้นหา /search, แชร์ /share)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (คลังว่างพร้อมทางลัดไป /storefront, /recommendations, /flash-sale), LOADING (Skeleton Cards & Entitlement Sync), SUCCESS, ERROR (พร้อม Retry, Re-sync Entitlements และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (pinItem, syncReadingProgress, requestCertificate)

Entitlement & Dispute Guard: ซ่อนหรือล็อกปุ่มเปิดเนื้อหาทันทีหากคำสั่งซื้อถูกระงับ/เข้าสู่ DISPUTED หรือไม่ผ่าน Cleared Order Rule 3 เงื่อนไข, แสดงเหตุผลระดับปลอดภัยตาม PDPA พร้อมทางลัดไป /checkout/status, /dispute และ /consent

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /reader/[productId] — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /reader/[productId]- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 24 / 92: /reader/[productId] — โปรแกรมอ่านอีบุ๊กและเอกสารดิจิทัลแบบปกป้องสิทธิ์ (Protected Digital Reader — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–3 และ /library โดยใช้ URL ชุดเดียวกัน (/reader/[productId]) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สิทธิ์การเข้าถึงไฟล์ (UNLOCKED, PREVIEW_ONLY, LOCKED), ระดับ DRM/Watermarking, ตำแหน่งหน้า/บทล่าสุด (Reading Checkpoint) และสถานะการระงับเนื้อหาจาก /moderation มาจาก Server/Entitlement Service เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข, Enroller Lineage และ PDPA: ตรวจสอบการปลดล็อกตามสถานะคำสั่งซื้อแบบ Server-Side ไม่เปิดเผยข้อมูลส่วนตัวหรือคอมมิชชันลับ และคง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Distraction-Free Reading Workbench):

Top Reader Chrome Bar: ปุ่มกลับ /library, ชื่อเรื่องและป้ายประเภท (EBOOK / DIGITAL / HYBRID), ตัวบอกความคืบหน้า (% / หน้าปัจจุบัน), ปุ่มเปิด Drawer สารบัญ/บุ๊กมาร์ก, ปุ่มตั้งค่าการอ่าน (Font Size, Line Height, Sepia/Dark/Navy Contrast) และปุ่มตรวจสอบใบรับรอง (/verify/certificate/[certificateNo])

Left Collapsible TOC & Notes Drawer: สารบัญบท, บุ๊กมาร์ก และโน้ตส่วนตัวของบัญชี (แยกตาม productId และซ่อนเมื่อเข้าโหมด Focus)

Center Protected Canvas Stage: พื้นที่เรนเดอร์หน้าเอกสาร/อีบุ๊กจาก Cloudflare R2 ผ่าน Signed/Short-Lived Session พร้อม Dynamic Watermark แบบจาง (Mask ตาม PDPA เพื่อป้องกันการแคปภาพ/รั่วไหล โดยไม่บดบังการอ่าน), รองรับ Keyboard Navigation (←/→) และปุ่ม ไปหน้าถัดไป / ก่อนหน้า

Right Contextual Entitlement & Action Rail (พับเก็บได้): สถานะคำสั่งซื้อที่ปลดล็อก (เชื่อม /checkout/status), ลิงก์แชร์ต่อ (/share), ทางลัดไป /dispute หรือ /support หากพบไฟล์เสีย/เนื้อหาไม่ตรง

Tablet (1024px — Adaptive Spread & Slide-Over Drawer):

รองรับทั้ง Single Page และ Two-Page Spread (ตามสัดส่วนหน้า) + ปุ่มเปิดสารบัญ/ตั้งค่าตัวอักษรแบบ Slide-Over + แถบ Progress ด้านล่าง

Mobile (390px — LINE Mini App Safe-Area Reader):

Safe-Area Top Bar ที่ซ่อน/แสดงอัตโนมัติเมื่อแตะกลางจอ + พื้นที่อ่านแบบ Single Column รองรับ Swipe ซ้าย-ขวาและ Pinch-to-Zoom เฉพาะกรอบเนื้อหา + Sticky Bottom Control Strip (สารบัญ, ความคืบหน้า, ตั้งค่า, กลับคลัง /library)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (พร้อมเปิดอ่านหรือแสดง Preview Guard), LOADING (Skeleton Canvas & Entitlement Handshake), SUCCESS (เรนเดอร์หน้าพร้อม Sync Checkpoint แบบ Idempotent), ERROR (Token Expired, Forbidden/Not Cleared, Moderation Locked พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (issueReaderSession, saveReadingCheckpoint, createBookmark)

Entitlement, Watermark & Dispute Guard: หากคำสั่งซื้อไม่ผ่าน Cleared Order Rule 3 เงื่อนไข หรือเข้าสู่ DISPUTED ให้ปิดการเข้าถึงเนื้อหาเต็มทันทีและแสดงทางลัดไป /preview/[productId] (ถ้ามีสิทธิ์ดูตัวอย่าง), /checkout/status, /dispute และ /consent

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /player/[lessonId] — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /player/[lessonId]- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 25 / 92: /player/[lessonId] — เครื่องเล่นบทเรียนวิดีโอและสื่อการสอนแบบปกป้องสิทธิ์ (Protected Lesson Player — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–3, /library และ /reader/[productId] โดยใช้ URL ชุดเดียวกัน (/player/[lessonId]) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สิทธิ์การรับชม (UNLOCKED, PREVIEW_ONLY, LOCKED), Manifest/Signed Playback Session, จุดหยุดล่าสุด (Playback Checkpoint), สถานะผ่านบทเรียน และสถานะการระงับเนื้อหาจาก /moderation มาจาก Server/Entitlement Service เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข, Enroller Lineage และ PDPA: ตรวจสอบการปลดล็อกตามสถานะคำสั่งซื้อแบบ Server-Side ไม่เปิดเผยข้อมูลส่วนตัวหรือคอมมิชชันลับ และคง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Learning Cinema & Syllabus Workbench):

Top Player Chrome Bar: ปุ่มกลับ /library, ชื่อคอร์สและบทเรียน (lessonId), ป้ายประเภท (COURSE / HYBRID), ตัวบอกความคืบหน้าโดยรวม, ปุ่มสลับโหมด Theater/Focus และปุ่มตรวจสอบใบรับรอง (/verify/certificate/[certificateNo])

Main Video Stage (Left/Center): เครื่องเล่นวิดีโอรองรับ Adaptive Bitrate, Subtitles/CC, Playback Speed (0.75x–2x), Picture-in-Picture, Dynamic Watermark แบบจาง (Mask ตาม PDPA เพื่อลดการบันทึกหน้าจอโดยไม่บดบังภาพ), ปุ่ม บทก่อนหน้า / บทถัดไป และแถบสรุป/เอกสารแนบใต้จอ

Right Syllabus & Notes Rail (Sticky): โครงสร้างโมดูลและบทเรียนทั้งหมด (แสดงสถานะจบแล้ว/กำลังเรียน/ล็อก), แท็บจดโน้ตตาม Timestamp ของบัญชี และลิงก์แชร์คอร์ส (/share)

Bottom Compliance & Escalation Strip: สถานะคำสั่งซื้อที่ปลดล็อก (เชื่อม /checkout/status), ปุ่มแจ้งปัญหาเสียง/ภาพ/สิทธิ์ (/dispute, /support) และลิงก์นโยบายความเป็นส่วนตัว (/consent)

Tablet (1024px — Adaptive Stage + Collapsible Syllabus):

Player ด้านบนเต็มความกว้าง + แท็บสลับระหว่าง สารบัญบทเรียน, โน้ตตามเวลา และ เอกสารประกอบ + Drawer ปุ่มไป /library หรือ /checkout/status

Mobile (390px — LINE Mini App Safe-Area Player):

Safe-Area Header + 16:9 Responsive Video Stage รองรับ Landscape Rotate + Segmented Controls (บทเรียน, โน้ต, รายละเอียด) + Sticky Bottom Control Bar (บทก่อนหน้า, ทำเครื่องหมาย/ถัดไป, กลับคลัง /library)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (พร้อมกดเล่นหรือแสดง Preview Guard), LOADING (Skeleton Player & Playback Handshake), SUCCESS (สตรีมพร้อม Sync Checkpoint แบบ Idempotent), ERROR (Session Expired, Forbidden/Not Cleared, Moderation Locked พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (issuePlaybackSession, saveLessonCheckpoint, createTimestampNote, claimLessonCompletion)

Entitlement, Watermark & Dispute Guard: หากคำสั่งซื้อไม่ผ่าน Cleared Order Rule 3 เงื่อนไข หรือเข้าสู่ DISPUTED ให้ปิดการสตรีมตัวเต็มทันทีและแสดงทางลัดไป /preview/[productId] (หากมีสิทธิ์ดูตัวอย่าง), /checkout/status, /dispute และ /consent

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /preview/[productId] — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /preview/[productId] - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 26 / 92: /preview/[productId] — หน้าแสดงตัวอย่างสินค้าและเนื้อหาก่อนตัดสินใจซื้อ (Product & Content Preview Vault — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้าก่อนหน้าในกลุ่ม 1–3, /library, /reader/[productId] และ /player/[lessonId] โดยใช้ URL ชุดเดียวกัน (/preview/[productId]) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ขอบเขตตัวอย่างที่อนุญาต (Sample Pages, Teaser Clips, Syllabus Highlights), Signed/Short-Lived Preview Token, ราคา/แคมเปญปัจจุบัน, ป้ายประเภทสินค้า (DIGITAL, PHYSICAL, HYBRID, COURSE, EBOOK) และสถานะการระงับจาก /moderation มาจาก Server/Contract เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Cleared Order Rule 3 เงื่อนไข, Enroller Lineage และ PDPA: คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยข้อมูลส่วนตัวหรือคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Preview Sandbox & Conversion Workbench):

Top Context & Shell Bar: ปุ่มกลับ /pdp/[slug] (หรือ /storefront), ชื่อเรื่องและป้ายประเภทสินค้า, Badge PREVIEW_ONLY, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มตะกร้า (/cart)

Left Interactive Sample Stage: สลับโหมดตัวอย่างตามประเภทสินค้า (Sample Pages / Excerpt สำหรับอีบุ๊ก/เอกสาร, Teaser Video / Clip สำหรับคอร์ส, Gallery / Spec Sheet สำหรับสินค้ากายภาพหรือ Hybrid) พร้อม Dynamic Watermark แบบจาง (Mask ตาม PDPA) และตัวบอกโควตาตัวอย่างที่เปิดดูได้

Right Conversion & Lineage Rail (Sticky): การ์ดราคา/โปรโมชันปัจจุบัน (เชื่อม /flash-sale หรือ /campaigns หากมี), ปุ่ม เพิ่มลงตะกร้า และ ซื้อทันที (/checkout), ทางลัดไป /share หรือ /share/preview, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มเข้าใช้งานเต็มหากมีสิทธิ์แล้ว (/reader/[productId], /player/[lessonId])

Tablet (1024px — Adaptive Preview + Drawer CTA):

พื้นที่ตัวอย่างด้านบน/ซ้าย + สรุปจุดเด่นและสารบัญย่อ + Drawer ด้านข้างสำหรับแชร์ลิงก์หรือเข้าสู่ /checkout

Mobile (390px — LINE Mini App Safe-Area Preview):

Safe-Area Header + Sample Media Stage แบบ Swipeable + แถบสรุปเงื่อนไขปลดล็อกสิทธิ์หลังคำสั่งซื้อเคลียร์ 3 เงื่อนไข + Sticky Bottom Conversion Bar (ดูรายละเอียด /pdp, แชร์, ซื้อเลย /checkout พร้อม Touch Target มาตรฐาน)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (พร้อมเปิดตัวอย่าง), LOADING (Skeleton Preview & Token Handshake), SUCCESS (แสดงตัวอย่างพร้อม Telemetry แบบ Idempotent), ERROR (Preview Unavailable, Moderation Locked, Expired Token พร้อม Retry และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (issuePreviewSession, trackSampleMilestone, addToCart)

Gate & Compliance Guard: หากสินค้าถูกระงับจาก /moderation ให้ปิดการแสดงตัวอย่างทันที, ป้องกันการ Bypass ไปสู่ /reader/[productId] หรือ /player/[lessonId] โดยไม่ผ่านการตรวจสอบสิทธิ์ฝั่ง Server และแนบลิงก์ขอความช่วยเหลือ (/support, /dispute) รวมถึงนโยบายความเป็นส่วนตัว (/consent)

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /verify/certificate/[certificateNo] — พิมพ์ยืนยันหรือระบุหน้าถัดไปได้เลยครับ

หน้าถัดไป (กลุ่มที่ 4 — คลังความรู้ / การเรียนรู้ / เนื้อหา): /verify/certificate/[certificateNo]- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 27 / 92: /verify/certificate/[certificateNo] — หน้าตรวจสอบความถูกต้องของใบรับรองดิจิทัล (Digital Certificate Verification & Provenance Portal — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–3, /library, /reader/[productId], /player/[lessonId] และ /preview/[productId] โดยใช้ URL ชุดเดียวกัน (/verify/certificate/[certificateNo]) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการรับรอง (VALID, REVOKED, EXPIRED, SUSPENDED_BY_MODERATION, NOT_FOUND), Cryptographic Hash/Signature Digest, วันที่ออกใบรับรอง, เงื่อนไขการปลดล็อกสิทธิ์ตาม Cleared Order Rule 3 เงื่อนไข และระดับการ Mask ข้อมูลผู้รับ มาจาก Server/Verification Service เท่านั้น ห้ามคำนวณส่วนลดหรือ CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: การตรวจสอบต้องเคารพความยินยอมและสิทธิ์การมองเห็นตาม PDPA (เช่น Mask ชื่อ/อีเมล/เลขบัตรของผู้ถือใบรับรองหากเปิดแบบสาธารณะหรือยังไม่ผ่านสิทธิ์) คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และห้ามเปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Certificate Trust & Provenance Workbench):

Top Context & Shell Bar: Breadcrumb (Verify / Certificate), หมายเลขใบรับรอง (certificateNo), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่ม Copy Verification Link

Left Certificate Preview & Trust Stage:

การ์ดใบรับรองสไตล์ Emerald/Gold Border บน Deep Navy Slate แสดงชื่อคอร์ส/หลักสูตร (COURSE / HYBRID), ผู้ให้บริการ (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), หมายเลข certificateNo, วันที่ออก/หมดอายุ และ QR/Hash Verification Badge (โหลด Artwork/Seal จาก Cloudflare R2)

Verification Verdict Banner: แสดงผลลัพธ์ชัดเจน (เช่น VERIFIED_AUTHENTIC, REVOKED, DISPUTED_HOLD) พร้อม verifiedAt และปุ่ม Re-verify Now (แนบ X-Idempotency-Key)

Right Cryptographic Metadata & Lineage Rail (Sticky):

ตาราง Digest/Checksum (แบบ Read-Only), สถานะคำสั่งซื้ออ้างอิงที่ผ่าน Cleared Order Rule 3 เงื่อนไข (Mask เลขที่ภายในตาม PDPA), ปุ่มกลับไป /library หรือ /player/[lessonId] (หากเป็นเจ้าของสิทธิ์), ปุ่มดาวน์โหลดสำเนา PDF/PNG (เฉพาะผู้มีสิทธิ์) และลิงก์แจ้งข้อโต้แย้ง/ขอความช่วยเหลือ (/dispute, /support, /consent)

Tablet (1024px — Adaptive Trust Card + Collapsible Audit Drawer):

การ์ดใบรับรองและ Verdict Badge ด้านบน + ปุ่มสลับดู รายละเอียดการรับรอง, หลักฐานการตรวจสอบ และ นโยบาย PDPA + Drawer สำหรับแชร์หรือยื่นตรวจสอบเพิ่มเติม

Mobile (390px — LINE Mini App Safe-Area Verifier):

Safe-Area Header + Status Pill + Certificate Preview แบบ Fit-to-Width + ช่องค้นหา/กรอก certificateNo เพื่อตรวจซ้ำ + Sticky Bottom Action Bar (ตรวจซ้ำ, แชร์ลิงก์ยืนยัน, กลับคลัง /library พร้อม Touch Target มาตรฐาน)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE (พร้อมกรอก/ยืนยัน certificateNo), LOADING (Skeleton Seal & Cryptographic Lookup), SUCCESS (แสดงผลลัพธ์การตรวจพร้อม traceId), ERROR (Invalid Format, Not Found, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในการเรียก API ที่อิงบริบทผู้ใช้หรือ Action ที่เปลี่ยนสถานะ (verifyCertificate, downloadCertificateCopy, reportCertificateIssue)

Anti-Forgery, Dispute & PDPA Guard: ป้องกันการปลอมแปลงสถานะฝั่ง Client, ซ่อนรายละเอียดผู้ถือสิทธิ์หากเข้าสู่สถานะ DISPUTED หรือถูกระงับจาก /moderation จนกว่าจะผ่านการตรวจสอบตาม Cleared Order Rule 3 เงื่อนไข และแสดงช่องทางขอความช่วยเหลือที่ /support หรือ /consent

หน้าถัดไป (เริ่มกลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 ที่ต้องการให้ลงรายละเอียดได้เลยครับ

หน้าถัดไป (เริ่มกลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม) - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 28 / 92: /account (หรือ /profile) — ศูนย์บัญชี โปรไฟล์ และความปลอดภัยเบื้องต้น (Account, Profile & Security Hub — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 (/maintenance, /sandbox, /storefront, /catalog, /search, /pdp/[slug], /recommendations, /flash-sale, /campaigns, /share, /share/preview, /cart, /checkout, /checkout/slip-upload, /checkout/status, /dispute, /library, /reader/[productId], /player/[lessonId], /preview/[productId], /verify/certificate/[certificateNo]) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ระดับการยืนยันตัวตน (KYC/e-KYC), สถานะ 2FA, Persona ที่ได้รับอนุญาต, ข้อมูลที่อยู่จัดส่ง/ใบกำกับภาษี, สถานะความยินยอม PDPA และสถานะการระงับจาก /moderation มาจาก Server/Identity Service เท่านั้น ห้ามแก้ไขสิทธิ์หรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: แสดงข้อมูลส่วนบุคคลแบบ Mask ตามสิทธิ์ ไม่เปิดเผยคอมมิชชันลับหรือรหัสอ้างอิงภายในเกินขอบเขต และคง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Identity, Security & Governance Workbench):

Top Context & Shell Bar: ชื่อหน้า /account, ป้าย Persona ปัจจุบัน, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): โปรไฟล์ & ตัวตน, ความปลอดภัย & 2FA, ความยินยอม & PDPA, บัญชีรับเงิน/ที่อยู่, เซสชัน & อุปกรณ์ และทางลัดกลับไป /library หรือ /checkout/status

Center Account Overview & Cards:

Identity & Verification Card: แสดงสถานะ KYC, Line/OAuth Binding, Display Name และปุ่มอัปเดตข้อมูล (แนบ X-Idempotency-Key)

Security Posture Card: สถานะ 2FA (X-2FA-Verified), รหัสผ่าน/Passkey, รายการเซสชันที่ใช้งานอยู่ และปุ่มเพิกถอนเซสชันอื่น

PDPA & Consent Summary: สถานะความยินยอมแยกตามหมวด (Marketing, Analytics, Line Flex Notification, Data Sharing) พร้อมปุ่มจัดการต่อที่ /consent

Lineage & Order Health Card: สรุปสถานะความสอดคล้องของ Lineage (Read-Only Safe Badge) และลิงก์ไป /checkout/status หรือ /dispute

Right Compliance & Support Rail (Sticky): Checklist ความปลอดภัย, คำเตือนการหมุนเวียน Token/Secret (กรณีตรวจพบความเสี่ยง), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มขอความช่วยเหลือ (/support)

Tablet (1024px — Adaptive Hub + Section Drawer):

แถบสลับหมวดกลุ่มที่ 5 แบบ Horizontal + Grid 2 คอลัมน์สำหรับ Identity/Security/PDPA + Drawer ด้านข้างสำหรับดูรายละเอียดเซสชัน

Mobile (390px — LINE Mini App Safe-Area Account Hub):

Safe-Area Header + Profile Summary Pill + Accordion/List Cards สำหรับแต่ละหมวด (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ความปลอดภัย, ความยินยอม, คลัง /library, ร้านค้า /storefront)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Profile & Security Matrix), SUCCESS, ERROR (พร้อม Retry, Re-auth/2FA Prompt และ traceId)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทบัญชีหรือ Action ที่เปลี่ยนสถานะ (updateProfile, toggle2fa, revokeSession, exportPdpaSnapshot)

Step-Up Auth & Audit Guard: บังคับยืนยันตัวตนขั้นสูง (Step-Up / 2FA) ก่อนเปลี่ยนข้อมูลสำคัญหรือเพิกถอนสิทธิ์, บันทึก Audit Event แบบ Append-Only และซ่อนส่วนที่ถูกจำกัดจาก /moderation

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): /consent (หรือระบุ Route ถัดไปในกลุ่ม 5 ที่ต้องการให้ลงรายละเอียดได้เลยครับ)

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): /consent- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้ 

หน้า 29 / 92: /consent — ศูนย์จัดการความยินยอม PDPA และความเป็นส่วนตัว (PDPA Consent & Privacy Governance Console — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และ /account โดยใช้ URL ชุดเดียวกัน (/consent) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: รายการฐานทางกฎหมาย (Legal Basis: Consent, Contract, Legal Obligation, Legitimate Interest), เวอร์ชันนโยบาย, สถานะ Opt-in/Opt-out ปัจจุบัน, สิทธิ์ Data Subject Rights (DSAR: Access, Rectification, Portability, Erasure/Restriction) และเงื่อนไขการระงับจาก /moderation มาจาก Server/Consent Registry เท่านั้น ห้ามแก้สถานะความยินยอมหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปลี่ยนแปลงความยินยอมต้องสร้าง Consent Receipt / Audit Log แบบ Append-Only และ Idempotent ห้ามลบประวัติเดิม คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับหรือข้อมูลส่วนบุคคลของผู้ใช้อื่น

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Consent Matrix, DSAR & Audit Workbench):

Top Context & Shell Bar: ชื่อหน้า /consent, ป้าย Persona ปัจจุบัน, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, หมวด ความยินยอมรายวัตถุประสงค์, คำขอ DSAR & ส่งออกข้อมูล, ประวัติใบรับความยินยอม (Receipts) และ ข้อยกเว้นตามกฎหมาย/คำสั่งซื้อ

Center Consent & DSAR Stage:

Purpose Toggle Matrix: แยกสวิตช์ชัดเจนตามวัตถุประสงค์ (LINE Flex & Order Alerts, Product Recommendations, Analytics & Telemetry, Marketing Campaigns, 3P Brand/Creator Handoff) พร้อมแสดงขอบเขตข้อมูลที่ประมวลผลและผลกระทบหากปิดใช้งาน (เช่น การปิดบางรายการไม่กระทบ Cleared Order Rule 3 เงื่อนไข หรือการเข้าถึง /library)

DSAR Action Cards: ปุ่ม ขอสำเนาข้อมูล (Export), ขอแก้ไขข้อมูล (เชื่อม /account), ขอจำกัดการประมวลผล / ลบตามเกณฑ์ (พร้อมแจ้งเงื่อนไขเก็บรักษาหลักฐานทางการเงิน/สลิป HR-06 ตามกฎหมาย)

Consent Receipt Ledger (Read-Only): ตาราง receiptId, policyVersion, action, channel, timestamp แบบ Mask ตาม PDPA

Right Compliance & Escalation Rail (Sticky): สรุปสถานะ 2FA (X-2FA-Verified), แจ้งเตือนเมื่อการถอนความยินยอมบางอย่างต้องทำ Step-Up Auth, ลิงก์ไป /checkout/status หรือ /dispute และปุ่มขอความช่วยเหลือ (/support)

Tablet (1024px — Adaptive Governance Matrix):

แท็บสลับระหว่าง วัตถุประสงค์ความยินยอม, คำขอ DSAR และ ประวัติ Receipt + Drawer ด้านข้างสำหรับดูรายละเอียดข้อกำหนดทางกฎหมายของ Tenant

Mobile (390px — LINE Mini App Safe-Area Consent Console):

Safe-Area Header + Policy Version Pill + Toggle Cards ขนาด Touch Target มาตรฐาน + Sticky Bottom Action Bar (บันทึกความยินยอม, กลับ /account, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Matrix & Receipt Sync), SUCCESS (แสดง receiptId และ traceId), ERROR (Step-Up Required, Policy Version Conflict, Rate Limited พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่เปลี่ยนสถานะ (updateConsentPurpose, createDsarRequest, downloadConsentReceipt)

Legal Hold, Step-Up & Dispute Guard: ป้องกันการลบข้อมูลที่อยู่ระหว่าง DISPUTED หรือผูกกับ Append-Only Financial Ledger, แสดงเหตุผลระดับปลอดภัยตาม PDPA เมื่อถูกจำกัดจาก /moderation และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 (เช่น /security หรือ /privacy/dsar) ได้เลยครับ

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): /security - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 30 / 92: /security — ศูนย์ความปลอดภัย การยืนยันตัวตน และควบคุมเซสชัน (Account Security, Step-Up Auth & Session Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4, /account และ /consent โดยใช้ URL ชุดเดียวกัน (/security) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ระดับความเสี่ยงบัญชี (Risk Posture), สถานะ 2FA/Passkey/TOTP, นโยบาย Step-Up Auth, รายการเซสชัน/อุปกรณ์ที่เข้าสู่ระบบ, สถานะการระงับจาก /moderation และเหตุการณ์เตือนภัย มาจาก Server/Security Service เท่านั้น ห้ามแก้สถานะความปลอดภัยหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการหมุนเวียน Key/Token, เพิกถอนเซสชัน หรือเปิด-ปิด 2FA ต้องบันทึก Audit Log แบบ Append-Only และ Idempotent ห้ามลบประวัติเดิม Mask IP/Fingerprint/Device ID ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Security Posture, Auth Factors & Session Workbench):

Top Context & Shell Bar: ชื่อหน้า /security, ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account และ /consent, หมวด ปัจจัยยืนยันตัวตน (2FA / Passkey), เซสชันและอุปกรณ์, API / Webhook / PAT Hygiene, ประวัติความปลอดภัย (Audit) และ การระงับฉุกเฉิน

Center Security Stage:

Auth Factors & Step-Up Matrix: จัดการ TOTP/Authenticator, Passkey/Biometric, LINE Binding และนโยบายบังคับ Step-Up ก่อนทำรายการสำคัญ (เช่น ถอน/เปลี่ยนบัญชีรับเงิน/แก้ขอบเขตสิทธิ์)

Active Sessions & Devices Table: แสดง deviceLabel, channel (Web / LIFF), region (แบบ Mask), lastSeen, สถานะปัจจุบัน และปุ่ม เพิกถอนเซสชัน หรือ ออกจากระบบทุกอุปกรณ์อื่น

Credential Hygiene & Rotation Card: แจ้งเตือนการหมุนเวียน/เพิกถอน Token หรือ Secret ที่อาจรั่วไหล (เช่น GitHub PAT หรือ Key ภายนอกที่เคยพบในเอกสาร/ระบบ) พร้อมปุ่ม Rotate / Revoke ที่ต้องผ่าน Step-Up Auth

Append-Only Security Events: ตารางเหตุการณ์ล็อกอินล้มเหลว, การเปลี่ยนปัจจัย 2FA และคำขอปลดล็อก (Read-Only)

Right Compliance & Escalation Rail (Sticky): Security Score/Checklist (อิง Server Policy), ทางลัดไป /consent (จัดการ PDPA/DSAR), ลิงก์ตรวจสอบคำสั่งซื้อ/ข้อพิพาท (/checkout/status, /dispute) และปุ่มขอความช่วยเหลือฉุกเฉิน (/support)

Tablet (1024px — Adaptive Security Matrix):

การ์ดสรุปสถานะ 2FA ด้านบน + แท็บสลับระหว่าง 2FA & Passkey, เซสชัน และ Audit Log + Drawer ปุ่มเพิกถอนเซสชันหรือหมุนเวียน Token

Mobile (390px — LINE Mini App Safe-Area Security Console):

Safe-Area Header + 2FA Status Pill + Accordion สำหรับแต่ละปัจจัยยืนยันตัวตนและรายการอุปกรณ์ (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยัน 2FA, เพิกถอนเซสชันอื่น, กลับ /account)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Factors & Session Table), SUCCESS (แสดงผลลัพธ์พร้อม traceId), ERROR (Step-Up Required, Challenge Expired, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (enroll2fa, verifyStepUp, revokeSession, rotateCredential, freezeAccount)

Zero-Trust, Replay & Dispute Guard: บังคับ Idempotency + Anti-Replay สำหรับ Challenge/OTP, แจ้งเตือนชัดเจนว่าห้ามส่งรหัส/OTP/Token ผ่านช่องทางไม่ปลอดภัย, เคารพ Cleared Order Rule 3 เงื่อนไข โดยไม่ไปแก้ยอด Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 (เช่น /security/sessions หรือ /privacy/dsar) ได้เลยครับ

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): /security/sessions - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 31 / 92: /security/sessions — ศูนย์จัดการเซสชัน อุปกรณ์ และประวัติการเข้าสู่ระบบ (Active Sessions, Device Registry & Token Hygiene — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4, /account, /consent และ /security โดยใช้ URL ชุดเดียวกัน (/security/sessions) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: รายการเซสชันที่กำลังทำงาน (Active Sessions), อุปกรณ์ที่ผูกไว้, สถานะ Refresh/Access Token, ระดับความเสี่ยงของเซสชัน (TRUSTED, NEW_DEVICE, SUSPICIOUS, STEP_UP_REQUIRED), สถานะการระงับจาก /moderation และระยะเวลาหมดอายุ (TTL) มาจาก Server/Session Registry เท่านั้น ห้ามแก้สถานะเซสชันหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเพิกถอนเซสชัน (Revoke), การบังคับ Sign-Out ทุกอุปกรณ์ หรือการหมุนเวียน Token ต้องบันทึก Audit Event แบบ Append-Only และ Idempotent ห้ามลบประวัติเดิม Mask IP Address, Device Fingerprint, User-Agent และ LINE/OAuth Identifier ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Session Telemetry, Device Matrix & Revocation Workbench):

Top Context & Shell Bar: Breadcrumb (Security / Sessions), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent และ /security, ตัวกรองกลุ่มเซสชัน (ทั้งหมด, Web Portal, LINE LIFF / Mini App, API/Webhook Client, ต้องยืนยัน Step-Up) และปุ่ม รีเฟรชสถานะล่าสุด

Center Session & Device Stage:

Current Session Spotlight Card: แสดงเซสชันปัจจุบันพร้อมป้าย THIS_DEVICE, ช่องทาง, เวลาเริ่มเซสชัน, เวลาหมดอายุ และปุ่ม Rotate Session Token

Active Sessions Table / Cards: คอลัมน์ Device / Client, Channel & Surface, Masked Region / IP, Last Activity, Risk Badge, Auth Assurance (2FA / Passkey / LIFF) และปุ่ม Action (เพิกถอนเซสชัน, ดูรายละเอียด)

Bulk Revocation & Hygiene Bar: ปุ่ม ออกจากระบบทุกอุปกรณ์อื่น และ บังคับเพิกถอนทุกเซสชัน (รวมปัจจุบัน) ที่ต้องผ่าน Step-Up Auth พร้อมคำเตือนผลกระทบต่องานที่ค้างอยู่ใน /checkout/slip-upload หรือ /library

Revoked & Historical Session Log (Append-Only Read-Only): ตารางประวัติเซสชันที่หมดอายุหรือถูกเพิกถอน (sessionHash, revokedReason, actor, timestamp)

Right Compliance & Escalation Rail (Sticky): สรุปจำนวนเซสชันที่เปิดอยู่, คำเตือนการหมุนเวียน Credential/PAT ภายนอกที่อาจรั่วไหล, ลิงก์ไป /checkout/status หรือ /dispute และปุ่มแจ้งเหตุฉุกเฉิน (/support)

Tablet (1024px — Adaptive Session Matrix):

การ์ดเซสชันปัจจุบันด้านบน + แท็บสลับระหว่าง เซสชันที่ใช้งาน และ ประวัติการเพิกถอน + Slide-Over Drawer สำหรับตรวจ Metadata ของอุปกรณ์และกดเพิกถอน

Mobile (390px — LINE Mini App Safe-Area Session Manager):

Safe-Area Header + Risk Summary Pill + Session Cards แบบ Compact ที่แยกปุ่มเพิกถอนให้มี Touch Target มาตรฐาน + Sticky Bottom Action Bar (ออกจากระบบอื่น, กลับ /security, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Session Table & Token Sync), SUCCESS (แสดงผลลัพธ์การเพิกถอน/หมุนเวียนพร้อม traceId), ERROR (Step-Up Required, Session Not Found, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (listSessions, revokeSession, revokeOtherSessions, rotateSessionToken, flagSuspiciousSession)

Replay, Step-Up & Dispute Guard: ป้องกันการเพิกถอนซ้ำด้วย X-Idempotency-Key, บังคับ Step-Up Auth ก่อนเพิกถอนแบบกลุ่มหรือหมุนเวียน Token, เคารพ Cleared Order Rule 3 เงื่อนไข โดยไม่กระทบ Ledger การเงิน และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 (เช่น /privacy/dsar หรือ /security/devices) ได้เลยครับ

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): /privacy/dsar- สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 32 / 92: /privacy/dsar — ศูนย์ยื่นและติดตามคำขอใช้สิทธิเจ้าของข้อมูล PDPA (Data Subject Access Request & Portability Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4, /account, /consent, /security และ /security/sessions โดยใช้ URL ชุดเดียวกัน (/privacy/dsar) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ประเภทคำขอ DSAR (ACCESS, RECTIFICATION, PORTABILITY, ERASURE, RESTRICTION, OBJECTION), สถานะการพิจารณา (SUBMITTED, IDENTITY_VERIFIED, LEGAL_HOLD, IN_PROGRESS, COMPLETED, PARTIALLY_DENIED), กำหนดเวลาตามกฎหมาย (SLA Countdown), ขอบเขตข้อมูลที่ติด Legal Hold และสถานะการระงับจาก /moderation มาจาก Server/Privacy Registry เท่านั้น ห้ามคำนวณสิทธิ์ส่วนลด/CV/PV หรือปลดล็อกการลบข้อมูลฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกคำขอ DSAR การอัปโหลดหลักฐานยืนยันตัวตน และการส่งมอบแพ็กเกจข้อมูลต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลส่วนบุคคลและรหัสภายในตามสิทธิ์ คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — DSAR Intake, Legal-Hold Inspector & Fulfillment Workbench):

Top Context & Shell Bar: Breadcrumb (Privacy / DSAR), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security และ /security/sessions, ตัวกรองคำขอ (ทั้งหมด, รอดำเนินการ, ติด Legal Hold, พร้อมดาวน์โหลด, เสร็จสิ้น) และปุ่ม สร้างคำขอใหม่

Center Intake & Queue Stage:

New DSAR Wizard / Form Card: เลือกสิทธิ PDPA, เลือกขอบเขตข้อมูล (โปรไฟล์, ประวัติคำสั่งซื้อ/สลิป, บันทึกการอ่าน/เรียน /library, Log ความยินยอม /consent), ระบุเหตุผล/รายละเอียด และปุ่ม ส่งคำขออย่างเป็นทางการ (แนบ X-Idempotency-Key)

Legal Hold & Financial Retention Notice: แสดงรายการที่ติดข้อยกเว้นตามกฎหมายหรือ Cleared Order Rule 3 เงื่อนไข (เช่น หลักฐานสลิป/HR-06 ±5%, Ledger การเงินแบบ Append-Only, เคสที่อยู่ระหว่าง /dispute)

DSAR Request Ledger Table: แสดง dsarId, rightType, status, slaDeadline, packageExpiry (สำหรับไฟล์ส่งออกผ่าน Cloudflare R2 แบบ Signed Link) และปุ่ม ดูไทม์ไลน์ / ดาวน์โหลดแพ็กเกจ / ยกเลิกคำขอ

Right Compliance & Escalation Rail (Sticky): สถานะ Step-Up Auth, คำแนะนำการตรวจสอบแพ็กเกจข้อมูลก่อนเปิดใช้งาน, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มขอความช่วยเหลือ (/support)

Tablet (1024px — Adaptive DSAR Matrix):

การ์ดสรุป SLA และ Legal Hold ด้านบน + แท็บสลับระหว่าง ยื่นคำขอใหม่, รายการคำขอ และ แพ็กเกจส่งออก + Slide-Over Drawer สำหรับดูรายละเอียดเหตุผลทางกฎหมาย

Mobile (390px — LINE Mini App Safe-Area DSAR Console):

Safe-Area Header + Status Pill + Accordion สำหรับแต่ละประเภทสิทธิและรายการคำขอ (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยื่นคำขอ DSAR, กลับ /consent, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Queue & SLA Sync), SUCCESS (แสดง dsarId และ traceId), ERROR (Step-Up Required, Duplicate Active Request, Legal Hold Conflict, Rate Limited พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (createDsarRequest, issueExportDownloadUrl, cancelDsarRequest, acknowledgeLegalHold)

Step-Up, Legal-Hold & Anti-Tamper Guard: บังคับ Step-Up Auth ก่อนขอ Export หรือ Erasure, บล็อกการลบข้อมูลที่ผูกกับ Append-Only Ledger หรือ DISPUTED Order โดยแสดงเหตุผลระดับปลอดภัยตาม PDPA และแนบ traceId สำหรับส่งต่อ /support

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 (หรือแจ้งหากต้องการปิดกลุ่ม 5 แล้วข้ามไปกลุ่มถัดไป) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 33 / 92: /security/audit — ศูนย์บันทึกตรวจสอบความปลอดภัยและเหตุการณ์ระบบ (Security Audit Log & Append-Only Forensics Console — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4, /account, /consent, /security, /security/sessions และ /privacy/dsar โดยใช้ URL ชุดเดียวกัน (/security/audit) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: รายการเหตุการณ์ตรวจสอบ (AUTH_LOGIN, STEP_UP_CHALLENGE, SESSION_REVOKED, CONSENT_UPDATED, DSAR_REQUESTED, SLIP_VERIFIED, DISPUTE_OPENED, MODERATION_FLAG), Hash Chain/Digest, สถานะการระงับจาก /moderation และระดับสิทธิ์การมองเห็น มาจาก Server/Audit Ledger เท่านั้น ห้ามแก้ไข ลบ หรือคำนวณยอด/ส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกแถวในตารางเป็น Read-Only แบบ Append-Only มีป้ายระบุการ Mask ข้อมูลส่วนบุคคล (IP, Device Fingerprint, Actor ID, Bank Account) ตามสิทธิ์ คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Forensics Timeline, Filter Workbench & Evidence Inspector):

Top Context & Shell Bar: Breadcrumb (Security / Audit), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Filter & Facet Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions และ /privacy/dsar, กรองตามหมวดเหตุการณ์ (Authentication, Sessions, Consent/DSAR, Order/Slip HR-06, Dispute, Moderation), ช่วงเวลา และระดับความรุนแรง (INFO, WARN, CRITICAL) พร้อมปุ่ม ล้างตัวกรอง

Center Audit Stream & Ledger Table:

Integrity Summary Banner: แสดงสถานะการตรวจสอบ Digest/Chain ล่าสุด (Read-Only) และเวลา Sync ล่าสุดจาก Server

Event Rows / Expandable Cards: แสดง eventId, traceId, category, outcome (ALLOWED, DENIED, STEP_UP_REQUIRED), surface (WEB / LIFF), maskedActor, timestamp และปุ่ม ตรวจรายละเอียด (Inspector)

Export Action Strip: ปุ่ม ส่งออกรายงานตรวจสอบ (Redacted JSON/CSV) ที่ต้องผ่าน Step-Up Auth และแนบ X-Idempotency-Key

Right Inspector & Escalation Rail (Sticky): แสดง Metadata ของเหตุการณ์ที่เลือก (Context Headers แบบ Redacted, Policy Rule ที่ทำงาน, ลิงก์โยงไป /checkout/status, /dispute, /privacy/dsar หรือ /verify/certificate/[certificateNo]) และปุ่มแจ้งเหตุฉุกเฉิน (/support)

Tablet (1024px — Adaptive Audit Matrix):

แถบ Filter Chips ด้านบน + Stream เหตุการณ์แบบ 2 คอลัมน์/การ์ด + Slide-Over Drawer สำหรับเปิด Inspector ดู traceId และ Policy Context

Mobile (390px — LINE Mini App Safe-Area Audit Viewer):

Safe-Area Header + Risk/Count Pills + Compact Event Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (กรองเหตุการณ์, ส่งออก (2FA), กลับ /security)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Ledger & Cursor Pagination), SUCCESS (แสดงรายการพร้อม traceId), ERROR (Step-Up Required, Cursor Expired, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (queryAuditEvents, exportAuditReport, acknowledgeSecurityAlert)

Immutability, Step-Up & Dispute Guard: ป้องกันการแก้/ลบประวัติฝั่ง Client, บังคับ Step-Up Auth ก่อน Export หลักฐาน, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%) เมื่ออ้างอิงเหตุการณ์สลิปหรือข้อพิพาท

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 (หรือแจ้งหากต้องการปิดกลุ่ม 5 แล้วเริ่มกลุ่มที่ 6) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 34 / 92: /security/devices — ศูนย์จัดการอุปกรณ์ที่เชื่อถือได้และลายเซ็นฮาร์ดแวร์ (Trusted Devices & Hardware Attestation Registry — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4, /account, /consent, /security, /security/sessions, /privacy/dsar และ /security/audit โดยใช้ URL ชุดเดียวกัน (/security/devices) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการรับรองอุปกรณ์ (TRUSTED, PENDING_ATTESTATION, UNVERIFIED, COMPROMISED, REVOKED), ระดับ Passkey/Biometric Binding, ขีดจำกัดจำนวนอุปกรณ์ต่อ Persona, สถานะการระงับจาก /moderation และระยะเวลาหมดอายุของ Trust Lease มาจาก Server/Device Registry เท่านั้น ห้ามแก้สถานะความน่าเชื่อถือหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการผูกอุปกรณ์ (Enroll), เพิกถอน (Revoke), เปลี่ยนชื่อแสดงผล หรือรายงานอุปกรณ์สูญหาย ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบประวัติเดิม Mask Serial/Fingerprint/MAC/IP/LINE ID ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Hardware Attestation, Device Inventory & Lockdown Workbench):

Top Context & Shell Bar: Breadcrumb (Security / Devices), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar และ /security/audit, ตัวกรองกลุ่มอุปกรณ์ (ทั้งหมด, Trusted, Pending Attestation, Revoked / Lost, Web / Desktop, LINE Mini App / Mobile) และปุ่ม ลงทะเบียนอุปกรณ์ใหม่ (ผ่าน Step-Up Auth)

Center Device Stage:

Current Hardware Spotlight Card: แสดงอุปกรณ์ปัจจุบันพร้อมป้าย CURRENT_DEVICE, ระดับ Passkey/Platform Authenticator, วันที่ผูก, Last Attested และปุ่ม Re-Attest Now

Registered Devices Table / Cards: คอลัมน์ Device Label, OS / Surface, Masked Fingerprint, Passkey Status, Active Sessions Count, Trust State และปุ่ม Action (เปลี่ยนชื่อ, เพิกถอนอุปกรณ์, แจ้งสูญหาย/ล็อกทันที)

Lost-Device Lockdown & Token Hygiene Panel: ชุดคำสั่งฉุกเฉินเมื่ออุปกรณ์หาย (ยกเลิก Trust + Revoke ทุก Session ของอุปกรณ์นั้น + แจ้งเตือนหมุนเวียน Secret/PAT ที่เกี่ยวข้อง) ที่ต้องผ่าน Step-Up Auth

Device Lifecycle History (Append-Only Read-Only): ตาราง deviceHash, eventType, actor, reasonCode, timestamp

Right Compliance & Escalation Rail (Sticky): โควตาอุปกรณ์ที่อนุญาตตามนโยบาย Tenant, คำเตือนความปลอดภัยเมื่อเปลี่ยนเครื่อง, ลิงก์ตรวจสอบคำสั่งซื้อ/ข้อพิพาท (/checkout/status, /dispute) และปุ่มแจ้งเหตุฉุกเฉิน (/support)

Tablet (1024px — Adaptive Device Matrix):

การ์ดอุปกรณ์ปัจจุบันด้านบน + แท็บสลับระหว่าง รายการอุปกรณ์ และ ประวัติการผูก/เพิกถอน + Slide-Over Drawer สำหรับตรวจรายละเอียด Attestation และกดล็อกอุปกรณ์

Mobile (390px — LINE Mini App Safe-Area Device Manager):

Safe-Area Header + Device Quota Pill + Cards อุปกรณ์แบบ Compact (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ผูกอุปกรณ์, ล็อกเครื่องอื่น, กลับ /security)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Registry & Attestation Handshake), SUCCESS (แสดงผลลัพธ์พร้อม traceId), ERROR (Step-Up Required, Quota Exceeded, Attestation Failed, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (enrollDevice, attestDevice, renameDevice, revokeDevice, reportDeviceLost)

Attestation, Step-Up & Dispute Guard: ป้องกันการ Enroll/Revoke ซ้ำด้วย X-Idempotency-Key, บังคับ Step-Up Auth ก่อนเพิกถอนหรือแจ้งสูญหาย, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%) โดยไม่กระทบ Ledger การเงิน และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 (หรือแจ้งหากต้องการปิดกลุ่ม 5 แล้วข้ามไปกลุ่มถัดไป) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 35 / 92: /security/alerts — ศูนย์แจ้งเตือนภัยคุกคามและเหตุการณ์ด้านความปลอดภัย (Security Alerts & Incident Triage Console — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4, /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit และ /security/devices โดยใช้ URL ชุดเดียวกัน (/security/alerts) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ระดับความรุนแรงของแจ้งเตือน (LOW, MEDIUM, HIGH, CRITICAL), สถานะการรับมือ (OPEN, ACKNOWLEDGED, STEP_UP_PENDING, MITIGATED, RESOLVED, SUPPRESSED), นโยบายการระงับจาก /moderation และคำแนะนำการกู้คืน มาจาก Server/Threat Engine เท่านั้น ห้ามแก้สถานะแจ้งเตือนหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการ Acknowledge, Escalate หรือ Trigger Lockdown ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask IP/Device/Account/Token ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Threat Triage, Containment & Evidence Workbench):

Top Context & Shell Bar: Breadcrumb (Security / Alerts), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Filter & Severity Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit และ /security/devices, กรองตาม Severity, ประเภทภัย (Impossible Travel, Unrecognized Device, Slip/Payment Anomaly, Credential/PAT Exposure, Policy/Moderation Flag) และสถานะการรับมือ

Center Alert Feed & Containment Stage:

Active Threat Summary Strip: แสดงจำนวน CRITICAL/OPEN Alerts, เวลา Sync ล่าสุด และปุ่ม Run Containment Checklist

Alert Cards / Triage Rows: แสดง alertId, traceId, category, affectedSurface (WEB / LIFF / API), maskedContext, recommendedAction และปุ่ม (Acknowledge, Revoke Session, Lock Device, Rotate Key)

Containment Action Drawer/Panel: รวมปุ่มฉุกเฉินที่บังคับ Step-Up Auth (เชื่อม /security/sessions และ /security/devices สำหรับการตัดเซสชัน/ล็อกเครื่องทันที)

Right Inspector & Escalation Rail (Sticky): แสดง Timeline ของ Alert ที่เลือก (Append-Only Read-Only), ลิงก์โยงไป /checkout/status หรือ /dispute (หากเกี่ยวกับธุรกรรม/สลิป HR-06 ±5%), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มเปิดเคสด่วนที่ /support

Tablet (1024px — Adaptive Triage Matrix):

แถบ Severity Chips ด้านบน + Feed การแจ้งเตือนแบบ 2 คอลัมน์/การ์ด + Slide-Over Drawer สำหรับทำ Containment Action

Mobile (390px — LINE Mini App Safe-Area Alert Console):

Safe-Area Header + Critical Count Pill + Compact Alert Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (Acknowledge, ล็อกฉุกเฉิน (2FA), กลับ /security)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Feed & Containment Handshake), SUCCESS (แสดงผลลัพธ์พร้อม traceId), ERROR (Step-Up Required, Stale Alert Version, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeAlert, triggerAlertContainment, escalateAlertToSupport, suppressAlertWithPolicy)

Containment, Replay & Dispute Guard: ป้องกันการ Acknowledge/Lock ซ้ำด้วย X-Idempotency-Key, บังคับ Step-Up Auth สำหรับการระงับระดับสูง, เคารพ Cleared Order Rule 3 เงื่อนไข โดยไม่ไปแก้ยอด Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 5 — บัญชี / โปรไฟล์ / ความปลอดภัย / ความยินยอม): ระบุ Route ถัดไปในกลุ่ม 5 (เช่น /security/recovery หรือแจ้งหากต้องการปิดกลุ่ม 5 แล้วเริ่มกลุ่มที่ 6) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 36 / 92: /security/recovery — ศูนย์กู้คืนบัญชีและรหัสสำรองฉุกเฉิน (Account Recovery, Backup Codes & Step-Up Restoration Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4, /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices และ /security/alerts โดยใช้ URL ชุดเดียวกัน (/security/recovery) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการกู้คืน (READY, COOLDOWN_ACTIVE, CODES_EXHAUSTED, STEP_UP_REQUIRED, LOCKED_BY_MODERATION), จำนวนรหัสสำรองที่เหลือ, นโยบายช่วงรอ (Cooling-Off Period), ช่องทางสำรองที่ผูกไว้ และสถานะการระงับจาก /moderation มาจาก Server/Recovery Service เท่านั้น ห้ามคำนวณสิทธิ์ส่วนลด/CV/PV หรือปลดล็อกบัญชีฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการสร้างชุดรหัสสำรองใหม่ (Regenerate), การใช้รหัสกู้คืน, การเปลี่ยนช่องทางสำรอง หรือการเปิดคำขอปลดล็อกต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask อีเมล/เบอร์โทร/LINE ID/Recovery Digest ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Recovery Readiness, Backup Codes & Cooling-Off Workbench):

Top Context & Shell Bar: Breadcrumb (Security / Recovery), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices และ /security/alerts, แท็บย่อย (รหัสสำรองฉุกเฉิน, ช่องทางสำรอง, คำขอปลดล็อก/Cooling-Off, ประวัติการใช้สิทธิ์กู้คืน)

Center Recovery Stage:

Recovery Readiness Banner: สรุปว่าบัญชีพร้อมกู้คืนระดับใด (Passkey + TOTP + Backup Codes + Verified Contact) พร้อมตัวนับถอยหลังหากมี Cooling-Off Period

Backup Codes Vault Card: แสดงจำนวนรหัสที่ใช้งานได้ (ไม่แสดง Plaintext ซ้ำหลังออกจากหน้าสร้าง), ปุ่ม สร้างชุดรหัสสำรองใหม่ (บังคับ Step-Up Auth + แนบ X-Idempotency-Key), ปุ่ม ดาวน์โหลด/พิมพ์แบบ Redacted Header และคำเตือนห้ามเก็บในไฟล์ Plaintext ที่ซิงก์สาธารณะ

Secondary Channels & Guardian/Escalation Card: จัดการช่องทางยืนยันสำรอง (Mask ตาม PDPA) และปุ่ม เริ่มกระบวนการกู้คืน/ยืนยันตัวตน กรณีเสียอุปกรณ์หลักทั้งหมด

Recovery Audit Log (Append-Only Read-Only): ตาราง recoveryEventId, method, outcome, maskedChannel, timestamp

Right Compliance & Escalation Rail (Sticky): Checklist ความปลอดภัยหลังกู้คืน (บังคับให้ไปตรวจ /security/sessions และ /security/devices ทันที), ลิงก์ตรวจสอบคำสั่งซื้อ/ข้อพิพาท (/checkout/status, /dispute), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มแจ้งเหตุฉุกเฉิน (/support)

Tablet (1024px — Adaptive Recovery Matrix):

Readiness Banner ด้านบน + แท็บสลับระหว่าง Backup Codes, Recovery Channels และ Recovery Log + Slide-Over Drawer สำหรับยืนยัน Step-Up Auth

Mobile (390px — LINE Mini App Safe-Area Recovery Console):

Safe-Area Header + Readiness Pill + Compact Cards สำหรับรหัสสำรองและช่องทางกู้คืน (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (สร้างรหัสสำรอง, ตรวจเซสชัน, กลับ /security)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Vault & Policy Handshake), SUCCESS (แสดงผลลัพธ์พร้อม traceId), ERROR (Step-Up Required, Cooldown Active, Code Already Used, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (regenerateBackupCodes, verifyRecoveryCode, updateRecoveryChannel, initiateAccountRestoration)

Anti-Replay, Step-Up & Dispute Guard: บังคับ Single-Use + X-Idempotency-Key สำหรับรหัสกู้คืน, เคารพ Cooling-Off Policy ของ Server เพื่อป้องกัน Account Takeover, ไม่กระทบ Cleared Order Rule 3 เงื่อนไข หรือยอด Ledger การเงิน และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 5 / เตรียมเข้ากลุ่มที่ 6): ระบุ Route ถัดไปในกลุ่ม 5 หากยังมีเหลือ หรือยืนยันเพื่อเริ่มกลุ่มถัดไปได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 37 / 92: /support (หรือ /security/support) — ศูนย์ขอความช่วยเหลือและยกระดับเคสฉุกเฉิน (Security & Account Support Escalation Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ระดับความเร่งด่วนของเคส (NORMAL, HIGH, URGENT_SECURITY, DISPUTE_ESCALATION), สถานะ SLA, ข้อกำหนด Step-Up Auth, เงื่อนไข Legal Hold และสถานะการระงับจาก /moderation มาจาก Server/Support Registry เท่านั้น ห้ามแก้ลำดับความสำคัญหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปิดเคส การแนบหลักฐาน และการสื่อสารต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลส่วนบุคคล รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Case Intake, Evidence Redaction & Escalation Workbench):

Top Context & Shell Bar: Breadcrumb (Security / Support), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts และ /security/recovery พร้อมตัวกรองเคส (เคสเปิดอยู่, ยกระดับความปลอดภัย, เกี่ยวกับคำสั่งซื้อ/HR-06, ปิดแล้ว)

Center Support & Escalation Stage:

Guided Escalation Composer: เลือกหมวด (Account Takeover / Session, 2FA / Recovery Lock, Slip / HR-06 ±5% Mismatch, DSAR / Legal Hold, Moderation Appeal), ผูก traceId / orderRef / alertId แบบอัตโนมัติ และแนบหลักฐาน (พร้อมตัวกรองเตือนห้ามส่งรหัสผ่าน/OTP/PAT แบบ Plaintext)

Active Ticket Queue & Thread: แสดง ticketId, slaRemaining, assignedQueue, status และกล่องโต้ตอบแบบ Append-Only Read-Only ของข้อความที่ส่งแล้ว

Self-Service Containment Shortcuts: ปุ่มลัดไป /security/sessions (ตัดเซสชัน), /security/devices (ล็อกเครื่อง) และ /dispute (เปิดข้อพิพาทคำสั่งซื้อ)

Right Compliance & Escalation Rail (Sticky): Checklist การยืนยันตัวตนขั้นสูงก่อนยกระดับเคสสำคัญ, สถานะ Cleared Order Rule 3 เงื่อนไข (กรณีอ้างอิงคำสั่งซื้อ), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และนโยบายความเป็นส่วนตัว (/consent)

Tablet (1024px — Adaptive Escalation Matrix):

การ์ดสรุป SLA และ traceId ด้านบน + แท็บสลับระหว่าง สร้างเคสใหม่, รายการเคส และ ทางลัดความปลอดภัย + Slide-Over Drawer สำหรับแนบหลักฐาน

Mobile (390px — LINE Mini App Safe-Area Support Console):

Safe-Area Header + Ticket Status Pill + Accordion สำหรับกรอกรายละเอียดและดูข้อความ (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ส่งเคส, ตรวจเซสชัน, กลับ /security)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Queue & Context Binding), SUCCESS (แสดง ticketId และ traceId), ERROR (Step-Up Required, Duplicate Escalation, Attachment Rejected, Rate Limited พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (createSupportTicket, appendTicketEvidence, requestPriorityEscalation, closeTicketAck)

Redaction, Step-Up & Dispute Guard: บล็อกการส่ง Credential/Token ที่ไม่ถูก Redact, บังคับ Step-Up Auth สำหรับเคสยึดบัญชี/ปลดล็อกสิทธิ์สำคัญ, ไม่กระทบยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 5 / เตรียมเริ่มกลุ่มที่ 6): ระบุ Route ถัดไปในกลุ่ม 5 หากยังมีเหลือ หรือยืนยันเพื่อเริ่มกลุ่มที่ 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 38 / 92: /account/preferences — ศูนย์ตั้งค่าบริบท ภาษา สกุลเงิน และการแจ้งเตือน (Locale, Currency, Notification & Shell Preferences Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support) โดยใช้ URL ชุดเดียวกัน (/account/preferences) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ค่าที่อนุญาตของ Locale/Currency/Country ตาม Tenant, อัตราแสดงผล/รูปแบบตัวเลข, ความถี่และช่องทางการแจ้งเตือน (LINE Flex, Email, In-App, Webhook/Digest), สถานะความยินยอมจาก /consent และสถานะการระงับจาก /moderation มาจาก Server/Preferences Service เท่านั้น ห้ามคำนวณส่วนลด อัตราแลกเปลี่ยนจริง หรือ CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึกการตั้งค่าต้องสร้าง Audit Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลติดต่อ/ปลายทางแจ้งเตือนตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Locale, Notification Matrix & Shell Parity Workbench):

Top Context & Shell Bar: Breadcrumb (Account / Preferences), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country ปัจจุบัน และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery และ /support พร้อมหมวดย่อย (ภาษา & ภูมิภาค, การแจ้งเตือน, ประสบการณ์การอ่าน/เล่น, การแสดงผล Shell)

Center Preferences Stage:

Regional & Context Card: เลือก X-Locale, X-Currency, X-Country, เขตเวลา (Timezone) และรูปแบบวันที่/หน่วยวัด พร้อมคำอธิบายว่าผลกระทบต่อราคาจริงจะอิง SSOT ของคำสั่งซื้อใน /checkout

Notification Channel Matrix: แยกสวิตช์ตามประเภทเหตุการณ์ (Order & Slip HR-06 Status, Dispute Updates, Library & Certificate Issued, Security & Step-Up Alerts, Campaigns & Flash Sale) โดยผูกกับ Consent Receipt จาก /consent แบบ Read-Only Guard หากยังไม่ได้ยินยอม

Content & Reading Defaults: ค่าเริ่มต้นสำหรับ /reader/[productId] และ /player/[lessonId] (ระดับ Contrast, คำบรรยาย, โหมดลดการเคลื่อนไหว)

Save & Reset Bar: ปุ่ม บันทึกการตั้งค่า (แนบ X-Idempotency-Key) และ คืนค่าตามนโยบาย Tenant

Right Compliance & Escalation Rail (Sticky): สรุปความสอดคล้องกับ PDPA, สถานะ Cleared Order Rule 3 เงื่อนไข (ย้ำว่าการปิดแจ้งเตือนไม่กระทบสิทธิ์ปลดล็อก), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มขอความช่วยเหลือ (/support)

Tablet (1024px — Adaptive Preferences Matrix):

แท็บสลับระหว่าง ภูมิภาค & สกุลเงิน, การแจ้งเตือน และ สื่อ & การแสดงผล + Slide-Over Drawer สำหรับตรวจผลกระทบต่อ LINE Mini App

Mobile (390px — LINE Mini App Safe-Area Preferences):

Safe-Area Header + Active Context Pill + Toggle Cards ขนาด Touch Target มาตรฐาน + Sticky Bottom Action Bar (บันทึก, ตรวจ /consent, กลับ /account)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Matrix & Context Sync), SUCCESS (แสดงผลลัพธ์พร้อม traceId), ERROR (Unsupported Locale/Currency, Consent Required, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (updateAccountPreferences, syncNotificationChannels, resetPreferencesToTenantDefault)

Consent, Step-Up & Dispute Guard: ห้ามเปิดช่องทางแจ้งเตือนเชิงพาณิชย์หากขาด Consent จาก /consent, บังคับ Step-Up Auth หากเปลี่ยนปลายทางแจ้งเตือนความมั่นคงปลอดภัย, ไม่กระทบยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 5 / เตรียมเริ่มกลุ่มที่ 6): ระบุ Route ถัดไปในกลุ่ม 5 หากยังมีเหลือ หรือยืนยันเพื่อเริ่มกลุ่มที่ 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 39 / 92: /account/notifications (หรือ /account/alerts/preferences) — ศูนย์ตั้งค่าช่องทางและกฎการแจ้งเตือนรายเหตุการณ์ (Notification Routing, Quiet Hours & Delivery Matrix — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ช่องทางการจัดส่งที่เปิดใช้งานได้ (LINE_FLEX, EMAIL, IN_APP, SMS_OTP_GUARD, DIGEST), ความถี่ขั้นต่ำ, นโยบาย Quiet Hours/Bypass สำหรับเหตุการณ์ความมั่นคงปลอดภัย, สถานะความยินยอมจาก /consent และสถานะการระงับจาก /moderation มาจาก Server/Notification Policy Service เท่านั้น ห้ามแก้ลำดับความสำคัญหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเพิ่ม/ถอนปลายทางแจ้งเตือน การเปิด-ปิด Quiet Hours หรือการส่ง Test Dispatch ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask อีเมล/เบอร์โทร/LINE User ID/Webhook Target ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Event Routing Matrix, Quiet Hours & Delivery Log Workbench):

Top Context & Shell Bar: Breadcrumb (Account / Notifications), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support และ /account/preferences พร้อมตัวกรองหมวด (ธุรกรรม & สลิป, ข้อพิพาท, คลังความรู้ & ใบรับรอง, ความปลอดภัย & 2FA, แคมเปญ)

Center Routing & Delivery Stage:

Event × Channel Routing Matrix: ตารางสวิตช์แยกตามเหตุการณ์และช่องทาง พร้อมป้าย Lock สำหรับเหตุการณ์บังคับตามกฎหมาย/ความปลอดภัย (เช่น Step-Up Challenge, Slip HR-06 ±5% Mismatch, Dispute Hold)

Quiet Hours & Digest Policy Card: กำหนดช่วงเวลาเงียบ, โซนเวลา, รูปแบบ Digest และปุ่มแสดงข้อยกเว้นที่ยังแจ้งเตือนทันที

Verified Destinations Card: แสดงปลายทางที่ผูกไว้แบบ Mask (เชื่อมไปยืนยันตัวตน/Step-Up เมื่อเปลี่ยนปลายทางสำคัญ) และปุ่ม ส่งทดสอบการแจ้งเตือน (แนบ X-Idempotency-Key)

Recent Delivery Ledger (Append-Only Read-Only): ตาราง deliveryId, eventType, channel, status (DELIVERED, SUPPRESSED_CONSENT, THROTTLED, FAILED), traceId

Right Compliance & Escalation Rail (Sticky): สรุปความสอดคล้องกับ PDPA & Consent Receipts, สถานะ Cleared Order Rule 3 เงื่อนไข, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มขอความช่วยเหลือ (/support)

Tablet (1024px — Adaptive Routing Matrix):

แท็บสลับระหว่าง เมทริกซ์ช่องทาง, Quiet Hours และ ประวัติการจัดส่ง + Slide-Over Drawer สำหรับตรวจรายละเอียดปลายทางและส่ง Test Dispatch

Mobile (390px — LINE Mini App Safe-Area Notification Manager):

Safe-Area Header + Delivery Health Pill + Accordion รายหมวดเหตุการณ์ (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (บันทึกกฎ, ตรวจ /consent, กลับ /account/preferences)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Matrix & Destination Sync), SUCCESS (แสดงผลลัพธ์พร้อม traceId), ERROR (Consent Missing, Step-Up Required, Destination Unverified, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (updateNotificationMatrix, updateQuietHours, bindNotificationDestination, sendTestNotification)

Consent, Step-Up & Dispute Guard: บล็อกการเปิดช่องทางโฆษณาหากขาด Consent จาก /consent, บังคับ Step-Up Auth ก่อนเปลี่ยนปลายทางแจ้งเตือนความปลอดภัย, ไม่กระทบยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 5 / เตรียมเข้ากลุ่มที่ 6): ระบุ Route ถัดไปในกลุ่ม 5 หากยังมีเหลือ หรือยืนยันเพื่อเริ่มกลุ่มที่ 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 40 / 92: /account/export (หรือ /account/data-export) — ศูนย์ส่งออกข้อมูลส่วนตัวและแพ็กเกจความโปร่งใส (Account Data Export, Portability & Redacted Archive Console — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences, /account/notifications) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ขอบเขตแพ็กเกจส่งออกที่อนุญาต (PROFILE, CONSENT_RECEIPTS, ORDERS_REDACTION, LIBRARY_PROGRESS, AUDIT_SUMMARY), สถานะงานส่งออก (QUEUED, GENERATING, SIGNED_READY, EXPIRED, LEGAL_HOLD_REDACTED, FAILED), TTL ของลิงก์ดาวน์โหลด, สถานะการระงับจาก /moderation และนโยบาย Legal Hold มาจาก Server/Export Service เท่านั้น ห้ามประกอบไฟล์หรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกคำขอสร้างแพ็กเกจ การออก Signed URL และการดาวน์โหลดต้องบันทึก Audit Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลบุคคลที่สาม รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Export Builder, Redaction Scope & Signed Artifact Workbench):

Top Context & Shell Bar: Breadcrumb (Account / Export), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences และ /account/notifications พร้อมตัวกรอง (แพ็กเกจพร้อมใช้, กำลังประมวลผล, ติด Legal Hold, หมดอายุ)

Center Export & Artifact Stage:

Export Scope Builder Card: เลือกชุดข้อมูล (แยกป้าย Portable Data กับ Redacted Ledger Reference), เลือกรูปแบบ (JSON, CSV Bundle, Summary PDF), เลือกช่วงเวลา และปุ่ม สร้างแพ็กเกจส่งออก (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Redaction & Legal-Hold Preview: แสดงรายการฟิลด์ที่จะถูก Mask หรือตัดออกตาม PDPA และกรอบ Cleared Order Rule 3 เงื่อนไข / HR-06 (±5%) (เช่น ซ่อน Secret/Token, ซ่อนข้อมูลบุคคลที่สาม, ผูกกับ /privacy/dsar หากต้องการคำขอตามกฎหมายเต็มรูปแบบ)

Export Jobs & Artifacts Table: แสดง exportId, scopeDigest, status, expiresAt, checksumSha256 และปุ่ม ขอ Signed Download URL / ตรวจ Manifest / ยกเลิกคิว

Right Compliance & Escalation Rail (Sticky): แนวทางเก็บไฟล์ส่งออกอย่างปลอดภัย (ห้ามอัปโหลดขึ้นที่สาธารณะ), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มขอความช่วยเหลือ (/support)

Tablet (1024px — Adaptive Export Matrix):

การ์ดสรุปโควตาการส่งออกด้านบน + แท็บสลับระหว่าง สร้างแพ็กเกจ, รายการไฟล์ และ ขอบเขต Redaction + Slide-Over Drawer สำหรับตรวจ Checksum

Mobile (390px — LINE Mini App Safe-Area Export Console):

Safe-Area Header + 2FA Pill + Accordion สำหรับเลือกขอบเขตและดูสถานะแพ็กเกจ (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (สร้างแพ็กเกจ, ไป /privacy/dsar, กลับ /account)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Builder & Job Sync), SUCCESS (แสดง exportId, checksumSha256 และ traceId), ERROR (Step-Up Required, Quota Reached, Legal Hold Blocked, Link Expired, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (createExportJob, issueExportDownloadUrl, cancelExportJob, verifyExportChecksum)

Step-Up, Anti-Leak & Dispute Guard: บังคับ Step-Up Auth ก่อนสร้างแพ็กเกจหรือออกลิงก์ดาวน์โหลด, ตรวจ Checksum/TTL ฝั่ง Server, ไม่กระทบยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 5 / เตรียมปิดกลุ่ม 5 เข้ากลุ่มที่ 6): ระบุ Route ถัดไปในกลุ่ม 5 หากยังมีเหลือ หรือยืนยันเพื่อเริ่มกลุ่มที่ 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 41 / 92: /account/delete (หรือ /account/close) — ศูนย์ปิดบัญชีและคำขอระงับ/ลบข้อมูลถาวร (Account Closure, Retention Hold & Erasure Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences, /account/notifications, /account/export) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ระดับความพร้อมปิดบัญชี (ELIGIBLE, BLOCKED_BY_OPEN_DISPUTE, BLOCKED_BY_UNSETTLED_ORDER, LEGAL_HOLD_ACTIVE, COOLING_OFF_WINDOW), ขอบเขตข้อมูลที่ลบได้ vs เก็บรักษาตามกฎหมาย, ระยะเวลา Grace Period และสถานะการระงับจาก /moderation มาจาก Server/Account Lifecycle Service เท่านั้น ห้ามอนุมัติการลบหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกขั้นตอน (ขอปิดบัญชี, ยกเลิกใน Grace Period, บันทึก Legal Hold, Pseudonymize/Tombstone) ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติการเงินเดิม Mask ข้อมูลส่วนบุคคล รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Eligibility Gate, Impact Matrix & Irreversible Action Workbench):

Top Context & Shell Bar: Breadcrumb (Account / Delete), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences, /account/notifications และ /account/export พร้อมตัวกรองสถานะคำขอ

Center Closure & Erasure Stage:

Pre-Flight Blocker Matrix (Read-Only): ตรวจเงื่อนไขกีดกันแบบ Server-Side เช่น คำสั่งซื้อที่ยังไม่ผ่าน Cleared Order Rule 3 เงื่อนไข, สลิปที่รอตรวจกรอบ HR-06 (±5%), เคสใน /dispute หรือ /support และใบรับรองที่ต้องอ้างอิง (/verify/certificate/[certificateNo])

Data Disposition Breakdown: แยกชัดเจนว่าส่วนใดจะถูกลบ/Pseudonymize (โปรไฟล์, เซสชัน, อุปกรณ์, สิทธิ์เข้าถึง /library) และส่วนใดต้องคงไว้ใน Append-Only Audit/Ledger ตามกฎหมาย

Backup & Export Guard: ปุ่มลัดไป /account/export และ /privacy/dsar ก่อนยืนยันปิดบัญชี

Confirmation & Step-Up Gate: ช่องยืนยันเหตุผล, ติ๊กยอมรับผลกระทบของ Grace Period และปุ่ม ยืนยันคำขอปิดบัญชี (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Right Compliance & Escalation Rail (Sticky): สรุปสิทธิ์การยกเลิกคำขอภายใน Grace Period, คำเตือนการเพิกถอน Token/PAT ภายนอก, ลิงก์ตรวจสอบสถานะคำสั่งซื้อ (/checkout/status) และปุ่มขอความช่วยเหลือ (/support)

Tablet (1024px — Adaptive Blocker & Confirmation Matrix):

แบนเนอร์สถานะ Blocker ด้านบน + แท็บสลับระหว่าง เงื่อนไขกีดกัน, ขอบเขตข้อมูล และ ยืนยันปิดบัญชี + Slide-Over Drawer สำหรับดูเหตุผล Legal Hold

Mobile (390px — LINE Mini App Safe-Area Closure Console):

Safe-Area Header + Blocker/2FA Pill + Checklist ที่อ่านง่าย (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ส่งออกก่อน /export, กลับ /account, ยืนยัน (2FA))

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Blocker Check & Submission), SUCCESS (แสดง closureRequestId, graceUntil และ traceId), ERROR (Step-Up Required, Active Dispute/Order Blocker, Legal Hold, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (evaluateAccountClosureEligibility, requestAccountClosure, cancelAccountClosureGrace, acknowledgeRetentionNotice)

Blocker, Step-Up & Ledger Guard: บล็อกการปิดบัญชีทันทีหากมี DISPUTED Order หรือคำสั่งซื้อค้างเคลียร์, บังคับ Step-Up Auth ก่อนยืนยัน, ไม่ลบหรือแก้ยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 5 / เตรียมเข้าสู่กลุ่มที่ 6): หากยังมี Route เหลือในกลุ่ม 5 ให้ระบุได้เลย หรือยืนยันเพื่อเริ่มกลุ่มที่ 6 ครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 42 / 92: /account/recovery-requests (หรือ /account/recovery/status) — ศูนย์ติดตามคำขอปลดล็อกและกู้คืนบัญชีแบบมีระยะรอ (Account Recovery Case Status, Cooling-Off Tracker & Step-Up Verification Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences, /account/notifications, /account/export, /account/delete) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะเคสกู้คืน (OPEN, AWAITING_STEP_UP, COOLING_OFF_ACTIVE, UNDER_REVIEW, APPROVED_PENDING_FINALIZE, REJECTED, CANCELLED, LOCKED_BY_MODERATION), เวลาสิ้นสุดช่วงรอ (Cooling-Off ETA), ระดับความเสี่ยง, เงื่อนไขการยืนยันเพิ่มเติม และนโยบายการระงับ มาจาก Server/Recovery Workflow Service เท่านั้น ห้ามแก้สถานะเคสหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปิดเคส การส่งหลักฐานเพิ่มเติม การยกเลิกเคส หรือการยืนยันขั้นสุดท้าย ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask อีเมล/เบอร์โทร/LINE User ID/Device ID/IP ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Case Timeline, Cooling-Off Guard & Finalization Workbench):

Top Context & Shell Bar: Breadcrumb (Account / Recovery Requests), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /security/recovery, /security, /security/sessions, /security/devices, /security/alerts, /privacy/dsar, /security/audit และ /support พร้อมตัวกรองเคส (ทั้งหมด, รอ Step-Up, กำลังนับถอยหลัง, รอตรวจหลักฐาน, ปิดเคสแล้ว)

Center Case & Timeline Stage:

Active Recovery Case Banner: แสดง caseId, recoveryMethod, สถานะปัจจุบัน, แถบความคืบหน้า และตัวนับถอยหลัง Cooling-Off แบบ Read-Only (อิง Server Clock)

Step-Up & Evidence Checkpoint Card: ปุ่ม ดำเนินการ Step-Up Verification, ช่องอัปโหลดหลักฐานเสริมที่ผ่านการ Redact (ห้ามส่งรหัสผ่าน/OTP/PAT แบบ Plaintext) และปุ่ม ยกเลิกคำขอ (แนบ X-Idempotency-Key)

Append-Only Case Event Timeline: ไทม์ไลน์เหตุการณ์ตั้งแต่ยื่นคำขอจนถึงการอนุมัติ/ปฏิเสธ พร้อม traceId และ Actor ที่ถูก Mask ตาม PDPA

Post-Recovery Hygiene Checklist: รายการบังคับหลังกู้คืนสำเร็จ เช่น ตรวจ /security/sessions, /security/devices และหมุนเวียน Credential ภายนอก

Right Compliance & Escalation Rail (Sticky): สรุปผลกระทบต่อธุรกรรมและ Cleared Order Rule 3 เงื่อนไข (ย้ำว่าไม่กระทบยอด Append-Only Ledger หรือกรอบ HR-06 ±5%), ลิงก์ไป /checkout/status หรือ /dispute, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive Case Tracker):

แบนเนอร์สถานะและ Cooling-Off ด้านบน + แท็บสลับระหว่าง ไทม์ไลน์เคส, หลักฐาน & Step-Up และ รายการตรวจสอบหลังกู้คืน + Slide-Over Drawer สำหรับส่งคำชี้แจง

Mobile (390px — LINE Mini App Safe-Area Tracker):

Safe-Area Header + Status/ETA Pill + Timeline Cards แบบ Compact (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยัน Step-Up, ยกเลิกเคส, กลับ /security/recovery)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Timeline & Case Sync), SUCCESS (แสดง caseId และ traceId), ERROR (Step-Up Required, Cooling-Off Not Elapsed, Case Conflict, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (getRecoveryCaseStatus, submitRecoveryStepUp, appendRecoveryEvidence, cancelRecoveryCase, finalizeRecoveryCase)

Anti-Takeover, Replay & Dispute Guard: บังคับ Step-Up Auth และเคารพ Cooling-Off Policy ของ Server, ป้องกันการส่งซ้ำด้วย X-Idempotency-Key, ไม่แก้ยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 5 / เตรียมเริ่มกลุ่มที่ 6): ระบุ Route ถัดไปในกลุ่ม 5 หากยังมีเหลือ หรือยืนยันเพื่อเริ่มกลุ่มที่ 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 43 / 92: /account/recovery-requests/verify (หรือ /account/recovery/step-up) — ศูนย์ยืนยันตัวตนขั้นสูงและพิสูจน์สิทธิ์กู้คืนบัญชี (Step-Up Verification & Recovery Proof Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences, /account/notifications, /account/export, /account/delete, /account/recovery-requests) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ระดับความท้าทายที่ต้องใช้ (Passkey/WebAuthn, TOTP, Backup Code, Verified Channel OTP, Attested Device Proof), อายุ Challenge (TTL), จำนวนครั้งที่ลองผิดได้, สถานะ Cooling-Off และสถานะการระงับจาก /moderation มาจาก Server/Step-Up Verification Service เท่านั้น ห้ามตรวจรหัสหรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการออก Challenge การยืนยันสำเร็จ/ล้มเหลว การแนบหลักฐานเสริม หรือการยกเลิกคำขอ ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask อีเมล/เบอร์โทร/LINE User ID/Challenge Digest ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Challenge Selector, Proof Intake & Assurance Workbench):

Top Context & Shell Bar: Breadcrumb (Account / Recovery Requests / Verify), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified (ก่อน/หลังยืนยัน), ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account/recovery-requests, /security/recovery, /security, /security/sessions, /security/devices, /security/alerts, /privacy/dsar, /security/audit และ /support พร้อมตัวแสดงขั้นตอนการยืนยัน (Read-Only Stepper)

Center Verification Stage:

Active Challenge Context Card: แสดง caseId, challengeId, targetAction (เช่น ปลดล็อกบัญชี, เพิกถอนทุกอุปกรณ์, ส่งออกข้อมูล), TTL Countdown จาก Server และปุ่ม ออก Challenge ใหม่

Factor Verification Tabs/Cards: สลับระหว่าง Passkey / Biometric, Authenticator (TOTP), Single-Use Backup Code และ Channel OTP (มีคำเตือนห้ามเปิดเผยรหัสหรือแนบ Secret/PAT ในช่องหมายเหตุ)

Redacted Proof Uploader (เฉพาะเคสที่ Server ร้องขอ): รองรับไฟล์หลักฐานที่ Mask แล้ว พร้อมแสดงสถานะการตรวจจับข้อมูลอ่อนไหวก่อนส่ง

Verification Receipt & Next Step Banner: เมื่อผ่านจะอัปเดตสถานะ X-2FA-Verified และแสดงปุ่มกลับไปดำเนินรายการต่อที่ /account/recovery-requests หรือ /security

Right Compliance & Escalation Rail (Sticky): สรุปนโยบาย Anti-Replay & Rate Limit, สถานะ Cleared Order Rule 3 เงื่อนไข (ย้ำว่าไม่กระทบยอด Append-Only Ledger หรือกรอบ HR-06 ±5%), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive Verification Matrix):

แบนเนอร์ challengeId และ TTL ด้านบน + แท็บเลือกปัจจัยยืนยัน + Slide-Over Drawer สำหรับดูคำแนะนำกรณีเผชิญ Cooling-Off

Mobile (390px — LINE Mini App Safe-Area Verifier):

Safe-Area Header + Assurance Pill + Input/Factor Card ขนาด Touch Target มาตรฐาน + Sticky Bottom Action Bar (ยืนยันสิทธิ์, ขอรหัสใหม่, กลับ /account/recovery-requests)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Challenge & Attestation Check), SUCCESS (แสดง verificationReceiptId และ traceId), ERROR (Challenge Expired, Invalid Factor, Too Many Attempts, Cooling-Off Active, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (issueStepUpChallenge, verifyStepUpFactor, submitRecoveryProof, abortStepUpChallenge)

Anti-Replay, Step-Up & Dispute Guard: บังคับ Single-Use + X-Idempotency-Key เพื่อกัน Replay Attack, Redact ข้อมูลอ่อนไหวก่อนอัปโหลด, ไม่กระทบยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

ปิดกลุ่มที่ 5 หรือระบุ Route ถัดไปในกลุ่ม 5: หากครบถ้วนแล้ว ยืนยันเพื่อเข้าสู่ กลุ่มที่ 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 44 / 92: /account/recovery-requests/appeal (หรือ /account/recovery/appeal) — ศูนย์อุทธรณ์ผลการกู้คืนและการระงับบัญชี (Recovery & Moderation Appeal Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–4 และหน้าก่อนหน้าในกลุ่ม 5 (/account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences, /account/notifications, /account/export, /account/delete, /account/recovery-requests, /account/recovery-requests/verify) โดยใช้ URL ชุดเดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สิทธิ์การยื่นอุทธรณ์ (ELIGIBLE, COOLING_OFF_LOCKED, ALREADY_APPEALED, MAX_ATTEMPTS_REACHED, EXPIRED), สถานะการพิจารณา (SUBMITTED, UNDER_REVIEW, ADDITIONAL_PROOF_REQUESTED, UPHELD, OVERTURNED, CLOSED), เหตุผลระดับปลอดภัยจาก /moderation, เงื่อนไข Legal Hold และระยะเวลา SLA มาจาก Server/Appeal Registry เท่านั้น ห้ามแก้สถานะคำอุทธรณ์หรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการยื่นอุทธรณ์ การแนบหลักฐานเสริม การตอบรับคำขอข้อมูลเพิ่ม หรือการปิดคำอุทธรณ์ ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลส่วนบุคคล รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Appeal Eligibility, Redacted Evidence & Review Workbench):

Top Context & Shell Bar: Breadcrumb (Account / Recovery Requests / Appeal), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวสลับ Locale/Currency และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 5): เชื่อมกลับไป /account/recovery-requests, /account/recovery-requests/verify, /security/recovery, /security/alerts, /security/audit, /privacy/dsar และ /support พร้อมตัวกรองประวัติคำอุทธรณ์ (รอตรวจ, ขอหลักฐานเพิ่ม, ตัดสินแล้ว)

Center Appeal & Evidence Stage:

Decision Context Card: แสดง caseId, appealId, ผลการปฏิเสธ/ระงับเดิม (แบบ Redacted), เงื่อนไข Cooling-Off ที่เหลือ และป้ายเตือนหากติด Legal Hold

Appeal Submission Form: เลือกเหตุผลการอุทธรณ์, กรอกคำชี้แจงเชิงข้อเท็จจริง, อัปโหลดหลักฐานที่ Mask ข้อมูลอ่อนไหวแล้ว (พร้อมตัวกรองเตือนห้ามแนบรหัสผ่าน/OTP/PAT แบบ Plaintext) และปุ่ม ส่งคำอุทธรณ์อย่างเป็นทางการ (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Review Timeline: แสดงลำดับการตรวจทานของเจ้าหน้าที่/ระบบ, ข้อความขอหลักฐานเพิ่ม และหมายเลขอ้างอิง traceId

Right Compliance & Escalation Rail (Sticky): สรุปกรอบ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) (ย้ำว่าไม่กระทบยอด Append-Only Ledger), ลิงก์ไป /checkout/status หรือ /dispute, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive Appeal Matrix):

แบนเนอร์ผลคำตัดสินเดิมด้านบน + แท็บสลับระหว่าง ยื่นอุทธรณ์, แนบหลักฐาน และ ไทม์ไลน์ + Slide-Over Drawer สำหรับตรวจข้อกำหนด Legal Hold

Mobile (390px — LINE Mini App Safe-Area Appeal Console):

Safe-Area Header + Appeal Status Pill + Form & Timeline แบบ Compact (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ส่งอุทธรณ์, ตรวจ Step-Up, กลับ /account/recovery-requests)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Eligibility & Submission Sync), SUCCESS (แสดง appealId และ traceId), ERROR (Step-Up Required, Appeal Window Closed, Duplicate Appeal, Attachment Rejected, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (submitRecoveryAppeal, appendAppealEvidence, withdrawRecoveryAppeal, acknowledgeAppealDecision)

Step-Up, Redaction & Dispute Guard: บังคับ Step-Up Auth ก่อนยื่นอุทธรณ์, ป้องกันการส่งซ้ำด้วย X-Idempotency-Key, Redact ข้อมูลอ่อนไหว/Secret ก่อนอัปโหลด, ไม่กระทบยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

ปิดกลุ่มที่ 5 หรือเข้าสู่กลุ่มที่ 6: หากกลุ่มที่ 5 สมบูรณ์แล้ว ยืนยันเพื่อเริ่ม กลุ่มที่ 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 45 / 92: /finance/ledger — ศูนย์บัญชีแยกประเภทแบบผูกต่อเนื่อมและตรวจสอบยอด (Append-Only Financial Ledger & Reconciliation Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 (รวมถึงหน้าก่อนหน้าในกลุ่ม 5 อย่าง /account, /consent, /security, /security/sessions, /privacy/dsar, /security/audit, /security/devices, /security/alerts, /security/recovery, /support, /account/preferences, /account/notifications, /account/export, /account/delete, /account/recovery-requests, /account/recovery-requests/verify และ /account/recovery-requests/appeal) โดยใช้ URL ชุดเดียวกัน (/finance/ledger) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ยอดคงเหลือบัญชีแยกประเภท, Hash/Digest ของแต่ละ Entry, สถานะการกระทบยอด (POSTED, CLEARED, HELD_DISPUTE, REVERSED_BY_ADJUSTMENT, PENDING_SETTLEMENT), เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Ledger Service เท่านั้น ห้ามคำนวณยอดสุทธิ ส่วนลด CV/PV หรือแก้ Entry ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการปรับปรุงรายการต้องสร้าง Contra/Adjustment Entry แบบ Append-Only และ Idempotent ห้าม UPDATE หรือ DELETE รายการเดิม Mask เลขบัญชีธนาคาร บัตร อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Double-Entry Ledger, Reconciliation Matrix & Audit Inspector):

Top Context & Shell Bar: Breadcrumb (Finance / Ledger), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมไปยังหมวดการเงินย่อย (เช่น สรุปยอด, รายงาน, KYC/การยืนยันตัวตน, การจ่ายออก/Payout, ข้อพิพาท /dispute), ตัวกรองบัญชี (Operating, Escrow/Hold, Fee/Tax Reserve, Settlement) และปุ่ม รีเฟรช Snapshot ล่าสุด

Center Ledger Stage:

Balance & Integrity Summary Strip: แสดงยอดรวมตามสกุลเงิน SSOT, สถานะ Hash Chain Verification (VERIFIED / SYNCING), จำนวนรายการที่ติด HELD_DISPUTE และเวลา Sync ล่าสุดจาก Server

Filter & Period Toolbar: กรองช่วงเวลา, ประเภท Entry (ORDER_CAPTURE, SLIP_HR06_MATCH, PAYOUT_RELEASE, DISPUTE_HOLD, ADJUSTMENT_ENTRY), สถานะ Cleared Order Rule และช่องค้นหา entryId / orderRef / traceId

Append-Only Ledger Table: คอลัมน์ Entry ID, Timestamp (UTC/+07), Account, Debit / Credit, Rule Status, Chain Digest (Masked) และปุ่ม ตรวจหลักฐาน

Export & Reconciliation Bar: ปุ่ม ส่งออกใบกระทบยอด (Redacted CSV/PDF) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key) และลิงก์ไป /checkout/status หรือ /dispute

Right Inspector & Escalation Rail (Sticky): แสดงรายละเอียดของ Entry ที่เลือก (Contra Reference, traceId, หลักฐานสลิปแบบ Mask), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับเคสการเงินที่ /support

Tablet (1024px — Adaptive Ledger Matrix):

การ์ดสรุปยอดและ Integrity ด้านบน + แท็บสลับระหว่าง รายการ Ledger, รายการติด Hold และ การกระทบยอด + Slide-Over Drawer สำหรับดู Chain Digest และ traceId

Mobile (390px — LINE Mini App Safe-Area Ledger):

Safe-Area Header + Balance/Status Pill + Compact Entry Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (กรอง, ส่งออก (2FA), ไป /dispute)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Ledger & Cursor Pagination), SUCCESS (แสดงรายการและ traceId), ERROR (Step-Up Required, Snapshot Stale, Dispute Hold, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (queryLedgerEntries, requestLedgerReconciliationExport, acknowledgeDisputeHold, verifyLedgerChainSlice)

Immutability, Step-Up & Dispute Guard: ห้ามแก้ไข/ลบ Entry ฝั่ง Client, บังคับ Step-Up Auth ก่อน Export รายงานเชิงลึก, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%) อย่างเคร่งครัด และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 46 / 92: /finance/reports — ศูนย์รายงานการเงิน ภาษี และการกระทบยอดเชิงวิเคราะห์ (Financial Reporting, Tax Statements & Period-Close Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger) โดยใช้ URL ชุดเดียวกัน (/finance/reports) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ตัวเลขสรุปงบ (Trial Balance Snapshot, Settlement Summary, Tax/VAT Reserve, Dispute Hold Exposure, Cleared Order Rule 3 เงื่อนไข, HR-06 ±5% Variance Rate), สถานะการปิดงวด (OPEN, RECONCILING, LOCKED_PERIOD, RESTATED_VIA_CONTRA) และสถานะการระงับจาก /moderation มาจาก Server/Reporting Service เท่านั้น ห้ามคำนวณยอดสุทธิ ส่วนลด CV/PV หรือปรับตัวเลขงบฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: การออกรายงานหรือ Adjustment ต้องอิง Contra/Adjustment Entry แบบ Append-Only และ Idempotent ห้ามแก้ไข/ลบงบที่ปิดแล้ว Mask ข้อมูลส่วนบุคคล เลขบัญชีธนาคาร/ภาษี รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Period Close Matrix, Variance Inspector & Signed Export Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Reports), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger และเชื่อมไปยังหน้าย่อยถัดไปในกลุ่ม 6 (เช่น KYC, Payout, Statements, Tax Docs), ตัวกรองงวดบัญชี (งวดปัจจุบัน, ย้อนหลัง 3 เดือน, รายปี, งวดที่ติด Hold) และปุ่ม Sync Snapshot

Center Reporting Stage:

Period Status & KPI Strip: แสดงสถานะงวด, จำนวนรายการที่ผ่าน Cleared Order Rule 3 เงื่อนไข, อัตราคลาดเคลื่อนสลิปในกรอบ HR-06 (±5%), ยอดค้างใน /dispute และเวลา Sync ล่าสุดจาก Server

Report Catalog & Schedule Cards: ชุดรายงานมาตรฐาน (Ledger Reconciliation, Settlement & Hold Summary, Tax/Withholding Digest, Dispute Aging Snapshot) พร้อมปุ่ม สร้างรายงาน (Step-Up) (แนบ X-Idempotency-Key)

Comparative Summary Table (Read-Only): แสดงหมวดบัญชี, ยอดตามสกุลเงิน SSOT, ผลต่างเทียบงวดก่อน (Variance) และลิงก์เจาะลึกไป /finance/ledger

Generated Artifacts Ledger (Append-Only): ตาราง reportId, periodKey, format (CSV, PDF, JSON), sha256, expiresAt และปุ่ม ขอ Signed Link

Right Inspector & Escalation Rail (Sticky): รายละเอียด traceId และ Snapshot Hash ของงวดที่เลือก, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive Report Matrix):

KPI Strip ด้านบน + แท็บสลับระหว่าง แคตตาล็อกรายงาน, ตารางเปรียบเทียบ และ ไฟล์ที่สร้างแล้ว + Slide-Over Drawer สำหรับตรวจ Checksum และงวดบัญชี

Mobile (390px — LINE Mini App Safe-Area Reports):

Safe-Area Header + Period Pill + Compact Report Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (สร้างรายงาน (2FA), ดู /finance/ledger, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton KPI & Snapshot Sync), SUCCESS (แสดง reportId, sha256 และ traceId), ERROR (Step-Up Required, Period Not Finalized, Export Quota Exceeded, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (generateFinanceReport, issueReportDownloadUrl, acknowledgePeriodVariance, requestRestatementReview)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth ก่อนสร้าง/ดาวน์โหลดรายงานเชิงลึก, ป้องกันคำขอซ้ำด้วย X-Idempotency-Key, เคารพ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) โดยไม่แก้ยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/kyc หรือ /finance/payouts) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 47 / 92: /finance/kyc — ศูนย์ยืนยันตัวตนทางการเงินและตรวจสอบสถานะ KYC/KYB (Financial KYC/KYB Verification, Document Redaction & Compliance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports) โดยใช้ URL ชุดเดียวกัน (/finance/kyc) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ระดับความสมบูรณ์ของการยืนยันตัวตน (UNVERIFIED, PENDING_REVIEW, ADDITIONAL_DOC_REQUIRED, VERIFIED_TIER_1, VERIFIED_TIER_2, REJECTED, EXPIRED, LOCKED_BY_MODERATION), ขีดจำกัดการเบิกจ่าย/โอนที่ผูกกับ Tier, ข้อกำหนด Legal Hold และสถานะการระงับจาก /moderation มาจาก Server/KYC Service เท่านั้น ห้ามอนุมัติ Tier หรือคำนวณยอดโอน/ส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการส่งเอกสาร การขอข้อมูลเพิ่ม การอนุมัติ/ปฏิเสธ หรือการหมดอายุ ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัตรประชาชน/หนังสือเดินทาง เลขทะเบียนนิติบุคคล เลขบัญชีธนาคาร รูปใบหน้า/เอกสาร และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Tier Matrix, Redacted Document Intake & Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / KYC), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger และ /finance/reports พร้อมเชื่อมไปยังหน้าย่อยถัดไปในกลุ่ม 6 (เช่น Payouts, Bank Accounts, Tax Profiles, Compliance), ตัวกรองหมวดเอกสาร (Individual KYC, Corporate KYB, Bank Binding, Re-Verification)

Center KYC Stage:

Tier & Limits Summary Card: แสดง Tier ปัจจุบัน, วันหมดอายุการตรวจสอบ, ข้อกำหนด Step-Up Auth และลิงก์ไป /finance/ledger

Guided Submission & Re-Upload Form: เลือกประเภทบุคคล/นิติบุคคล, อัปโหลดหลักฐานที่ผ่านการตรวจสอบความคมชัดและ Redact เบื้องต้น (พร้อมตัวกรองเตือนห้ามส่ง Secret/PAT/รหัสผ่าน) และปุ่ม ส่งเอกสารยืนยันตัวตน (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Document & Attestation Ledger (Read-Only): แสดง submissionId, docCategory, status, maskedDigest, reviewerNote และปุ่ม ขอหลักฐานฉบับย่อ / ตรวจใบรับรอง

Append-Only Verification Timeline: แสดงประวัติการตรวจทานและหมายเลขอ้างอิง traceId

Right Compliance & Escalation Rail (Sticky): สรุปกรอบ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) (ย้ำว่าไม่กระทบยอด Append-Only Ledger), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive KYC Matrix):

Tier Summary ด้านบน + แท็บสลับระหว่าง ยื่นเอกสาร, รายการเอกสาร และ ไทม์ไลน์ + Slide-Over Drawer สำหรับตรวจเงื่อนไขการปฏิเสธ

Mobile (390px — LINE Mini App Safe-Area KYC Console):

Safe-Area Header + Tier/2FA Pill + Document Step Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ส่งเอกสาร (2FA), ดู /finance/ledger, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Tier & Upload Sync), SUCCESS (แสดง submissionId และ traceId), ERROR (Step-Up Required, Document Unreadable, Duplicate Submission, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (initiateKycSubmission, uploadKycDocumentChunk, submitKycForReview, requestKycReverification)

PDPA, Step-Up & Dispute Guard: บังคับ Step-Up Auth ก่อนส่ง/อัปเดตเอกสาร KYC, Mask ข้อมูลระบุตัวตนบน UI, ไม่กระทบยอด Append-Only Ledger หรือสถานะ DISPUTED Order และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/payouts หรือ /finance/bank-accounts) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 48 / 92: /finance/payouts — ศูนย์บริหารการจ่ายออกและการปลดล็อกเงินทุน (Payouts, Settlement Release & Hold Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc) โดยใช้ URL ชุดเดียวกัน (/finance/payouts) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ยอดพร้อมจ่าย (AVAILABLE_TO_PAYOUT), ยอดติดเงื่อนไข Cleared Order Rule 3 เงื่อนไข, ยอดติดกรอบตรวจสอบสลิป HR-06 (±5%), ยอดติดข้อพิพาท (/dispute), สถานะ KYC Tier จาก /finance/kyc, ขีดจำกัดต่อรอบ และสถานะการระงับจาก /moderation มาจาก Server/Payout Service เท่านั้น ห้ามคำนวณยอดสุทธิ ค่าธรรมเนียม ภาษีหัก ณ ที่จ่าย ส่วนลด CV/PV หรือปลดล็อก Payout ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการขอเบิกจ่าย การอนุมัติ/ปฏิเสธ การโอนสำเร็จ หรือการออก Contra Entry กรณีตีกลับ ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัญชีธนาคาร/PromptPay ชื่อเต็มบางส่วน อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Payout Eligibility Gate, Batch Queue & Settlement Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Payouts), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports และ /finance/kyc พร้อมเชื่อมไปยังหมวดย่อยถัดไปในกลุ่ม 6 (เช่น Bank Accounts, Tax Profiles, Disputes/Holds), ตัวกรองสถานะ (พร้อมเบิก, รอเคลียร์ 3 เงื่อนไข, ติด HR-06/Dispute, กำลังโอน, โอนแล้ว/ตีกลับ)

Center Payout Stage:

Eligibility & Hold Breakdown Strip: แสดงยอดพร้อมเบิก, ยอดรอผ่าน Cleared Order Rule 3 เงื่อนไข, ยอดติด Hold จาก /dispute และป้ายเตือนหาก KYC ยังไม่ถึงเกณฑ์ (ปุ่มลัดไป /finance/kyc)

Request Payout Composer: เลือกบัญชีปลายทางที่ Mask แล้ว, กรอกจำนวนเงินตามสกุลเงิน SSOT, ตรวจค่าธรรมเนียม/ภาษีที่ Server คำนวณมาให้ และปุ่ม ยืนยันคำขอเบิกจ่าย (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Payout Batches & Transfers Table: คอลัมน์ Payout ID, Order/Ledger Ref, Amount, Rule Check, Status (QUEUED, STEP_UP_PENDING, PROCESSING, SETTLED, HELD, REVERSED), traceId และปุ่ม ตรวจ Ledger

Hold & Reversal Reason Feed (Append-Only Read-Only): แสดงเหตุผลระดับปลอดภัยเมื่อรายการถูกชะลอหรือย้อนกลับผ่าน Contra Entry

Right Compliance & Escalation Rail (Sticky): Checklist ความปลอดภัยก่อนเบิกจ่าย, ลิงก์ไป /checkout/status หรือ /dispute, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Payout Matrix):

แถบ Eligibility & Hold ด้านบน + แท็บสลับระหว่าง ขอเบิกจ่าย, รายการโอน และ รายการติด Hold + Slide-Over Drawer สำหรับตรวจรายละเอียด Contra Entry

Mobile (390px — LINE Mini App Safe-Area Payout Console):

Safe-Area Header + Available/2FA Pill + Compact Payout Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ขอเบิก (2FA), ดู /finance/ledger, ตรวจ /finance/kyc)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Eligibility & Batch Sync), SUCCESS (แสดง payoutId และ traceId), ERROR (Step-Up Required, KYC Incomplete, Cleared Order Rule Pending, Dispute Hold, Idempotency Conflict, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (evaluatePayoutEligibility, requestPayoutTransfer, cancelPendingPayout, acknowledgePayoutHold)

Settlement, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกคำขอเบิกจ่าย, บล็อกการจ่ายเงินหากยังไม่ผ่าน Cleared Order Rule 3 เงื่อนไข หรือมี DISPUTED Order/HR-06 Mismatch, ยึด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/bank-accounts หรือ /finance/tax-profiles) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 49 / 92: /finance/bank-accounts — ศูนย์ผูกบัญชีรับเงินและตรวจสอบความสอดคล้องผู้รับโอน (Bank Accounts, Settlement Destinations & Beneficiary Attestation Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts) โดยใช้ URL ชุดเดียวกัน (/finance/bank-accounts) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะบัญชีปลายทาง (PENDING_MICRO_VERIFY, VERIFIED, PRIMARY_ACTIVE, NAME_MISMATCH_HOLD, FROZEN_BY_MODERATION, REVOKED), ผลจับคู่ชื่อบัญชีกับ KYC Tier จาก /finance/kyc, โควตาบัญชีสูงสุด และระยะเวลา Cooling-Off หลังเปลี่ยนบัญชีหลัก มาจาก Server/Beneficiary Registry เท่านั้น ห้ามแก้สถานะบัญชีหรือคำนวณยอดโอน/ส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเพิ่มบัญชี การยืนยัน Micro-Deposit/PromptPay การตั้งเป็นบัญชีหลัก การระงับ หรือการเพิกถอน ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัญชีธนาคาร/IBAN/PromptPay ชื่อเต็มบางส่วน อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Beneficiary Registry, Cooling-Off Gate & Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Bank Accounts), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc และ /finance/payouts พร้อมเชื่อมไปยังหน้าย่อยถัดไปในกลุ่ม 6 (เช่น Tax Profiles, Reconciliation/Disputes), ตัวกรองสถานะ (บัญชีหลัก, ยืนยันแล้ว, รอตรวจชื่อ/KYC, ถูกระงับ/เพิกถอน)

Center Beneficiary Stage:

Primary Destination & Cooling-Off Banner: แสดงบัญชีหลักปัจจุบันแบบ Mask, สถานะ Name-Match กับ KYC Tier และตัวนับถอยหลัง Cooling-Off (หากเพิ่งเปลี่ยนบัญชีจะชะลอ Payout อัตโนมัติตามนโยบาย Server)

Add / Bind Account Drawer or Card: เลือกประเทศ/สกุลเงินตาม X-Country & X-Currency, กรอกข้อมูลบัญชีปลายทาง (มีตัวกรองเตือนห้ามใส่ Secret/PAT หรือรหัสผ่าน) และปุ่ม ผูกบัญชีรับเงิน (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Bound Accounts Table: คอลัมน์ Account Alias, Bank / Rail, Masked Number, KYC Name Match, Status, Last Payout Ref และปุ่ม (ตั้งเป็นบัญชีหลัก, ตรวจ Micro-Verify, เพิกถอน)

Append-Only Change History: ตาราง changeId, action, actor, reasonCode, traceId, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกรอบ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) (ย้ำว่าไม่กระทบยอด Append-Only Ledger), ลิงก์ไป /checkout/status หรือ /dispute, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive Beneficiary Matrix):

แบนเนอร์บัญชีหลักและ Cooling-Off ด้านบน + แท็บสลับระหว่าง บัญชีที่ผูกไว้, เพิ่มบัญชี และ ประวัติการเปลี่ยน + Slide-Over Drawer สำหรับตรวจผล Name-Match

Mobile (390px — LINE Mini App Safe-Area Beneficiary Console):

Safe-Area Header + 2FA/KYC Pill + Compact Account Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ผูกบัญชี (2FA), ไป /finance/payouts, ตรวจ /finance/kyc)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Registry & Name-Match Sync), SUCCESS (แสดง accountBindingId และ traceId), ERROR (Step-Up Required, KYC Name Mismatch, Cooling-Off Active, Duplicate Account, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (bindBankAccount, verifyBankMicroDeposit, promotePrimaryBankAccount, revokeBankAccount)

Anti-Hijack, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการผูก/เปลี่ยนบัญชีหลัก/เพิกถอน, ป้องกันการเปลี่ยนบัญชีปลายทางระหว่างมี DISPUTED Order หรือ Settlement ค้างโดยไม่ผ่านการตรวจ, ไม่กระทบยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/tax-profiles หรือ /finance/reconciliation) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 50 / 92: /finance/tax-profiles — ศูนย์โปรไฟล์ภาษี เอกสารหัก ณ ที่จ่าย และเขตอำนาจภาษี (Tax Profiles, Withholding Certificates & Jurisdiction Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts) โดยใช้ URL ชุดเดียวกัน (/finance/tax-profiles) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะโปรไฟล์ภาษี (DRAFT, PENDING_KYC_LINK, VERIFIED_INDIVIDUAL, VERIFIED_CORPORATE, EXEMPT_WITH_PROOF, JURISDICTION_CONFLICT, LOCKED_BY_MODERATION), อัตราหัก ณ ที่จ่าย/VAT ที่บังคับใช้ตาม X-Country และ KYC Tier, สถานะการออกหนังสือรับรอง (WHT/50 ทวิ/Invoice Digest) และเงื่อนไข Legal Hold มาจาก Server/Tax Service เท่านั้น ห้ามคำนวณภาษีหัก ณ ที่จ่าย ภาษีมูลค่าเพิ่ม ส่วนลด CV/PV หรือปลดล็อก Payout ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึก/แก้ไขโปรไฟล์ภาษี การออกเอกสารหัก ณ ที่จ่าย หรือการรับรองการแก้ไขงบ ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขประจำตัวผู้เสียภาษี เลขที่อยู่จดทะเบียน บัญชีธนาคาร อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Tax Jurisdiction Matrix, WHT Document Vault & Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Tax Profiles), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts และ /finance/bank-accounts พร้อมเชื่อมไปยังหน้าย่อยถัดไปในกลุ่ม 6 (เช่น Reconciliation, Disputes/Holds), ตัวกรองหมวด (Active Tax Profile, WHT Certificates, VAT/Invoice Digests, Jurisdiction Overrides)

Center Tax Stage:

Active Jurisdiction & KYC Alignment Banner: แสดงความสอดคล้องระหว่าง X-Country, KYC Tier จาก /finance/kyc, สถานะ WHT Rule และป้ายเตือนหากมี Conflict ที่ชะลอการเบิกจ่ายใน /finance/payouts

Tax Profile Editor Card: เลือกประเภทผู้เสียภาษี, กรอกข้อมูลจดทะเบียน/ที่อยู่ตามกฎหมาย (มีตัวกรองเตือนห้ามใส่ Secret/PAT หรือรหัสผ่าน), แนบเอกสารยกเว้น/รับรองที่ Mask แล้ว และปุ่ม บันทึกโปรไฟล์ภาษี (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Withholding & Tax Documents Table: คอลัมน์ Doc ID, Period, Tax Regime, Masked Amount, Status (ISSUED, AMENDED_VIA_CONTRA, PENDING_CLEARANCE), traceId และปุ่ม ขอ Signed Link / ตรวจ Ledger

Append-Only Tax Audit Log: ตาราง taxEventId, action, actor, reasonCode, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกรอบ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) (ย้ำว่าไม่กระทบยอด Append-Only Ledger), ลิงก์ไป /checkout/status หรือ /dispute, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Tax Matrix):

แบนเนอร์ Alignment ด้านบน + แท็บสลับระหว่าง โปรไฟล์ภาษี, เอกสาร WHT และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียดอัตราและเงื่อนไข Legal Hold

Mobile (390px — LINE Mini App Safe-Area Tax Console):

Safe-Area Header + Tax/2FA Pill + Compact Profile & Doc Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (บันทึก (2FA), ตรวจ /finance/payouts, ดู /finance/kyc)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Profile & Tax Sync), SUCCESS (แสดง taxProfileId และ traceId), ERROR (Step-Up Required, KYC Mismatch, Jurisdiction Unsupported, Duplicate Request, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (upsertTaxProfile, uploadTaxExemptionProof, requestWhtCertificateDownload, acknowledgeTaxJurisdictionHold)

Compliance, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการแก้ไขโปรไฟล์ภาษีหรือออกเอกสารสำคัญ, เคารพ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) โดยไม่แก้ยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 51 / 92: /finance/reconciliation — ศูนย์กระทบยอดรายการเดินบัญชีและข้อพิพาทสลิป (Ledger Reconciliation, HR-06 Variance & Dispute Resolution Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles) โดยใช้ URL ชุดเดียวกัน (/finance/reconciliation) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการจับคู่ (MATCHED, HR06_VARIANCE_PENDING, UNMATCHED_SLIP, DISPUTE_HELD, CLEARED_RULE_3, CONTRA_ADJUSTED), เปอร์เซ็นต์คลาดเคลื่อนตามกรอบ HR-06 (±5%), เงื่อนไข Cleared Order Rule 3 เงื่อนไข และสถานะการระงับจาก /moderation มาจาก Server/Reconciliation Engine เท่านั้น ห้ามแก้สถานะจับคู่หรือคำนวณส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการยืนยันจับคู่ การเปิดข้อพิพาท การแนบหลักฐานสลิป หรือการออก Contra Entry ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัญชีธนาคาร/PromptPay ชื่อผู้โอน อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Batch Matching Matrix, HR-06 Variance Inspector & Contra Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Reconciliation), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts และ /finance/tax-profiles พร้อมตัวกรอง (รอจับคู่, อยู่นอกกรอบ HR-06 ±5%, ติด Dispute Hold, ผ่าน 3 เงื่อนไขแล้ว)

Center Reconciliation Stage:

Variance & Clearance Summary Strip: แสดงยอดรวมที่จับคู่สำเร็จ, จำนวนรายการที่อยู่ในกรอบ HR-06 (±5%), จำนวนรายการที่ติด DISPUTE_HELD และเวลา Sync ล่าสุดจาก Server

Matching Queue Table: คอลัมน์ Order Ref, Expected (SSOT), Slip/Bank Ref, Variance (%), Rule 3 Status, traceId และปุ่ม (ตรวจหลักฐาน, รับรองผล (Step-Up), เปิด Dispute)

Contra & Adjustment Composer (Read-Only Guard): แสดงคำแนะนำการปรับปรุงผ่าน Contra Entry แบบ Append-Only (บังคับ Step-Up Auth + แนบ X-Idempotency-Key) และลิงก์ไป /checkout/status หรือ /dispute

Append-Only Reconciliation Log: ตาราง reconId, action, actor, contraEntryId, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปผลกระทบต่อ Payout ใน /finance/payouts, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Reconciliation Matrix):

Summary Strip ด้านบน + แท็บสลับระหว่าง คิวกระทบยอด, รายการคลาดเคลื่อน และ ประวัติ Contra + Slide-Over Drawer สำหรับตรวจสลิปที่ Mask แล้ว

Mobile (390px — LINE Mini App Safe-Area Reconciliation):

Safe-Area Header + Variance/2FA Pill + Compact Reconciliation Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ตรวจคิว, ไป /dispute, ดู /finance/ledger)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Matching Queue & Hash Sync), SUCCESS (แสดง reconId และ traceId), ERROR (Step-Up Required, HR-06 Exceeded, Duplicate Match, Dispute Locked, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (confirmReconciliationMatch, flagHr06VarianceDispute, requestContraAdjustment, verifyReconBatchDigest)

Ledger, HR-06 & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการรับรองผลหรือออก Contra Entry, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/disputes หรือ /finance/holds) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 52 / 92: /finance/disputes (หรือ /finance/holds) — ศูนย์จัดการข้อพิพาททางการเงิน การอายัดยอด และหลักฐานการคืนเงิน (Financial Disputes, Escrow Holds & Chargeback Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation) โดยใช้ URL ชุดเดียวกัน (/finance/disputes) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะข้อพิพาท (OPEN_HOLD, EVIDENCE_REQUESTED, UNDER_REVIEW, HR06_VARIANCE_FLAGGED, RESOLVED_RELEASE, RESOLVED_REFUND_CONTRA, ESCALATED_LEGAL_HOLD, LOCKED_BY_MODERATION), ยอดเงินที่ถูกอายัด (Escrow/Hold Amount), เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และเส้นตาย SLA มาจาก Server/Dispute Service เท่านั้น ห้ามปลด Hold คำนวณยอดคืนเงิน ส่วนลด CV/PV หรือเปลี่ยนสถานะข้อพิพาทฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปิดเคส การแนบหลักฐาน การรับทราบ SLA การอนุมัติปล่อยยอด หรือการออก Contra Entry เพื่อคืนเงิน ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัญชีธนาคาร/บัตร ชื่อคู่กรณี อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Dispute Queue, Evidence Vault & Contra Resolution Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Disputes), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles และ /finance/reconciliation พร้อมตัวกรองสถานะ (รอหลักฐาน, กำลังตรวจ, ติด HR-06 ±5%, Legal Hold, ปิดเคสแล้ว)

Center Dispute Stage:

Hold Exposure & SLA Strip: แสดงยอดรวมที่ติด Hold ตามสกุลเงิน SSOT, จำนวนเคสใกล้ครบ SLA, ผลกระทบต่อ Cleared Order Rule 3 เงื่อนไข และเวลา Sync ล่าสุดจาก Server

Disputes Queue Table: คอลัมน์ Dispute ID, Order / Ledger Ref, Hold Amount, Trigger (HR-06_MISMATCH, BUYER_CLAIM, PAYOUT_BOUNCE), Status, SLA Due, traceId และปุ่ม เปิดเคส

Evidence & Redacted Proof Composer: แสดงรายการหลักฐานที่ Mask แล้ว, ช่องแนบเอกสารเพิ่มเติม (พร้อมตัวกรองเตือนห้ามส่ง Secret/PAT หรือรหัสผ่าน) และปุ่ม ส่งหลักฐานเพิ่มเติม (แนบ X-Idempotency-Key)

Append-Only Case Timeline & Contra Preview: แสดงลำดับเหตุการณ์ การอ้างอิง Contra Entry กรณีคืนเงิน/ปรับยอด และปุ่ม ยกระดับไป /support

Right Compliance & Escalation Rail (Sticky): สรุปกฎการระงับ Payout ชั่วคราวระหว่างมีข้อพิพาท, ลิงก์ไป /checkout/status หรือ /finance/reconciliation, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มขอความช่วยเหลือที่ /support

Tablet (1024px — Adaptive Dispute Matrix):

Hold Exposure Strip ด้านบน + แท็บสลับระหว่าง คิวข้อพิพาท, หลักฐาน & Redaction และ ไทม์ไลน์ Contra + Slide-Over Drawer สำหรับตรวจรายละเอียด traceId

Mobile (390px — LINE Mini App Safe-Area Dispute Console):

Safe-Area Header + Hold/2FA Pill + Compact Dispute Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (แนบหลักฐาน, ดู /finance/ledger, ยกระดับ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Queue & Evidence Sync), SUCCESS (แสดง disputeId และ traceId), ERROR (Step-Up Required, SLA Expired, Duplicate Evidence, Legal Hold Active, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (submitDisputeEvidence, requestDisputeEscalation, acknowledgeDisputeHold, verifyDisputeContraReference)

Hold, Step-Up & Ledger Guard: ห้ามปลด Hold หรือจ่ายเงินใน /finance/payouts ขณะสถานะยังค้างข้อพิพาท, บังคับ Step-Up Auth สำหรับการยืนยัน/ยกระดับที่กระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) โดยไม่แก้ยอด Append-Only Ledger และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/invoices หรือ /finance/credit-notes) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 53 / 92: /finance/invoices — ศูนย์ใบแจ้งหนี้ ใบเสร็จรับเงิน และใบลดหนี้อ้างอิง (Invoices, Receipts & Credit/Contra Notes Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes) โดยใช้ URL ชุดเดียวกัน (/finance/invoices) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: เลขที่เอกสาร (Sequence), สถานะ (DRAFT, ISSUED, PAID_CLEARED, PENDING_HR06_CHECK, DISPUTE_HOLD, CREDIT_NOTE_ISSUED, VOID_VIA_CONTRA, LOCKED_BY_MODERATION), ยอดรวม/ภาษี/ส่วนลดที่คำนวณจาก Server, เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Billing & Document Service เท่านั้น ห้ามแก้ยอดเงิน คำนวณ VAT/WHT ส่วนลด CV/PV หรือออกใบลดหนี้ตัดยอดเดิมฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการออกเอกสาร การบันทึกการชำระ การออก Credit/Contra Note หรือการออก Signed PDF ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้เอกสารที่ออกแล้ว Mask เลขประจำตัวผู้เสียภาษี ที่อยู่เต็ม เลขบัญชี/บัตร อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Document Registry, Line-Item SSOT Inspector & Contra Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Invoices), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation และ /finance/disputes พร้อมตัวกรอง (ทั้งหมด, ออกแล้ว, รอตรวจ HR-06 ±5%, ติด Dispute Hold, มีใบลดหนี้/Contra)

Center Document Stage:

Billing & Clearance Summary Strip: แสดงมูลค่ารวมตามสกุลเงิน SSOT, จำนวนเอกสารที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ระหว่าง HR06_VARIANCE_PENDING และเวลา Sync ล่าสุดจาก Server

Invoices & Receipts Table: คอลัมน์ Doc No, Order / Ledger Ref, Counterparty (Masked), Total (SSOT), Tax Regime, Rule 3 / HR-06 Status, traceId และปุ่ม (ดูรายละเอียด, ขอ Signed PDF, ออกใบลดหนี้ (Step-Up))

Document Detail & Line-Item Inspector: แสดงรายการสินค้า/บริการแบบ Read-Only, Ledger Entry อ้างอิง, Hash Digest ของเอกสาร และลิงก์ไป /checkout/status หรือ /finance/reconciliation

Credit / Contra Notes Sub-Ledger (Append-Only): แสดงรายการใบลดหนี้/Contra Note ที่ผูกกับเอกสารต้นฉบับ ห้ามแก้หรือลบใบเดิม

Right Compliance & Escalation Rail (Sticky): สรุปความสอดคล้องกับ Tax Profile (/finance/tax-profiles), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive Document Matrix):

Summary Strip ด้านบน + แท็บสลับระหว่าง รายการเอกสาร, รายละเอียด Line-Item และ Credit/Contra Notes + Slide-Over Drawer สำหรับตรวจ Checksum และ traceId

Mobile (390px — LINE Mini App Safe-Area Invoices):

Safe-Area Header + Status/2FA Pill + Compact Document Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ขอ PDF, ออกลดหนี้ (2FA), ดู /finance/ledger)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Registry & Signed PDF Sync), SUCCESS (แสดง documentId / creditNoteId และ traceId), ERROR (Step-Up Required, Period Locked, HR-06 Hold, Duplicate Request, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (issueInvoiceSignedArtifact, requestCreditContraNote, acknowledgeInvoiceDisputeHold, verifyInvoiceDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนออก Credit/Contra Note หรือดาวน์โหลดเอกสารสำคัญ, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามแก้/ลบเอกสารเดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 54 / 92: /finance/credit-notes (หรือ /finance/adjustments) — ศูนย์ใบลดหนี้ รายการปรับปรุงแบบ Contra และบันทึกการคืนเงิน (Credit Notes, Contra Adjustments & Refund Proof Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices) โดยใช้ URL ชุดเดียวกัน (/finance/credit-notes) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะใบลดหนี้/Contra (DRAFT_PENDING_REVIEW, AWAITING_STEP_UP, ISSUED_APPEND_ONLY, REFUND_DISPATCHED, HR06_VARIANCE_FLAGGED, DISPUTE_LOCKED, PERIOD_CLOSED_CONTRA_ONLY, VOID_SUPPRESSED), เพดานการปรับปรุงตามยอดต้นฉบับที่เคลียร์แล้ว, เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Adjustment & Credit Service เท่านั้น ห้ามคำนวณยอดคืนเงิน ส่วนลด CV/PV ภาษีหัก ณ ที่จ่าย หรือแก้เลขที่เอกสารย้อนหลังฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการสร้าง การอนุมัติ การออก Signed PDF หรือการบันทึกการโอนคืน ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้าม UPDATE หรือ DELETE รายการเดิม Mask เลขบัญชีธนาคาร/PromptPay/บัตร ชื่อเต็มบางส่วน อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Origin Reference Matrix, Contra Composer & Refund Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Credit Notes), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes และ /finance/invoices พร้อมตัวกรอง (รออนุมัติ, ออกแล้ว, รอคืนเงิน, ติด HR-06 ±5%, ติด Dispute Hold)

Center Credit & Contra Stage:

Adjustment & Hold Summary Strip: แสดงมูลค่าใบลดหนี้รวมตามสกุลเงิน SSOT, จำนวนรายการที่ผูกกับ Cleared Order Rule 3 เงื่อนไข, จำนวนเคสที่อยู่ระหว่างตรวจ HR-06 (±5%) และเวลา Sync ล่าสุดจาก Server

Credit / Contra Composer Card: เลือก invoiceId / orderRef ต้นฉบับ, เลือกเหตุผล (RETURN_PARTIAL, PRICE_CORRECTION, SLIP_HR06_ADJUSTMENT, DISPUTE_SETTLEMENT), ระบุหมายเหตุที่ผ่านการ Redact (มีตัวกรองเตือนห้ามใส่ Secret/PAT หรือรหัสผ่าน) และปุ่ม ออกใบลดหนี้ / Contra (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Credit Notes & Adjustments Table: คอลัมน์ Credit Note No, Origin Doc / Ledger Ref, Amount (SSOT), Contra Entry ID, HR-06 / Rule 3 Status, traceId และปุ่ม (ขอ Signed PDF, ตรวจ Ledger, ดูข้อพิพาท)

Append-Only Settlement Feed: แสดงลำดับการโอนคืน/การหักล้างในงวดถัดไป พร้อม sha256 และปุ่มลิงก์ไป /checkout/status หรือ /dispute

Right Compliance & Escalation Rail (Sticky): สรุปกฎห้ามปรับยอดเกินยอดต้นฉบับและนโยบายการปิดงวด, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Credit Matrix):

Summary Strip ด้านบน + แท็บสลับระหว่าง สร้าง Contra, รายการใบลดหนี้ และ ประวัติการคืนเงิน + Slide-Over Drawer สำหรับตรวจ Hash Digest และ traceId

Mobile (390px — LINE Mini App Safe-Area Credit Notes):

Safe-Area Header + Adjustment/2FA Pill + Compact Credit Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ออกใบลดหนี้ (2FA), ดู /finance/invoices, ตรวจ /dispute)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Origin Lookup & Contra Sync), SUCCESS (แสดง creditNoteId, contraEntryId และ traceId), ERROR (Step-Up Required, Exceeds Origin Balance, Period Locked, HR-06 Hold, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (createCreditContraNote, issueCreditNoteSignedPdf, acknowledgeRefundDispatch, verifyContraChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการออกใบลดหนี้/Contra, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry หรือใบแจ้งหนี้เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 55 / 92: /finance/settlements (หรือ /finance/batches) — ศูนย์รอบการปิดยอดโอนและสถานะการชำระบัญชีรวม (Settlement Batches, Clearing Windows & Batch Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes) โดยใช้ URL ชุดเดียวกัน (/finance/settlements) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: รอบการปิดยอด (batchId), สถานะรอบ (SCHEDULED, CLEARING_RULE_3_CHECK, HR06_VARIANCE_REVIEW, DISPUTE_HOLD_APPLIED, STEP_UP_PENDING, DISPATCHED, PARTIALLY_RETURNED, CLOSED_IMMUTABLE), ยอดรวมตามสกุลเงิน SSOT, จำนวนรายการที่ติด DISPUTE_HELD, Cutoff Time และสถานะการระงับจาก /moderation มาจาก Server/Settlement Engine เท่านั้น ห้ามคำนวณยอดโอนรวม ค่าธรรมเนียม ส่วนลด CV/PV หรือเปลี่ยนสถานะรอบฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการปิดรอบ การรับทราบรายการตีกลับ การออก Contra Batch หรือการขอ Signed Manifest ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามแก้ไขหรือลบประวัติเดิม Mask เลขบัญชีธนาคาร/PromptPay ชื่อผู้รับเงินบางส่วน อีเมล/เบอร์โทร/LINE ID และรหัสภายในตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Batch Timeline, Rule-3/HR-06 Gate & Manifest Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Settlements), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices และ /finance/credit-notes พร้อมตัวกรองรอบ (กำลังปิดรอบ, รอตรวจ HR-06 ±5%, ติด Dispute Hold, ปิดรอบแล้ว)

Center Settlement Stage:

Active Batch & Clearance Strip: แสดงรอบปัจจุบัน, Cutoff Countdown จาก Server, สัดส่วนคำสั่งซื้อที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนรายการในกรอบ HR-06 (±5%) และยอดที่ถูกกันไว้จาก /dispute

Settlement Batches Table: คอลัมน์ Batch ID, Window (UTC/+07), Gross / Net (SSOT), Held Count, Status, Manifest Digest, traceId และปุ่ม (ตรวจรายการ, ขอ Signed Manifest)

Batch Line-Item Exceptions Panel: แสดงเฉพาะรายการที่ต้องการความสนใจ (เช่น UNMATCHED_SLIP, HR06_OUT_OF_BAND, DISPUTED_ORDER) พร้อมลิงก์ตรงไป /finance/reconciliation หรือ /finance/disputes

Append-Only Batch Audit Log: ตาราง eventId, batchId, action, contraBatchRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปความเชื่อมโยงกับ /finance/payouts และ /finance/reports, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status และปุ่มยกระดับที่ /support

Tablet (1024px — Adaptive Batch Matrix):

Clearance Strip ด้านบน + แท็บสลับระหว่าง รายการรอบ, ข้อยกเว้น/Hold และ Manifest Log + Slide-Over Drawer สำหรับตรวจ Hash Chain ของรอบ

Mobile (390px — LINE Mini App Safe-Area Settlements):

Safe-Area Header + Batch/2FA Pill + Compact Batch Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ขอ Manifest (2FA), ดู /finance/payouts, ตรวจ /finance/ledger)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Batch & Manifest Sync), SUCCESS (แสดง batchId, manifestDigest และ traceId), ERROR (Step-Up Required, Batch Still Open, Dispute Hold Conflict, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (requestSettlementManifestUrl, acknowledgeBatchException, triggerContraBatchReview, verifyBatchChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนขอ Manifest หรือยืนยันข้อยกเว้นที่มีผลต่อการจ่าย, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 56 / 92: /finance/audit-trails (หรือ /finance/ledger/integrity) — ศูนย์ตรวจสอบความสมบูรณ์ของบัญชีแยกประเภทและหลักฐานการผูกต่อเนื่อม (Ledger Integrity, Hash Chain Verification & Forensic Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements) โดยใช้ URL ชุดเดียวกัน (/finance/audit-trails) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ผลลัพธ์การตรวจ Hash Chain (VERIFIED, ANCHORED, PENDING_ANCHOR, MISMATCH_QUARANTINED, RECONCILING_VIA_CONTRA), Merkle/Checkpoint Root Digest, สถานะเงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Ledger Integrity Service เท่านั้น ห้ามคำนวณ Hash หรืออนุมัติความถูกต้องของ Ledger ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการร้องขอตรวจ Slice, การสร้าง Checkpoint Attestation หรือการส่งออก Forensic Digest ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามแก้ไขหรือลบ Entry/Checkpoint เดิม Mask เลขบัญชีธนาคาร/PromptPay รหัสภายใน อีเมล/เบอร์โทร/LINE ID และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Checkpoint Chain Matrix, Slice Inspector & Forensic Export Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Audit Trails), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes และ /finance/settlements พร้อมตัวกรอง (Verified Checkpoints, Quarantined/Mismatch, Contra Linked, Dispute Hold)

Center Audit Stage:

Chain Health & Attestation Strip: แสดงสถานะ Checkpoint ล่าสุด, ช่วงเวลาที่ครอบคลุม, จำนวนรายการที่ผ่าน Cleared Order Rule 3 เงื่อนไข, อัตราความสอดคล้อง HR-06 (±5%) และเวลา Sync ล่าสุดจาก Server

Checkpoint & Merkle Table: คอลัมน์ Checkpoint ID, Sequence Range, Prev Hash (Masked), Root Digest, Status, traceId และปุ่ม (ตรวจ Slice, ขอ Signed Proof)

Entry Linkage & Contra Inspector: แสดงความเชื่อมโยงระหว่าง entryId ต้นทางกับ Contra/Adjustment Entry แบบ Read-Only พร้อมปุ่มลิงก์ไป /finance/ledger หรือ /finance/disputes

Forensic Attestation Request Bar: ปุ่ม ออกใบรับรองการตรวจสอบ (Step-Up) (แนบ X-Idempotency-Key) พร้อมตัวกรองห้ามแนบข้อมูลอ่อนไหวในหมายเหตุ

Right Compliance & Escalation Rail (Sticky): สรุปขั้นตอนการรับมือกรณีพบ Quarantine/Hold, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Audit Matrix):

Chain Health Strip ด้านบน + แท็บสลับระหว่าง Checkpoint Chain, ตรวจ Slice และ Contra Linkage + Slide-Over Drawer สำหรับดู Digest และ traceId

Mobile (390px — LINE Mini App Safe-Area Audit Trails):

Safe-Area Header + Integrity/2FA Pill + Compact Checkpoint Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ตรวจ Slice, ขอ Proof (2FA), ดู /finance/ledger)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Checkpoints & Proof Sync), SUCCESS (แสดง attestationId, rootDigest และ traceId), ERROR (Step-Up Required, Checkpoint Stale, Quarantine Hold, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (verifyLedgerSlice, issueAuditAttestationProof, acknowledgeQuarantineAlert, exportRedactedAuditBundle)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนออก Proof หรือ Export ชุดตรวจสอบ, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 57 / 92: /finance/wallets (หรือ /finance/escrow-holds) — ศูนย์กระเป๋าเงินสำรอง บัญชีพักยอด และสถานะการกันเงินตามเงื่อนไข (Reserve Wallets, Escrow Holds & Clearance Gate Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails) โดยใช้ URL ชุดเดียวกัน (/finance/wallets) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ยอดคงเหลือแยกตาม Bucket (AVAILABLE_CLEARED, PENDING_RULE_3, HR06_VARIANCE_HOLD, DISPUTE_ESCROW, TAX_WITHHOLDING_RESERVE, CONTRA_PENDING, LOCKED_BY_MODERATION), กฎปลดล็อกตาม Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%), เพดานการโอนระหว่าง Bucket และสถานะการระงับจาก /moderation มาจาก Server/Wallet & Escrow Service เท่านั้น ห้ามคำนวณยอดสุทธิ ส่วนลด CV/PV หรือย้ายเงินข้าม Bucket ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการโอนภายในที่ได้รับอนุญาต การกันยอด Hold การปลดล็อกหลังผ่าน Rule 3 หรือการออก Contra Entry ต้องบันทึก Event แบบ Append-Only และ Idempotent ห้ามแก้ไขหรือลบรายการเดิม Mask เลขบัญชีธนาคาร/PromptPay/บัตร รหัสภายใน อีเมล/เบอร์โทร/LINE ID และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Bucket Matrix, Hold Release Gate & Movement Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Wallets), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements และ /finance/audit-trails พร้อมตัวกรอง Bucket (พร้อมใช้, รอ Rule 3, ติด HR-06 ±5%, Escrow/Dispute, Tax Reserve)

Center Wallets Stage:

Bucket Allocation & Clearance Strip: การ์ดสรุปยอดแยกตาม Bucket ตามสกุลเงิน SSOT พร้อมแถบแสดงสัดส่วนที่ผ่าน Cleared Order Rule 3 เงื่อนไข, รายการที่อยู่ในกรอบ HR-06 (±5%) และเวลา Sync ล่าสุดจาก Server

Bucket Rules & Eligibility Matrix: แสดงเงื่อนไขการปลดล็อกของแต่ละกระเป๋าแบบ Read-Only, สถานะ KYC จาก /finance/kyc และปุ่มลัดไป /finance/payouts หรือ /finance/disputes

Internal Allocation / Hold Acknowledgement Card: ช่องเลือก Bucket ต้นทาง-ปลายทาง (เฉพาะที่ Server อนุญาต), หมายเหตุที่ผ่านการ Redact (มีตัวกรองเตือนห้ามใส่ Secret/PAT หรือรหัสผ่าน) และปุ่ม ยืนยันการรับทราบ/จัดสรร (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Movements Table: คอลัมน์ Movement ID, Bucket Path, Amount (SSOT), Rule 3 / HR-06 Status, Ledger Ref, traceId และปุ่ม ตรวจ Chain

Right Compliance & Escalation Rail (Sticky): สรุปข้อห้ามย้ายเงินออกจาก DISPUTE_ESCROW โดยไม่มีคำตัดสิน, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Bucket Matrix):

Allocation Strip ด้านบน + แท็บสลับระหว่าง กระเป๋า & Hold, จัดสรร (Step-Up) และ ประวัติความเคลื่อนไหว + Slide-Over Drawer สำหรับตรวจ traceId และเงื่อนไขปลดล็อก

Mobile (390px — LINE Mini App Safe-Area Wallets):

Safe-Area Header + Balance/2FA Pill + Compact Bucket Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (จัดสรร (2FA), ไป /finance/payouts, ดู /finance/ledger)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Buckets & Clearance Sync), SUCCESS (แสดง movementId และ traceId), ERROR (Step-Up Required, Rule 3 Pending, HR-06 Hold, Dispute Escrow Locked, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeWalletHold, requestReserveAllocation, verifyBucketClearance, exportRedactedWalletStatement)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบสถานะกระเป๋า, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 58 / 92: /finance/fx-rates (หรือ /finance/currencies) — ศูนย์อัตราแลกเปลี่ยนอ้างอิงและนโยบายการแปลงสกุลเงิน (FX Reference Rates, Rounding Rules & Conversion Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets) โดยใช้ URL ชุดเดียวกัน (/finance/fx-rates) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: อัตราแลกเปลี่ยนอ้างอิง (rateId, baseCurrency, quoteCurrency, effectiveFrom, expiresAt), สถานะ Snapshot (ACTIVE_LOCKED, STALE_WARNING, OVERRIDE_VIA_CONTRA, SUSPENDED_BY_MODERATION), กฎปัดเศษ (Decimal/Scale ตามสกุลเงิน SSOT), เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/FX Registry เท่านั้น ห้ามแปลงสกุลเงิน คำนวณส่วนต่าง CV/PV หรือปรับเรตฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการรับรอง Snapshot การขอ Lock เรตเฉพาะรอบ หรือการบันทึกผลต่าง FX ผ่าน Contra Entry ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามแก้ไขหรือลบประวัติเดิม Mask เลขบัญชีธนาคาร/ผู้ให้บริการอัตราอ้างอิง รหัสภายใน อีเมล/เบอร์โทร/LINE ID และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — FX Rate Matrix, Rounding Policy & Snapshot Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / FX Rates), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails และ /finance/wallets พร้อมตัวกรองคู่สกุลเงิน (THB/USD, THB/SGD, THB/JPY, Snapshot ติด Hold)

Center FX Stage:

FX Snapshot & Staleness Strip: แสดง snapshotId, เวลา Sync ล่าสุดจาก Server, สถานะความสอดคล้องกับ X-Currency และจำนวนรายการที่เชื่อมโยงกับ HR-06 (±5%) หรือ Cleared Order Rule 3 เงื่อนไข

Reference Rates Table (Read-Only SSOT): คอลัมน์ Pair, Mid/Settlement Rate, Scale / Rounding, Effective Window, Source Tag (Masked), Status, traceId และปุ่ม ตรวจ Snapshot

FX Variance & Contra Preview Card: แสดงตัวอย่างผลต่างอัตราแลกเปลี่ยนของคำสั่งซื้อ/ใบแจ้งหนี้ที่ผูกกับ Ledger แบบ Read-Only พร้อมปุ่ม ขอ Lock / รับรองเรต (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only FX Audit Log: ตาราง fxEventId, pair, action, contraEntryRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปความเชื่อมโยงกับ /finance/settlements และ /finance/payouts, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive FX Matrix):

Snapshot Strip ด้านบน + แท็บสลับระหว่าง ตารางเรต, ผลต่าง & Contra และ Audit Log + Slide-Over Drawer สำหรับตรวจ Hash Digest และ traceId

Mobile (390px — LINE Mini App Safe-Area FX Console):

Safe-Area Header + Currency/2FA Pill + Compact Pair Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (รับรองเรต (2FA), ดู /finance/wallets, ตรวจ /finance/ledger)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton FX Snapshot & Sync), SUCCESS (แสดง snapshotId, rateDigest และ traceId), ERROR (Step-Up Required, Rate Snapshot Stale, Currency Mismatch, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeFxSnapshot, requestSettlementRateLock, verifyFxChainDigest, exportRedactedFxReport)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนยืนยัน Lock/รับรองเรตที่มีผลต่อรอบโอน, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/chargebacks หรือ /finance/compliance) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 59 / 92: /finance/compliance (หรือ /finance/controls) — ศูนย์ควบคุมความสอดคล้องทางการเงิน กฎหมาย และนโยบาย Hold (Financial Compliance, Policy Gates & Legal Hold Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates) โดยใช้ URL ชุดเดียวกัน (/finance/compliance) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการผ่านเกณฑ์ (COMPLIANT, ACTION_REQUIRED, HR06_VARIANCE_FLAG, RULE_3_PENDING, LEGAL_HOLD_ACTIVE, AML_SCREENING_HOLD, MODERATION_LOCKED), กฎ Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%), ระดับความเสี่ยงของ Jurisdiction (X-Country) และสถานะการระงับจาก /moderation มาจาก Server/Compliance Policy Engine เท่านั้น ห้ามปลดล็อก Hold คำนวณส่วนลด/CV/PV หรือแก้ผลตรวจฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการรับทราบเงื่อนไข การแนบคำชี้แจงที่ Mask แล้ว การร้องขอตรวจทาน Legal Hold หรือการส่งออก Compliance Attestation ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัตร/ภาษี บัญชีธนาคาร อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Policy Gate Matrix, Hold Inspector & Attestation Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Compliance), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets และ /finance/fx-rates พร้อมตัวกรอง (Active Holds, Rule 3 Gates, HR-06 ±5%, PDPA/DSAR Sync, Resolved)

Center Compliance Stage:

Gate Posture & Alert Strip: แสดงภาพรวมความพร้อมด้านกฎเกณฑ์, จำนวนรายการที่ติด Cleared Order Rule 3 เงื่อนไข, อัตราคลาดเคลื่อน HR-06 (±5%), สถานะ Legal Hold และเวลา Sync ล่าสุดจาก Server

Policy Gates & Controls Table: คอลัมน์ Control ID, Domain (KYC, Payout, Tax, Ledger, Dispute), Rule Summary, Status, Affected Refs, traceId และปุ่ม (ตรวจเงื่อนไข, ไปหน้างาน)

Attestation & Hold Acknowledgement Card: ช่องกรอกหมายเหตุรับทราบ (มีตัวกรองเตือนห้ามใส่ Secret/PAT หรือรหัสผ่าน) และปุ่ม ยืนยันการรับทราบตามนโยบาย (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Compliance Log: ตาราง attestationId, controlId, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้าม Bypass Legal Hold และผลกระทบต่อ Payout, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Policy Matrix):

Gate Strip ด้านบน + แท็บสลับระหว่าง รายการ Gate, รับทราบ/ชี้แจง และ Audit Log + Slide-Over Drawer สำหรับตรวจ traceId และเงื่อนไขทางกฎหมาย

Mobile (390px — LINE Mini App Safe-Area Compliance Console):

Safe-Area Header + Posture/2FA Pill + Compact Control Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (รับทราบ (2FA), ดู /finance/audit-trails, ยกระดับ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Gates & Policy Sync), SUCCESS (แสดง attestationId, controlDigest และ traceId), ERROR (Step-Up Required, Legal Hold Locked, Rule 3 Pending, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeComplianceGate, submitLegalHoldNote, requestComplianceAttestationBundle, verifyPolicySnapshotDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนยืนยันการรับทราบหรือขอชุดหลักฐาน, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — การเงิน / Ledger / รายงาน / KYC): ระบุ Route ถัดไปในกลุ่ม 6 (เช่น /finance/chargebacks หรือสรุปปิดกลุ่ม 6 เพื่อเข้าสู่กลุ่มถัดไป) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 60 / 92: /finance/chargebacks (หรือ /finance/chargeback-cases) — ศูนย์รับมือการเรียกคืนเงินผ่านบัตรและข้อพิพาทธนาคาร (Card Chargebacks, Network Representment & Evidence Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates, /finance/compliance) โดยใช้ URL ชุดเดียวกัน (/finance/chargebacks) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะ Chargeback (FIRST_CHARGEBACK_HOLD, EVIDENCE_GATHERING, REPRESENTMENT_SUBMITTED, PRE_ARBITRATION, WON_RELEASED, LOST_CONTRA_DEBIT, LEGAL_HOLD_LOCKED, MODERATION_SUSPENDED), กำหนดส่งตาม Network Window, ยอดเงินที่ถูกกันใน Escrow, เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Chargeback Service เท่านั้น ห้ามปิดเคส ปลด Hold คำนวณค่าธรรมเนียม Network หรือปรับยอด CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการรับแจ้ง Chargeback การอัปโหลดหลักฐาน Representment การบันทึกผลตัดสิน หรือการออก Contra Entry กรณีแพ้เคส ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัตร/BIN/PAN เลขบัญชีธนาคาร ชื่อผู้ถือบัตร อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Network SLA Matrix, Redacted Evidence Vault & Contra Resolution Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Chargebacks), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates และ /finance/compliance พร้อมตัวกรอง (เร่งด่วนตาม SLA, รอหลักฐาน, ยื่น Representment แล้ว, แพ้เคส/Contra, Legal Hold)

Center Chargeback Stage:

Exposure & Network Window Strip: แสดงยอด Chargeback รวมตามสกุลเงิน SSOT, จำนวนเคสใกล้ครบกำหนดส่งหลักฐาน, ผลกระทบต่อ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%) และเวลา Sync ล่าสุดจาก Server

Chargeback Cases Table: คอลัมน์ Case ID, Order / Ledger Ref, Card Rail (Masked), Disputed Amount, Reason Code, SLA Deadline, Status, traceId และปุ่ม เปิดเคส

Representment Evidence Package Composer: แสดงรายการหลักฐานที่ Mask แล้ว, ช่องแนบเอกสารเพิ่มเติม (พร้อมตัวกรองเตือนห้ามแนบ Secret/PAT/รหัสผ่าน/PAN เต็ม) และปุ่ม ส่งชุดหลักฐาน Representment (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Case & Contra Ledger: แสดงลำดับเหตุการณ์ การอ้างอิง Contra Entry หากมีการเดบิตคืน และลิงก์ไป /finance/disputes, /finance/ledger หรือ /checkout/status

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามจ่าย Payout ใน /finance/payouts ขณะเคสเปิดอยู่, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Chargeback Matrix):

Exposure Strip ด้านบน + แท็บสลับระหว่าง คิว Chargeback, แพ็กหลักฐาน และ Contra Log + Slide-Over Drawer สำหรับตรวจ traceId และ SLA Window

Mobile (390px — LINE Mini App Safe-Area Chargebacks):

Safe-Area Header + SLA/2FA Pill + Compact Case Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ส่งหลักฐาน (2FA), ดู /finance/disputes, ยกระดับ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton SLA & Evidence Sync), SUCCESS (แสดง caseId, submissionReceiptId และ traceId), ERROR (Step-Up Required, Network Deadline Passed, Duplicate Evidence, Legal Hold Active, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (submitChargebackEvidence, acknowledgeChargebackHold, verifyContraDebitRef, requestChargebackEscalation)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนส่งหลักฐานหรือรับทราบผลที่มีผลต่อยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

สถานะกลุ่มที่ 6 (หน้า 45–60 / 92): ครบชุดการเงินและ Audit หลักแล้วครับ พร้อมแจ้ง Route ถัดไปเพื่อปิดกลุ่ม 6 หรือเริ่ม กลุ่มที่ 7 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 61 / 92: /finance/audit-logs (หรือ /finance/audit/exports) — ศูนย์ส่งออกหลักฐานตรวจสอบย้อนหลังและชุดเอกสารรับรองความถูกต้อง (Audit Exports, Signed Bundles & Immutable Verification Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates, /finance/compliance, /finance/chargebacks) โดยใช้ URL ชุดเดียวกัน (/finance/audit-logs) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะคำขอส่งออก (QUEUED, STEP_UP_REQUIRED, PACKAGING_REDACTED_BUNDLE, SIGNED_READY, EXPIRED, QUARANTINED_LEGAL_HOLD, MODERATION_SUSPENDED), SHA-256 Digest ของแพ็กเกจ, ขอบเขตงวดบัญชี, เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Audit Export Service เท่านั้น ห้ามประกอบไฟล์หรือคำนวณยอด/ส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการร้องขอออก Bundle การหมุนเวียนลิงก์ชั่วคราว การรับทราบการหมดอายุ หรือการบันทึก Contra Audit Note ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลส่วนบุคคล เลขบัญชี/บัตร/ภาษี รหัสภายใน อีเมล/เบอร์โทร/LINE ID และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Export Builder, Redaction Policy Gate & Signed Bundle Ledger):

Top Context & Shell Bar: Breadcrumb (Finance / Audit Logs), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates, /finance/compliance และ /finance/chargebacks พร้อมตัวกรอง (พร้อมดาวน์โหลด, กำลังสร้าง, ติด Legal Hold, หมดอายุ)

Center Audit Export Stage:

Export Quota & Clearance Strip: แสดงโควตาส่งออกตามรอบ, ความสอดคล้องกับ Cleared Order Rule 3 เงื่อนไข, อัตรา HR-06 (±5%) ของงวดที่เลือก และเวลา Sync ล่าสุดจาก Server

Bundle Request Composer: เลือกขอบเขต (Ledger Entries, Reconciliation, Disputes/Chargebacks, Tax/WHT Digests), รูปแบบ (CSV, JSON, PDF), ยืนยัน Redaction Scope (มีตัวกรองเตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม สร้างชุดหลักฐานตรวจสอบ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Generated Bundles Table: คอลัมน์ Bundle ID, Scope & Period, Redaction Profile, SHA-256 (Masked), Expires At, Status, traceId และปุ่ม (ขอ Signed URL, ตรวจ Checksum)

Append-Only Access & Verification Log: ตาราง accessId, bundleId, actor, action, contraRef, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปข้อกำหนดอายุลิงก์และห้ามนำข้อมูลออกจากระบบโดยไม่ผ่าน Redaction, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Export Matrix):

Quota Strip ด้านบน + แท็บสลับระหว่าง สร้าง Bundle, รายการไฟล์ และ Access Log + Slide-Over Drawer สำหรับตรวจ SHA-256 และ traceId

Mobile (390px — LINE Mini App Safe-Area Audit Logs):

Safe-Area Header + Quota/2FA Pill + Compact Bundle Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (สร้าง Bundle (2FA), ดู /finance/audit-trails, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Bundles & Hash Sync), SUCCESS (แสดง bundleId, sha256 และ traceId), ERROR (Step-Up Required, Quota Exceeded, Legal Hold Locked, Link Expired, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (requestAuditExportBundle, issueSignedBundleUrl, verifyBundleChecksum, acknowledgeExportLegalHold)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนสร้าง/ดาวน์โหลด Bundle, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

สถานะกลุ่มที่ 6: ปิดชุดหลักการเงินและ Audit อย่างเป็นทางการแล้วครับ พร้อมแจ้ง Route ถัดไปเพื่อเริ่ม กลุ่มที่ 7 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 62 / 92: /finance/audit/retention (หรือ /finance/retention-policies) — ศูนย์นโยบายการเก็บรักษาข้อมูลการเงินและกำหนดทำลายตามกฎหมาย (Financial Retention Schedules, Legal Hold Overrides & Purge Governance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates, /finance/compliance, /finance/chargebacks, /finance/audit-logs) โดยใช้ URL ชุดเดียวกัน (/finance/audit/retention) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: อายุการเก็บรักษาตามเขตอำนาจ (X-Country), สถานะนโยบาย (ACTIVE_RETENTION, LEGAL_HOLD_OVERRIDE, DISPUTE_HOLD_LOCKED, ELIGIBLE_FOR_CRYPTO_ERASURE, ARCHIVED_IMMUTABLE, MODERATION_SUSPENDED), เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Retention & Compliance Service เท่านั้น ห้ามปลด Legal Hold เร่งรอบทำลาย หรือคำนวณยอด/ส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการประกาศ Legal Hold การรับทราบตารางเก็บรักษา การบันทึกการลบข้อมูลส่วนบุคคลแบบ Redacted/Crypto-Erasure (โดยคง Hash/Contra Digest ของ Ledger ไว้) หรือการออก Retention Attestation ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัตร/ภาษี บัญชีธนาคาร อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Jurisdiction Retention Matrix, Legal Hold Inspector & Attestation Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Audit / Retention), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates, /finance/compliance, /finance/chargebacks และ /finance/audit-logs พร้อมตัวกรอง (Active Holds, Rule 3 & HR-06, PDPA/DSAR Sync, Immutable Archive)

Center Retention Stage:

Retention Posture & Override Strip: แสดงจำนวนหมวดข้อมูลที่อยู่ภายใต้ Legal Hold, ความสอดคล้องกับ Cleared Order Rule 3 เงื่อนไข และ HR-06 (±5%), สถานะ Sync กับ /privacy/dsar และเวลา Sync ล่าสุดจาก Server

Retention Schedules Table (Read-Only SSOT): คอลัมน์ Record Class, Jurisdiction, Retention Window, Hold State, Ledger Digest Impact, traceId และปุ่ม ตรวจเงื่อนไข

Legal Hold & Attestation Composer: ช่องกรอกเหตุผลประกอบการรับทราบหรือขอทบทวน (มีตัวกรองเตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันนโยบาย / ขอรับรอง (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Retention Ledger: ตาราง retentionEventId, recordClass, action, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปข้อกำหนดการคง Ledger Digest แม้เมื่อ PDPA ขอ Erasure, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /checkout/status หรือ /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Retention Matrix):

Posture Strip ด้านบน + แท็บสลับระหว่าง ตารางเก็บรักษา, รับทราบ/Hold และ Audit Log + Slide-Over Drawer สำหรับตรวจ traceId และเงื่อนไขทางกฎหมาย

Mobile (390px — LINE Mini App Safe-Area Retention):

Safe-Area Header + Hold/2FA Pill + Compact Schedule Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (รับทราบ (2FA), ดู /finance/audit-logs, ยกระดับ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Schedules & Hold Sync), SUCCESS (แสดง retentionEventId, sha256 และ traceId), ERROR (Step-Up Required, Legal Hold Locked, Jurisdiction Conflict, Rate Limited, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeRetentionSchedule, requestLegalHoldReview, verifyRetentionDigest, exportRedactedRetentionCertificate)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนยืนยันการรับทราบหรือขอทบทวน Hold, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 6 — ปิดท้ายหรือเริ่มกลุ่มที่ 7): แจ้ง Route ถัดไปเพื่อปิดกลุ่ม 6 หรือเข้าสู่ กลุ่มที่ 7 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 63 / 92: /finance/audit/attestations (หรือ /finance/audit/certificates) — ศูนย์ใบรับรองความถูกต้องทางการเงินและการตรวจสอบลายเซ็นดิจิทัล (Audit Attestations, Cryptographic Certificates & Verification Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–5 และหน้าก่อนหน้าในกลุ่ม 6 (/finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates, /finance/compliance, /finance/chargebacks, /finance/audit-logs, /finance/audit/retention) โดยใช้ URL ชุดเดียวกัน (/finance/audit/attestations) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะใบรับรอง (ISSUED_VERIFIED, PENDING_ANCHOR, SUPERSEDED_BY_CONTRA, REVOKED_LEGAL_HOLD, EXPIRED_WINDOW, QUARANTINED_MISMATCH, MODERATION_SUSPENDED), certificateNo, Merkle/Root Digest, ผลการตรวจ Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสอบสลิป HR-06 (±5%) และสถานะการระงับจาก /moderation มาจาก Server/Attestation & Signing Service เท่านั้น ห้ามออกใบรับรอง ตรวจลายเซ็น หรือคำนวณยอด/ส่วนลด/CV/PV ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการออกใบรับรอง การบันทึกการเพิกถอน/แทนที่ด้วย Contra Digest หรือการตรวจสอบซ้ำ ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลส่วนบุคคล เลขบัญชี/บัตร/ภาษี รหัสภายใน อีเมล/เบอร์โทร/LINE ID และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Certificate Registry, Hash Cross-Checker & Attestation Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Audit / Attestations), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 6): เชื่อมกลับไป /finance/ledger, /finance/reports, /finance/kyc, /finance/payouts, /finance/bank-accounts, /finance/tax-profiles, /finance/reconciliation, /finance/disputes, /finance/invoices, /finance/credit-notes, /finance/settlements, /finance/audit-trails, /finance/wallets, /finance/fx-rates, /finance/compliance, /finance/chargebacks, /finance/audit-logs และ /finance/audit/retention พร้อมตัวกรอง (Verified, Pending Anchor, Contra Superseded, Legal Hold)

Center Attestation Stage:

Signing & Clearance Strip: แสดงจำนวนใบรับรองที่ออกแล้ว, สัดส่วนงวดที่ผ่าน Cleared Order Rule 3 เงื่อนไข, อัตราความสอดคล้อง HR-06 (±5%), สถานะ Key Rotation และเวลา Sync ล่าสุดจาก Server

Attestation Certificates Table: คอลัมน์ Certificate No, Scope / Period, Root Digest (Masked), Signer Key ID, Status, traceId และปุ่ม (เปิดหน้าตรวจสาธารณะ, ขอ Signed PDF)

Public Certificate Cross-Check Bar: ช่องกรอก/เลือก certificateNo เพื่อเปิดหรือตรวจโยงไปยัง /verify/certificate/[certificateNo] (พร้อมตัวกรองเตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ออกใบรับรองงวดใหม่ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Verification Feed: ตาราง verifyEventId, certificateNo, result, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการคงหลักฐานเมื่อมี Contra Adjustment, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /finance/audit-trails หรือ /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Attestation Matrix):

Signing Strip ด้านบน + แท็บสลับระหว่าง ใบรับรอง, ตรวจ Digest และ Verification Log + Slide-Over Drawer สำหรับดู traceId และ Key Metadata

Mobile (390px — LINE Mini App Safe-Area Attestations):

Safe-Area Header + Cert/2FA Pill + Compact Certificate Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ออกใบรับรอง (2FA), ตรวจ /verify/certificate, ดู /finance/audit-trails)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Certificates & Digest Sync), SUCCESS (แสดง certificateNo, attestationId และ traceId), ERROR (Step-Up Required, Anchor Pending, Superseded By Contra, Legal Hold Locked, Moderation Locked พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (issueAuditAttestationCertificate, verifyAttestationCertificate, requestAttestationSignedArtifact, acknowledgeAttestationHold)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ก่อนออกใบรับรองหรือขอไฟล์สำคัญ, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Entry เดิม และเชื่อมตรงกับ /verify/certificate/[certificateNo]

หน้าถัดไป (กลุ่มที่ 6 — ปิดท้ายหรือเริ่มกลุ่มที่ 7): แจ้ง Route ถัดไปเพื่อปิดกลุ่ม 6 หรือเข้าสู่ กลุ่มที่ 7 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 64 / 92: /commerce/catalog (เริ่มต้นกลุ่มที่ 7 — พาณิชย์ สินค้า และข้อเสนอ / Commerce & Catalog) — ศูนย์แคตตาล็อกสินค้า แพ็กเกจ และนโยบายข้อเสนอ (Catalog Registry, Offer Policy Inspector & Channel Sync Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 (ปิดท้ายกลุ่ม 6 ที่ /finance/audit/attestations และเปิดกลุ่ม 7 ที่ /commerce/catalog) โดยใช้ URL ชุดเดียวกัน (/commerce/catalog) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาขายสุทธิ, สกุลเงินตาม X-Currency, สถานะสินค้า (ACTIVE, DRAFT, OUT_OF_STOCK, HR06_PRICE_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Catalog & Offer Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือเปลี่ยนสถานะสต็อกฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเผยแพร่/อัปเดต Snapshot ข้อเสนอ การรับทราบการระงับจาก /moderation หรือการผูกชุดสื่อกับแคมเปญ ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติราคา/นโยบายเดิม Mask ข้อมูลเจ้าของสินค้า/ซัพพลายเออร์ บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Catalog Matrix, Offer Policy Gate & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Catalog), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไปสรุปกลุ่ม 6 (/finance/ledger, /finance/audit/attestations) และเปิดทางสู่หน้าถัดไปในกลุ่ม 7 (เช่น /commerce/products/[slug], /commerce/offers, /checkout/status) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, พร้อมขาย, ติด Moderation/Hold)

Center Catalog Stage:

Policy & Clearance Strip: แสดงจำนวนรายการที่ Active, สัดส่วนที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนรายการที่อยู่ในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Catalog & Offer Matrix Table: คอลัมน์ SKU / Offer ID, Title, Policy Tier (1P/3P), Price (SSOT), Stock State, Compliance Badge, traceId และปุ่ม (ดูรายละเอียด, คัดลอก Attribution Link, เปิด /checkout/status)

Attribution & Campaign Binding Inspector: แสดงพารามิเตอร์ enroller / campaign ที่รับมาจาก /resolve แบบ Read-Only พร้อมยืนยันว่าไม่ทับ binary_placements และปุ่ม บันทึกการรับทราบการเผยแพร่ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key สำหรับการเปลี่ยนสถานะที่กระทบข้อเสนอ)

Append-Only Catalog Audit Log: ตาราง catalogEventId, offerId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามแสดงคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Catalog Matrix):

Policy Strip ด้านบน + แท็บสลับระหว่าง แคตตาล็อก, Attribution/Policy และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด SKU และ traceId

Mobile (390px — LINE Mini App Safe-Area Catalog):

Safe-Area Header + Currency/2FA Pill + Compact Offer Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกข้อเสนอ, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Catalog & Offer Sync), SUCCESS (แสดง offerId, snapshotDigest และ traceId), ERROR (Step-Up Required, Offer Expired, Stock Depleted, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (publishOfferSnapshot, acknowledgeOfferModerationHold, bindCatalogAttributionRef, verifyCatalogDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการปรับสถานะข้อเสนอหรือการเผยแพร่ที่กระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 (เช่น /commerce/offers หรือ /commerce/bundles) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 65 / 92: /commerce/products/[slug] — หน้าต่างรายละเอียดสินค้า แพ็กเกจ และนโยบายข้อเสนอ (Product Detail, Offer Policy & Attribution Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าเปิดกลุ่ม 7 (/commerce/catalog) โดยใช้ Route เดียวกัน (/commerce/products/[slug]) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาขายสุทธิตาม X-Currency, สถานะสินค้า (AVAILABLE, LOW_STOCK, SOLD_OUT, HR06_PRICE_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Catalog & Offer Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือแก้ยอดคงคลังฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึกการยอมรับเงื่อนไข การผูก Attribution หรือการออกใบเสร็จ/หลักฐาน ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลผู้ขาย/เจ้าของสินค้า บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Media Gallery, SSOT Offer Matrix & Attribution Inspector):

Top Context & Shell Bar: Breadcrumb (Commerce / Catalog / [slug]), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices) และทางลัดไปหน้าถัดไปในกลุ่ม 7 (เช่น /commerce/offers, /checkout/status) พร้อมตัวกรอง Variants/Media (All Media, Spec Sheet, Compliance Proof)

Center Product Stage:

Media & Proof Gallery: แสดงภาพ/สื่อที่ผ่านการตรวจสอบสิทธิ์และ Redaction แล้ว (ไม่มีการฝัง Secret/PAT หรือลายน้ำข้อมูลส่วนบุคคล) พร้อมป้าย OfferPolicySchema (1P_PLATFORM / 3P_BRAND / 3P_CREATOR)

SSOT Price, Stock & Rule-3 Clearance Card: แสดงราคาสุทธิ หน่วยสกุลเงิน ระดับสต็อก สถานะความพร้อมของ Cleared Order Rule 3 เงื่อนไข กรอบ HR-06 (±5%) สำหรับการตรวจสลิป และเวลา Sync ล่าสุดจาก Server

Variant & Policy Selector (Read-Only Guard): เลือกตัวเลือกสินค้าที่ Server อนุญาต แสดงตารางเงื่อนไขการคืน/Contra และลิงก์ไป /checkout/status

Append-Only SKU Event Feed: ตาราง skuEventId, slug, action, snapshotRef, sha256, timestamp

Right Compliance & Attribution Rail (Sticky): แสดง Attribution (enroller / campaign) จาก /resolve แบบไม่เปิดเผยคอมมิชชันลับ, ปุ่ม ยืนยันการรับทราบข้อเสนอ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ), ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive PDP Matrix):

Gallery + SSOT Price Strip ด้านบน + แท็บสลับระหว่าง สเปก & นโยบาย, Attribution/Rule 3 และ Event Log + Slide-Over Drawer สำหรับตรวจ traceId

Mobile (390px — LINE Mini App Safe-Area PDP):

Safe-Area Header + Price/2FA Pill + Compact Media & Variant Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ดำเนินการต่อ (2FA), ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Gallery & SKU Sync), SUCCESS (แสดง skuId, snapshotDigest และ traceId), ERROR (Step-Up Required, Slug Not Found, Out Of Stock, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeProductOfferTerms, bindProductAttributionSnapshot, requestProductComplianceArtifact, verifyProductSnapshotDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการยืนยันข้อเสนอที่มีผลผูกพันหรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 (เช่น /commerce/offers หรือ /commerce/bundles) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 66 / 92: /commerce/offers — ศูนย์ข้อเสนอ แพ็กเกจโปรโมชัน และโควตานโยบาย (Offers Registry, Bundle Allocation & Policy Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug]) โดยใช้ URL ชุดเดียวกัน (/commerce/offers) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาสุทธิตาม X-Currency, โควตาและสถานะข้อเสนอ (ACTIVE, SCHEDULED, EXHAUSTED, PAUSED_HR06_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Offer & Campaign Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือเปิด/ปิดข้อเสนอที่มีผลต่อยอดฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเผยแพร่/ระงับ Snapshot ข้อเสนอ การรับทราบการปรับโควตา หรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติข้อเสนอเดิม Mask ข้อมูลเจ้าของสินค้า/พันธมิตร บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Offer Policy Matrix, Quota Inspector & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Offers), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices) และทางลัดไปหน้าถัดไปในกลุ่ม 7 (เช่น /commerce/bundles, /checkout/status) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Active Offers, Moderation/Hold)

Center Offers Stage:

Offer Policy & Clearance Strip: แสดงจำนวนข้อเสนอที่เปิดใช้งาน, สัดส่วนที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนรายการที่อยู่ในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Offers & Quotas Table: คอลัมน์ Offer ID, Title, Tier (1P/3P), Net Price (SSOT), Quota Used, Compliance Badge, traceId และปุ่ม (ดูสินค้า, คัดลอก Attribution Link, ตรวจ /checkout/status)

Attribution & Campaign Binding Card: แสดง enroller / campaign ที่รับมาจาก /resolve แบบ Read-Only พร้อมยืนยันว่าไม่ทับ binary_placements และปุ่ม ยืนยันการรับทราบโควตา (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Offer Audit Log: ตาราง offerEventId, offerId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Offer Matrix):

Policy Strip ด้านบน + แท็บสลับระหว่าง รายการข้อเสนอ, Attribution/โควตา และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Offers):

Safe-Area Header + Currency/2FA Pill + Compact Offer Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกข้อเสนอ, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Offers & Quota Sync), SUCCESS (แสดง offerId, quotaDigest และ traceId), ERROR (Step-Up Required, Quota Exhausted, Offer Expired, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeOfferQuota, bindOfferAttributionRef, requestOfferComplianceSnapshot, verifyOfferChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะข้อเสนอหรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 67 / 92: /commerce/bundles — ศูนย์ชุดบันเดิล แพ็กเกจจับคู่ และนโยบายโควตาข้าม SKU (Bundles Registry, Allocation Rules & Cross-SKU Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers) โดยใช้ Route เดียวกัน (/commerce/bundles) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาสุทธิของบันเดิลตาม X-Currency, สถานะชุดสินค้า (ACTIVE, PARTIAL_STOCK, UNAVAILABLE, HR06_PRICE_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การแบ่งสัดส่วน OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Bundle & Offer Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือปรับสต็อกรวมของบันเดิลฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเผยแพร่/อัปเดต Snapshot บันเดิล การรับทราบการปรับสัดส่วนหรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลเจ้าของสินค้า/พันธมิตร บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Bundle Composition Matrix, Policy Split Inspector & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Bundles), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices) และทางลัดไปหน้าถัดไปในกลุ่ม 7 (เช่น /checkout/status, /commerce/collections) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, พร้อมจัดส่ง, ติด Moderation/Hold)

Center Bundles Stage:

Bundle Readiness & Clearance Strip: แสดงจำนวนบันเดิลที่พร้อมขาย, สัดส่วนรายการที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Bundles Registry Table: คอลัมน์ Bundle ID, Title, Components Count, Tier Split (1P/3P), Net Price (SSOT), Compliance Badge, traceId และปุ่ม (ดูส่วนประกอบ, คัดลอก Attribution Link, ตรวจ /checkout/status)

Component Lineage & Attribution Card: แสดงรายการ SKU ย่อยแบบ Read-Only, พารามิเตอร์ enroller / campaign จาก /resolve (ไม่ทับ binary_placements), ปุ่ม ยืนยันการรับทราบโควตาบันเดิล (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Bundle Audit Log: ตาราง bundleEventId, bundleId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Bundle Matrix):

Readiness Strip ด้านบน + แท็บสลับระหว่าง รายการบันเดิล, ส่วนประกอบ & Attribution และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Bundles):

Safe-Area Header + Currency/2FA Pill + Compact Bundle Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกบันเดิล, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Bundles & Component Sync), SUCCESS (แสดง bundleId, compositionDigest และ traceId), ERROR (Step-Up Required, Component Out Of Stock, Policy Conflict, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeBundleAllocation, bindBundleAttributionRef, requestBundleComplianceSnapshot, verifyBundleChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะบันเดิลหรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 68 / 92: /commerce/collections — ศูนย์คอลเลกชัน หมวดหมู่คัดสรร และนโยบายการจัดกลุ่มสินค้า (Collections Registry, Curation Rules & Attribution Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles) โดยใช้ Route เดียวกัน (/commerce/collections) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ช่วงราคาอ้างอิงตาม X-Currency, สถานะคอลเลกชัน (ACTIVE, SEASONAL_DRAFT, ARCHIVED, HR06_PRICE_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Merchandising & Curation Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือจัดลำดับสิทธิ์การจ่ายฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเผยแพร่/อัปเดต Snapshot คอลเลกชัน การรับทราบการปรับสัดส่วนหรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลเจ้าของสินค้า/พันธมิตร บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Curation Matrix, Policy Split Inspector & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Collections), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices) และทางลัดไปหน้าถัดไปในกลุ่ม 7 (เช่น /checkout/status, /commerce/categories) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Featured, Moderation/Hold)

Center Collections Stage:

Curation & Clearance Strip: แสดงจำนวนคอลเลกชันที่เปิดใช้งาน, สัดส่วนรายการที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Collections Registry Table: คอลัมน์ Collection ID, Title, Items Count, Tier Mix (1P/3P), Price Range (SSOT), Compliance Badge, traceId และปุ่ม (ดูรายการสินค้า, คัดลอก Attribution Link, ตรวจ /checkout/status)

Lineage & Attribution Binding Card: แสดง enroller / campaign ที่รับมาจาก /resolve แบบ Read-Only (ยืนยันว่าไม่ทับ binary_placements), ปุ่ม ยืนยันการรับทราบคอลเลกชัน (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Collection Audit Log: ตาราง collectionEventId, collectionId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Curation Matrix):

Curation Strip ด้านบน + แท็บสลับระหว่าง รายการคอลเลกชัน, Attribution/นโยบาย และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Collections):

Safe-Area Header + Currency/2FA Pill + Compact Collection Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกคอลเลกชัน, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Collections & Sync), SUCCESS (แสดง collectionId, curationDigest และ traceId), ERROR (Step-Up Required, Collection Empty, Policy Conflict, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeCollectionSnapshot, bindCollectionAttributionRef, requestCollectionComplianceReport, verifyCollectionChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะคอลเลกชันหรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 (เช่น /commerce/categories หรือ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 69 / 92: /commerce/categories — ศูนย์หมวดหมู่สินค้า โครงสร้าง Taxonomy และนโยบายเกณฑ์การเคลียร์ (Categories Registry, Taxonomy Governance & Rule-3 Clearance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections) โดยใช้ Route เดียวกัน (/commerce/categories) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: โครงสร้างต้นไม้หมวดหมู่ (categoryId, parentId, depth), สถานะการใช้งาน (ACTIVE, RESTRICTED_COMPLIANCE, DRAFT, HR06_REVIEW_REQUIRED, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Taxonomy & Policy Service เท่านั้น ห้ามจัดอันดับสิทธิ์การจ่าย คำนวณส่วนลด/CV/PV หรือปลดล็อกหมวดที่ถูกระงับฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเผยแพร่ Snapshot หมวดหมู่ การรับทราบเงื่อนไขตามเขตอำนาจ (X-Country) หรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลเจ้าของสินค้า/พันธมิตร บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Taxonomy Tree, Policy Gate Matrix & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Categories), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/compliance) และทางลัดไปหน้าถัดไปในกลุ่ม 7 (เช่น /checkout/status, /commerce/compare) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Rule 3 Ready, Moderation/Hold)

Center Categories Stage:

Taxonomy Health & Clearance Strip: แสดงจำนวนหมวดที่ Active, สัดส่วนหมวดที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนรายการในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Category Tree & Policy Table: แสดงลำดับชั้นแบบ Read-Only พร้อมคอลัมน์ Category ID, Name, Tier Eligibility (1P/3P), SKU Count, Compliance Badge, traceId และปุ่ม (กรองใน Catalog, ดูนโยบาย Contra, ตรวจ /checkout/status)

Lineage & Attribution Binding Card: แสดง enroller / campaign ที่รับมาจาก /resolve แบบ Read-Only (ยืนยันว่าไม่ทับ binary_placements), ปุ่ม ยืนยันการรับทราบเกณฑ์หมวดหมู่ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Category Audit Log: ตาราง taxonomyEventId, categoryId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Taxonomy Matrix):

Health Strip ด้านบน + แท็บสลับระหว่าง ต้นไม้หมวดหมู่, Attribution/เกณฑ์ และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Categories):

Safe-Area Header + Currency/2FA Pill + Compact Category Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกหมวด, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Taxonomy & Policy Sync), SUCCESS (แสดง categoryId, taxonomyDigest และ traceId), ERROR (Step-Up Required, Category Restricted, Policy Mismatch, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeCategoryPolicy, bindCategoryAttributionRef, requestCategoryComplianceSnapshot, verifyCategoryChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะหมวดหมู่หรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 (เช่น /commerce/compare หรือ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 70 / 92: /commerce/compare — ศูนย์เปรียบเทียบสินค้า แพ็กเกจ และนโยบายข้อเสนอ (Product & Offer Comparison, Spec Matrix & Clearance Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories) โดยใช้ Route เดียวกัน (/commerce/compare) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาสุทธิหลังปรับตาม X-Currency, สถานะเปรียบเทียบ (COMPARABLE, STOCK_MISMATCH, HR06_PRICE_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Comparison & Offer Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือจัดอันดับความคุ้มค่าฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึก Snapshot ชุดเปรียบเทียบ การรับทราบข้อแตกต่างของนโยบาย หรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลเจ้าของสินค้า/ซัพพลายเออร์ บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Side-by-Side Spec Matrix, Policy Diff & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Compare), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices) และทางลัดไปหน้าถัดไปในกลุ่ม 7 (เช่น /checkout/status, /commerce/search) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Rule 3 Ready, Highlight Diffs Only)

Center Comparison Stage:

Comparison Readiness & Clearance Strip: แสดงจำนวนรายการที่กำลังเทียบ (สูงสุดตามโควตา SSOT), สัดส่วนที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Side-by-Side Comparison Matrix (Read-Only SSOT): คอลัมน์เทียบราย SKU/Offer (SKU / Offer ID, Policy Tier, Net Price, Stock State, Return/Contra Policy, Compliance Badge, traceId) พร้อมปุ่ม (เปิด PDP, คัดลอก Attribution Link, ตรวจ /checkout/status)

Lineage & Snapshot Binding Card: แสดง enroller / campaign จาก /resolve แบบ Read-Only (ยืนยันว่าไม่ทับ binary_placements), ปุ่ม บันทึก Snapshot ชุดเปรียบเทียบ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Comparison Audit Log: ตาราง compareEventId, setDigest, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Comparison Matrix):

Readiness Strip ด้านบน + แท็บสลับระหว่าง ตารางเทียบ, ความต่างนโยบาย/Rule 3 และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Compare):

Safe-Area Header + Currency/2FA Pill + Horizontal Swipeable Spec Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกไป Checkout, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Matrix & Sync), SUCCESS (แสดง compareId, setDigest และ traceId), ERROR (Step-Up Required, Comparison Limit Exceeded, Item Unavailable, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (saveComparisonSnapshot, bindComparisonAttributionRef, requestComparisonComplianceCheck, verifyComparisonDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะหรือบันทึก Snapshot ที่อ้างอิงยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 (เช่น /commerce/search หรือเข้าสู่เฟส Checkout/Order Fulfillment ที่ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 71 / 92: /commerce/search — ศูนย์ค้นหาสินค้า ข้อเสนอ และตัวกรองตามนโยบาย (Commerce Search, Discovery & Faceted Governance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare) โดยใช้ Route เดียวกัน (/commerce/search) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: อันดับผลการค้นหา, Facet Count, ราคาสุทธิตาม X-Currency, สถานะสินค้า (AVAILABLE, LOW_STOCK, HR06_PRICE_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Search & Ranking Service เท่านั้น ห้ามจัดอันดับสิทธิ์การจ่าย คำนวณส่วนลด/CV/PV หรือซ่อน/เปิดรายการที่ถูกระงับจาก /moderation ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึก Snapshot คำค้นหาเชิงนโยบาย การรับทราบผลกรองที่ติด Hold หรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask คำค้นหาที่มีข้อมูลส่วนบุคคล เลขบัญชี/บัตร/ภาษี รหัสภายใน อีเมล/เบอร์โทร/LINE ID และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Facet Rail, Ranked Results Matrix & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Search), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail & Facet Controls (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices) และทางลัดไปหน้าถัดไปในกลุ่ม 7 (เช่น /checkout/status, /commerce/saved) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Rule 3 Ready, HR-06 ±5%, Exclude Held)

Center Search Stage:

Query & Index Health Strip: ช่องค้นหาที่ผ่านการ Sanitize/Redact (มีตัวกรองเตือนห้ามใส่ Secret/PAT/รหัสผ่าน), แสดง indexSnapshotId, จำนวนผลลัพธ์, สัดส่วนที่ผ่าน Cleared Order Rule 3 เงื่อนไข และเวลา Sync ล่าสุดจาก Server

Search Results Table / Cards (SSOT): คอลัมน์ SKU / Offer ID, Title, Tier (1P/3P), Net Price (SSOT), Relevance/Policy Tag, Compliance Badge, traceId และปุ่ม (เปิด PDP, เพิ่มเทียบที่ /commerce/compare, ตรวจ /checkout/status)

Lineage & Query Snapshot Card: แสดง enroller / campaign จาก /resolve แบบ Read-Only (ยืนยันว่าไม่ทับ binary_placements), ปุ่ม บันทึก Snapshot ผลการค้นหา (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Search Audit Log: ตาราง searchEventId, queryDigest, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Search Matrix):

Query Strip ด้านบน + แท็บสลับระหว่าง ผลลัพธ์, ตัวกรอง & Attribution และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Search):

Safe-Area Header + Currency/2FA Pill + Compact Search Bar & Facet Chips (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เปิดเทียบ, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Results & Facet Sync), SUCCESS (แสดง queryId, indexDigest และ traceId), ERROR (Step-Up Required, Query Blocked By Policy, Index Stale, Moderation Locked, Rate Limited พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (saveSearchSnapshot, bindSearchAttributionRef, requestSearchComplianceAudit, verifySearchIndexDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่บันทึก Snapshot หรือกระทบสถานะข้อเสนอ, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (กลุ่มที่ 7 — พาณิชย์ / สินค้า / ข้อเสนอ): ระบุ Route ถัดไปในกลุ่ม 7 (เช่น /commerce/saved หรือเข้าสู่เฟส Checkout/Order Fulfillment ที่ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 72 / 92: /commerce/saved (หรือ /commerce/wishlist) — ศูนย์รายการที่บันทึก ชุดคัดสรรส่วนตัว และนโยบายการจองสิทธิ์ (Saved Items, Shortlists & Policy Eligibility Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search) โดยใช้ Route เดียวกัน (/commerce/saved) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาสุทธิตาม X-Currency, สถานะรายการที่บันทึก (SAVED_ACTIVE, PRICE_SHIFTED_HR06, LOW_STOCK_ALERT, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Saved & Offer Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือล็อกโควตาที่มีผลต่อยอดฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึก/นำออก/รับทราบการเปลี่ยนเงื่อนไข การผูก Attribution หรือการส่งต่อชุดรายการ ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลเจ้าของสินค้า/ผู้ขาย บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Saved Items Matrix, Drift Inspector & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Saved), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices) และทางลัดไปเฟส Checkout/Fulfillment (เช่น /checkout/status) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, HR-06 Drift, Rule 3 Ready, Moderation/Hold)

Center Saved Stage:

Drift & Clearance Strip: แสดงจำนวนรายการที่บันทึก, รายการที่เกิดการเปลี่ยนราคา/สถานะเทียบกับ Snapshot เดิม, ความพร้อมตาม Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสลิป HR-06 (±5%) และเวลา Sync ล่าสุดจาก Server

Saved Items Table (SSOT): คอลัมน์ Saved ID, SKU / Offer ID, Tier (1P/3P), Net Price (SSOT), Drift Tag, Compliance Badge, traceId และปุ่ม (เปิด PDP, ส่งไป /commerce/compare, ตรวจ /checkout/status)

Lineage & Snapshot Acknowledgement Card: แสดง enroller / campaign จาก /resolve แบบ Read-Only (ยืนยันว่าไม่ทับ binary_placements), ปุ่ม ยืนยันการรับทราบความเปลี่ยนแปลง (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Saved Audit Log: ตาราง savedEventId, itemRef, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Saved Matrix):

Drift Strip ด้านบน + แท็บสลับระหว่าง รายการที่บันทึก, Attribution/Drift และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Saved):

Safe-Area Header + Currency/2FA Pill + Compact Saved Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันการรับทราบ, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Saved Items & Drift Sync), SUCCESS (แสดง savedId, snapshotDigest และ traceId), ERROR (Step-Up Required, Item Removed, Policy Conflict, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeSavedPriceDrift, bindSavedAttributionRef, requestSavedComplianceCheck, verifySavedChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่บันทึก Snapshot ผูกพันหรือกระทบสถานะข้อเสนอ, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 7 หรือเข้าสู่เฟส Checkout/Order Fulfillment): ระบุ Route ถัดไป (เช่น /commerce/creators หรือ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 73 / 92: /commerce/creators (หรือ /commerce/creator-storefronts) — ศูนย์หน้าร้านครีเอเตอร์ ชุดสื่อรับรอง และนโยบายการผูกข้อเสนอ (Creator Storefronts, Media Governance & Attribution Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search, /commerce/saved) โดยใช้ Route เดียวกัน (/commerce/creators) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ราคาสุทธิตาม X-Currency, สถานะหน้าร้านและชุดข้อเสนอ (ACTIVE_VERIFIED, MEDIA_REVIEW_PENDING, HR06_PRICE_REVIEW, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Creator Commerce & Policy Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือเปิดเผยอัตราส่วนแบ่งลับฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเผยแพร่ Snapshot หน้าร้าน การรับทราบการปรับนโยบายสื่อ หรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลส่วนตัวของครีเอเตอร์/เจ้าของสินค้า บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Creator Storefront Matrix, Policy Tier Inspector & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Creators), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search, /commerce/saved, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/compliance) และทางลัดไปเฟส Checkout/Fulfillment (เช่น /checkout/status) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Rule 3 Ready, Moderation/Hold)

Center Creators Stage:

Storefront & Clearance Strip: แสดงจำนวนหน้าร้านที่ผ่านการรับรอง, สัดส่วนข้อเสนอที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Creator Storefronts & Offerings Table (SSOT): คอลัมน์ Storefront ID, Creator Alias (Masked), Policy Tier (1P/3P), Featured Offers, Compliance Badge, traceId และปุ่ม (เปิดรายการ, คัดลอก Attribution Link, ตรวจ /checkout/status)

Lineage & Policy Binding Card: แสดง enroller / campaign จาก /resolve แบบ Read-Only (ยืนยันว่าไม่ทับ binary_placements), ปุ่ม ยืนยันการรับทราบชุดสื่อ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Creator Audit Log: ตาราง creatorEventId, storefrontId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Storefront Matrix):

Clearance Strip ด้านบน + แท็บสลับระหว่าง หน้าร้านครีเอเตอร์, Attribution/นโยบาย และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Creators):

Safe-Area Header + Currency/2FA Pill + Compact Storefront Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกหน้าร้าน, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Storefronts & Sync), SUCCESS (แสดง storefrontId, mediaDigest และ traceId), ERROR (Step-Up Required, Media Unverified, Policy Mismatch, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeCreatorMediaSnapshot, bindCreatorAttributionRef, requestCreatorComplianceAudit, verifyCreatorChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะหน้าร้านหรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 7 หรือเข้าสู่เฟส Checkout/Order Fulfillment): ระบุ Route ถัดไป (เช่น /commerce/brands หรือ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 74 / 92: /commerce/brands (หรือ /commerce/brand-hubs) — ศูนย์แบรนด์พันธมิตร การรับรองนโยบาย และสถานะความพร้อมของข้อเสนอ (Brand Hubs, Offer Policy Governance & Attribution Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search, /commerce/saved, /commerce/creators) โดยใช้ Route เดียวกัน (/commerce/brands) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ช่วงราคาอ้างอิงตาม X-Currency, สถานะแบรนด์และข้อเสนอ (VERIFIED_ACTIVE, COMPLIANCE_REVIEW, HR06_VARIANCE_FLAG, RULE_3_ELIGIBLE, DISPUTE_HELD, MODERATION_LOCKED), การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Brand & Offer Governance Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV หรือเปิดเผยอัตราส่วนแบ่งลับฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเผยแพร่ Snapshot แบรนด์ การรับทราบการปรับเงื่อนไขหรือการผูก Attribution ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลนิติบุคคล/เจ้าของแบรนด์ บัญชีรับเงิน อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Brand Registry Matrix, Policy Tier Inspector & Attribution Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Brands), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search, /commerce/saved, /commerce/creators, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/compliance) และทางลัดไปเฟส Checkout/Fulfillment (เช่น /checkout/status) พร้อมตัวกรอง (1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Rule 3 Ready, Moderation/Hold)

Center Brands Stage:

Brand Clearance & SLA Strip: แสดงจำนวนแบรนด์ที่ Active, สัดส่วนข้อเสนอที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%) สำหรับการตรวจสลิป, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Brand Hubs & Offerings Table (SSOT): คอลัมน์ Brand ID, Brand Name (Masked), Policy Tier (1P/3P), Active SKUs, Compliance Badge, traceId และปุ่ม (กรองแคตตาล็อก, คัดลอก Attribution Link, ตรวจ /checkout/status)

Lineage & Policy Binding Card: แสดง enroller / campaign จาก /resolve แบบ Read-Only (ยืนยันว่าไม่ทับ binary_placements), ปุ่ม ยืนยันการรับทราบข้อกำหนดแบรนด์ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Brand Audit Log: ตาราง brandEventId, brandId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Brand Matrix):

Clearance Strip ด้านบน + แท็บสลับระหว่าง แบรนด์พันธมิตร, Attribution/นโยบาย และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด OfferPolicySchema และ traceId

Mobile (390px — LINE Mini App Safe-Area Brands):

Safe-Area Header + Currency/2FA Pill + Compact Brand Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (เลือกแบรนด์, ดู /checkout/status, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Brands & Sync), SUCCESS (แสดง brandId, policyDigest และ traceId), ERROR (Step-Up Required, Brand Unverified, Policy Conflict, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeBrandPolicySnapshot, bindBrandAttributionRef, requestBrandComplianceAudit, verifyBrandChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะแบรนด์หรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 7 หรือเข้าสู่เฟส Checkout/Order Fulfillment): ระบุ Route ถัดไป (เช่น /commerce/reviews หรือ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 75 / 92: /commerce/reviews (หรือ /commerce/verified-feedback) — ศูนย์รีวิวที่ผ่านการยืนยันคำสั่งซื้อและนโยบายการกลั่นกรองหลักฐาน (Verified Buyer Reviews, Moderation Evidence & Policy Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และหน้าก่อนหน้าในกลุ่ม 7 (/commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search, /commerce/saved, /commerce/creators, /commerce/brands) โดยใช้ Route เดียวกัน (/commerce/reviews) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการยืนยันการซื้อ (VERIFIED_CLEARED_RULE_3, PENDING_SETTLEMENT, DISPUTE_LINKED, MODERATION_QUARANTINED, HR06_FLAGGED_CONTEXT, REDACTED_ARCHIVED), คะแนนรวมและสัดส่วนรีวิว, นโยบายการแสดงผลของ OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), เงื่อนไข Cleared Order Rule 3 เงื่อนไข, กรอบตรวจสลิป HR-06 ±5% และสถานะการระงับจาก /moderation มาจาก Server/Review & Moderation Service เท่านั้น ห้ามจัดอันดับความน่าเชื่อถือ ซ่อน/เปิดรีวิวที่ถูกระงับ หรือคำนวณผลกระทบต่อ CV/PV/คอมมิชชันฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการส่งรีวิวที่อ้างอิงคำสั่งซื้อ การบันทึกการรับทราบข้อโต้แย้ง การแนบหลักฐานประกอบการกลั่นกรอง หรือการบันทึก Contra Moderation Note ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ชื่อผู้ซื้อ/ครีเอเตอร์/ผู้ขาย เลขคำสั่งซื้อเต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Verified Review Matrix, Evidence Inspector & Moderation Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Commerce / Reviews), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — กลุ่มที่ 7): เชื่อมกลับไป /commerce/catalog, /commerce/products/[slug], /commerce/offers, /commerce/bundles, /commerce/collections, /commerce/categories, /commerce/compare, /commerce/search, /commerce/saved, /commerce/creators, /commerce/brands, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/disputes) และทางลัดไปเฟส Checkout/Fulfillment (เช่น /checkout/status) พร้อมตัวกรอง (Rule 3 Verified, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Dispute Linked, Moderation/Hold)

Center Reviews Stage:

Verification & Clearance Strip: แสดงสัดส่วนรีวิวที่ผูกกับคำสั่งซื้อที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนเคสที่พัวพันกับ HR-06 (±5%) หรือข้อพิพาท, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Verified Reviews Table (SSOT): คอลัมน์ Review ID, SKU / Offer Ref, Tier (1P/3P), Purchase Proof State, Moderation Status, traceId และปุ่ม (อ่านหลักฐาน, เปิด PDP, ตรวจ /checkout/status)

Redacted Evidence & Acknowledgement Composer: ช่องกรอกคำชี้แจง/การรับทราบ (มีตัวกรองเตือนห้ามใส่ Secret/PAT/รหัสผ่าน/ข้อมูลส่วนบุคคลเต็ม) และปุ่ม ยืนยันการรับทราบ / ส่งหลักฐาน (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key เฉพาะ Action ที่เปลี่ยนสถานะ)

Append-Only Review Audit Log: ตาราง reviewEventId, reviewId, action, actor, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎการห้ามเปิดเผยคอมมิชชันลับหรือคำนวณ CV/PV ฝั่ง Client, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Review Matrix):

Clearance Strip ด้านบน + แท็บสลับระหว่าง รายการรีวิว, หลักฐาน/รับทราบ และ Audit Log + Slide-Over Drawer สำหรับตรวจรายละเอียด traceId และสถานะ Rule 3

Mobile (390px — LINE Mini App Safe-Area Reviews):

Safe-Area Header + Verification/2FA Pill + Compact Review Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ส่งหลักฐาน (2FA), ดู /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Reviews & Moderation Sync), SUCCESS (แสดง reviewId, evidenceDigest และ traceId), ERROR (Step-Up Required, Unverified Purchase, Moderation Locked, Duplicate Submission, Dispute Hold พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeReviewModeration, submitRedactedReviewEvidence, bindReviewAttributionRef, verifyReviewChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะรีวิวหรือแนบหลักฐานที่มีผลต่อข้อพิพาท, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดกลุ่มที่ 7 หรือเข้าสู่เฟส Checkout/Order Fulfillment): ระบุ Route ถัดไป (เช่น /commerce/policies หรือเริ่มเฟส Checkout/Order Fulfillment ที่ /checkout/status) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 76 / 92: /checkout/status (เปิดเฟส Checkout & Order Fulfillment ต่อจากกลุ่มที่ 7) — ศูนย์สถานะการชำระเงิน การยืนยันสลิป และเกณฑ์การเคลียร์คำสั่งซื้อ (Checkout Status, Slip Verification Gate & Rule-3 Clearance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6 และกลุ่ม 7 (ซึ่งปิดท้ายการลงทะเบียนพาณิชย์ที่ /commerce/reviews และเข้าสู่เฟส Checkout/Order Fulfillment ที่ /checkout/status) โดยใช้ Route เดียวกัน (/checkout/status) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ยอดเรียกเก็บสุทธิ, สกุลเงินตาม X-Currency, สถานะคำสั่งซื้อและสลิป (PENDING_SLIP, HR06_VARIANCE_REVIEW, RULE_3_PENDING, CLEARED_FOR_SETTLEMENT, DISPUTE_HELD, MODERATION_LOCKED, REFUND_CONTRA_ISSUED), โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Checkout & Payment Clearance Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV ผลต่างสลิป หรือปลดล็อกสถานะเคลียร์ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการแนบหลักฐานการชำระเงิน การบันทึกการรับทราบผลต่าง HR-06 (±5%) การยืนยันความครบถ้วนของ Cleared Order Rule 3 เงื่อนไข หรือการออก Contra/Refund Guard ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask เลขบัญชีธนาคาร/บัตร อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Clearance Timeline, HR-06 Variance Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Commerce / Checkout / Status), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Checkout & Fulfillment Bridge): เชื่อมกลับไป /commerce/catalog, /commerce/offers, /commerce/reviews, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไปในเฟส Fulfillment (เช่น /orders/[id]/fulfillment) พร้อมตัวกรอง (Rule 3 Pending, HR-06 ±5% Flag, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Dispute/Hold)

Center Checkout Status Stage:

Rule-3 & HR-06 Gate Strip: แสดงสถานะครบ 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (แบบ Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Order & Payment Milestone Timeline: แสดงลำดับขั้นตั้งแต่สร้างคำสั่งซื้อ ตรวจสลิป ผ่าน HR-06 ครบ Rule 3 จนถึงพร้อม Settlement/Fulfillment พร้อม orderRef และ traceId

Evidence & Step-Up Action Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (มีตัวกรองเตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบสถานะ / แนบหลักฐาน (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Checkout Ledger Feed: ตาราง checkoutEventId, orderRef, rule3State, hr06Band, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Checkout Matrix):

Rule-3 Strip ด้านบน + แท็บสลับระหว่าง ไทม์ไลน์คำสั่งซื้อ, HR-06/หลักฐาน และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Checkout Status):

Safe-Area Header + Status/2FA Pill + Compact Order Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันหลักฐาน (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Order & Slip Sync), SUCCESS (แสดง checkoutEventId, orderDigest และ traceId), ERROR (Step-Up Required, Slip Variance Exceeded, Rule-3 Unmet, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeCheckoutRule3State, submitCheckoutSlipProof, requestContraRefundHold, verifyCheckoutLedgerDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบยอดหรือเปลี่ยนสถานะการเคลียร์, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (เฟส Checkout & Order Fulfillment): ระบุ Route ถัดไป (เช่น /orders/[id]/fulfillment หรือ /orders/[id]/tracking) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 77 / 92: /orders/[id]/fulfillment — ศูนย์จัดส่งสินค้า การยืนยันพัสดุ และเกณฑ์เคลียร์คำสั่งซื้อ (Order Fulfillment, Dispatch Proof & Rule-3 Clearance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และจุดเปิดเฟส Checkout/Order Fulfillment ที่ /checkout/status โดยใช้ Route เดียวกัน (/orders/[id]/fulfillment) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการจัดส่ง (PENDING_PACKING, IN_TRANSIT, DELIVERED_PENDING_RULE_3, RULE_3_CLEARED, HR06_VARIANCE_HOLD, DISPUTE_HELD, MODERATION_LOCKED, RETURN_CONTRA_ISSUED), โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Fulfillment & Settlement Service เท่านั้น ห้ามเปลี่ยนสถานะส่งมอบ คำนวณยอดคงเหลือ/ส่วนแบ่ง หรือปลดล็อกเคลียร์ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึกเลขพัสดุ การอัปโหลดหลักฐานการรับมอบ การรับทราบผลต่าง HR-06 (±5%) หรือการเปิด Contra/Return Guard ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ที่อยู่เต็ม เบอร์โทร/อีเมล/LINE ID เลขบัญชี/บัตร รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Fulfillment Pipeline, Proof Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Orders / [id] / Fulfillment), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Order & Fulfillment Bridge): เชื่อมกลับไป /checkout/status, /commerce/catalog, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/settlements, /finance/disputes) และทางลัดไปหน้าถัดไปในเฟส Fulfillment (เช่น /orders/[id]/tracking) พร้อมตัวกรอง (Rule 3 Ready, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Dispute/Hold)

Center Fulfillment Stage:

Rule-3 & HR-06 Clearance Strip: แสดงสถานะทั้ง 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Shipment & Package Matrix: แสดง packageId, carrierCode (Masked), policyTier (1P/3P), deliveryProofDigest, clearanceState, traceId และปุ่ม (ตรวจใบรับรอง, เปิด /dispute)

Redacted Dispatch Confirmation Card: ช่องกรอกหมายเหตุอ้างอิง/รหัสรับมอบที่ผ่านการ Sanitize/Redact (เตือนห้ามใส่ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันหลักฐานการจัดส่ง (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Fulfillment Ledger Feed: ตาราง fulfillmentEventId, orderId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Fulfillment Matrix):

Clearance Strip ด้านบน + แท็บสลับระหว่าง พัสดุ & Rule 3, ยืนยันหลักฐาน และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Fulfillment):

Safe-Area Header + Rule-3/2FA Pill + Compact Package Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันส่งมอบ (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Shipment & Rule-3 Sync), SUCCESS (แสดง fulfillmentEventId, proofDigest และ traceId), ERROR (Step-Up Required, Carrier Sync Failed, Rule-3 Unmet, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (confirmFulfillmentDeliveryProof, acknowledgeRule3Clearance, requestReturnContraGuard, verifyFulfillmentChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะการจัดส่งหรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (เฟส Checkout & Order Fulfillment): ระบุ Route ถัดไป (เช่น /orders/[id]/tracking) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 78 / 92: /orders/[id]/tracking — ศูนย์ติดตามสถานะการจัดส่งแบบเรียลไทม์ หลักฐานระหว่างทาง และเกณฑ์เคลียร์คำสั่งซื้อ (Shipment Tracking, Transit Telemetry & Rule-3 Clearance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment (/checkout/status, /orders/[id]/fulfillment) โดยใช้ Route เดียวกัน (/orders/[id]/tracking) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: เหตุการณ์ขนส่ง (LABEL_CREATED, PICKED_UP, HUB_TRANSIT, OUT_FOR_DELIVERY, DELIVERED_PENDING_RULE_3, RULE_3_CLEARED, EXCEPTION_HR06_HOLD, DISPUTE_HELD, MODERATION_LOCKED), โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Tracking & Settlement Service เท่านั้น ห้ามเปลี่ยนสถานะส่งมอบ คำนวณยอดคงเหลือ/ส่วนแบ่ง หรือปลดล็อกการเคลียร์ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึก Checkpoint การรับทราบข้อยกเว้นระหว่างทาง การแนบหลักฐานอ้างอิงที่ผ่านการ Redact หรือการเปิด Contra/Exception Guard ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ที่อยู่ปลายทาง เบอร์โทร/อีเมล/LINE ID เลขบัญชี/บัตร รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Telemetry Timeline, Checkpoint Matrix & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Orders / [id] / Tracking), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Order & Fulfillment Bridge): เชื่อมกลับไป /checkout/status, /orders/[id]/fulfillment, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไปในเฟส Fulfillment (เช่น /orders/[id]/receipt หรือ /orders/[id]/returns) พร้อมตัวกรอง (Rule 3 Cleared, HR-06 ±5%, Transit Exceptions, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR)

Center Tracking Stage:

Rule-3 & HR-06 Clearance Strip: แสดงสถานะทั้ง 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Checkpoint & Telemetry Feed: แสดงลำดับจุดคัดแยก (checkpointId, maskedHub, state, proofDigest, timestamp, traceId) พร้อมปุ่ม คัดลอก Trace และลิงก์ไป /orders/[id]/fulfillment

Exception Acknowledgement & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม รับทราบข้อยกเว้น / บันทึกหลักฐาน (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Tracking Ledger Feed: ตาราง trackingEventId, orderId, checkpointRef, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Tracking Matrix):

Clearance Strip ด้านบน + แท็บสลับระหว่าง ไทม์ไลน์ขนส่ง, ข้อยกเว้น/Rule 3 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Tracking):

Safe-Area Header + Telemetry/2FA Pill + Compact Checkpoint Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (รับทราบสถานะ (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Telemetry & Checkpoint Sync), SUCCESS (แสดง trackingEventId, telemetryDigest และ traceId), ERROR (Step-Up Required, Carrier Webhook Delayed, Rule-3 Unmet, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeTrackingException, bindTrackingAttributionRef, requestTrackingContraHold, verifyTrackingChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่เปลี่ยนสถานะการติดตามหรือกระทบยอด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (เฟส Checkout & Order Fulfillment): ระบุ Route ถัดไป (เช่น /orders/[id]/returns หรือ /orders/[id]/receipt) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 79 / 92: /orders/[id]/receipt — ศูนย์ใบเสร็จรับเงินอิเล็กทรอนิกส์ หลักฐานการรับมอบ และสถานะการเคลียร์คำสั่งซื้อ (Order Receipt, Proof of Delivery & Rule-3 Settlement Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking) โดยใช้ Route เดียวกัน (/orders/[id]/receipt) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: ยอดเรียกเก็บสุทธิ, สกุลเงินตาม X-Currency, สถานะใบเสร็จและการเคลียร์ (ISSUED_PENDING_RULE_3, RULE_3_CLEARED_SETTLED, HR06_VARIANCE_ADJUSTED, CONTRA_REFUND_ISSUED, DISPUTE_HELD, MODERATION_LOCKED), โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Receipt & Settlement Service เท่านั้น ห้ามคำนวณส่วนลด คอมมิชชัน CV/PV ภาษี/ผลต่างสลิป หรือปลดล็อกการเคลียร์ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการออก Snapshot ใบเสร็จ การรับทราบความสอดคล้องของยอดกับ HR-06 (±5%) การยืนยันความครบถ้วนของ Cleared Order Rule 3 เงื่อนไข หรือการอ้างอิง Contra/Refund ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ชื่อเต็ม/ที่อยู่ผู้ซื้อ-ผู้รับ เลขบัญชีธนาคาร/บัตร อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Receipt Document Inspector, Rule-3 Gate & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Orders / [id] / Receipt), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Order & Fulfillment Bridge): เชื่อมกลับไป /checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/invoices, /finance/disputes) และทางลัดไปหน้าถัดไปในเฟส Fulfillment (เช่น /orders/[id]/returns) พร้อมตัวกรอง (Rule 3 Cleared, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Dispute)

Center Receipt Stage:

Rule-3 & HR-06 Settlement Strip: แสดงสถานะครบ 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Immutable Receipt & Digest Card: แสดง receiptNo, orderRef, netAmount (SSOT), policyTier (1P/3P), sha256Digest, traceId พร้อมปุ่ม คัดลอก Digest และลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo])

Acknowledgement & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบใบเสร็จ / ขอสำเนารับรอง (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Receipt Ledger Feed: ตาราง receiptEventId, orderId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Receipt Inspector):

Settlement Strip ด้านบน + แท็บสลับระหว่าง ใบเสร็จ & Rule 3, หลักฐานอ้างอิง และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Receipt):

Safe-Area Header + Digest/2FA Pill + Compact Receipt Summary (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันใบเสร็จ (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Receipt & Digest Sync), SUCCESS (แสดง receiptEventId, sha256Digest และ traceId), ERROR (Step-Up Required, Digest Mismatch, Rule-3 Unmet, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeReceiptRule3State, requestReceiptAttestationSnapshot, bindReceiptContraRef, verifyReceiptSha256Digest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบยอดหรือออกหลักฐานผูกพัน, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (เฟส Checkout & Order Fulfillment): ระบุ Route ถัดไป (เช่น /orders/[id]/returns) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 80 / 92: /orders/[id]/returns — ศูนย์คำขอคืนสินค้า การตรวจรับพัสดุคืน และนโยบาย Contra/Refund Guard (Order Returns, RMA Inspection & Contra Settlement Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt) โดยใช้ Route เดียวกัน (/orders/[id]/returns) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะคำขอคืน (RMA_REQUESTED, IN_RETURN_TRANSIT, RECEIVED_INSPECTION, CONTRA_PENDING_RULE_3, REFUND_CLEARED, HR06_VARIANCE_HOLD, DISPUTE_HELD, MODERATION_LOCKED), ยอดคืน/Contra ตาม X-Currency, โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่ถูก Reversal/Adj. จาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Returns & Contra Service เท่านั้น ห้ามคำนวณยอดคืน คอมมิชชัน Clawback/Contra ผลต่างสลิป หรืออนุมัติคืนเงินฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปิด RMA การบันทึกผลตรวจรับ การรับทราบ Contra/Refund Guard หรือการผูกหลักฐานอ้างอิง ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ที่อยู่คืนของ เลขบัญชีธนาคาร/บัตร อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — RMA Pipeline, Contra/HR-06 Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Orders / [id] / Returns), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Order & Fulfillment Bridge): เชื่อมกลับไป /checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไปในเฟส Fulfillment (เช่น /orders/[id]/dispute หรือ /dispute) พร้อมตัวกรอง (Rule 3 Impacted, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Dispute/Hold)

Center Returns Stage:

Rule-3 & HR-06 Contra Strip: แสดงผลกระทบต่อ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

RMA & Contra Reference Matrix: แสดง rmaId, orderRef, policyTier (1P/3P), returnReasonCode, contraRef, evidenceDigest, traceId พร้อมปุ่ม (ตรวจใบรับรอง, เปิด /dispute)

Redacted Return Evidence & Step-Up Card: ช่องกรอกหมายเหตุตรวจรับ/อ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบ RMA / แนบหลักฐานตรวจรับ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Return Ledger Feed: ตาราง returnEventId, rmaId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive RMA Matrix):

Contra Strip ด้านบน + แท็บสลับระหว่าง RMA & Contra, หลักฐานตรวจรับ และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Returns):

Safe-Area Header + Contra/2FA Pill + Compact RMA Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยัน RMA (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton RMA & Contra Sync), SUCCESS (แสดง returnEventId, contraDigest และ traceId), ERROR (Step-Up Required, RMA Window Expired, Contra Variance Exceeded, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeRmaContraGuard, submitRedactedInspectionProof, bindReturnAttributionRef, verifyReturnChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบยอด Contra/Refund หรือเปลี่ยนสถานะการคืน, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (เฟส Checkout & Order Fulfillment): ระบุ Route ถัดไป (เช่น /orders/[id]/dispute หรือ /dispute) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 81 / 92: /orders/[id]/dispute — ศูนย์ข้อพิพาทคำสั่งซื้อ หลักฐานโต้แย้ง และการระงับการเคลียร์ชั่วคราว (Order Dispute, Evidence Escrow & Rule-3 Hold Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns) โดยใช้ Route เดียวกัน (/orders/[id]/dispute) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะข้อพิพาท (DISPUTE_OPENED, EVIDENCE_REVIEW, RULE_3_SETTLEMENT_HELD, HR06_VARIANCE_FLAGGED, CONTRA_PROPOSED, RESOLVED_CLEARED, ESCALATED_MODERATION), ยอดที่ถูก Hold ตาม X-Currency, โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่ถูก Freeze/Adj. จาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Dispute & Settlement Service เท่านั้น ห้ามตัดสินผลข้อพิพาท ปลด Hold คอมมิชชัน/CV/PV หรือคำนวณผลต่างสลิปฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปิดข้อพิพาท การแนบหลักฐานโต้แย้ง การรับทราบการระงับการเคลียร์ หรือการผูก Contra/Refund Guard ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลคู่กรณี เลขบัญชี/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Dispute Case Matrix, Evidence Inspector & Hold Cross-Check):

Top Context & Shell Bar: Breadcrumb (Orders / [id] / Dispute), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Order & Dispute Bridge): เชื่อมกลับไป /checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/disputes, /finance/reconciliation) และทางลัดไปหน้าถัดไปในเฟส Fulfillment/Post-Order (เช่น /orders/[id]/settlement หรือ /support) พร้อมตัวกรอง (Rule 3 Held, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Evidence Pending)

Center Dispute Stage:

Rule-3 Hold & HR-06 Strip: แสดงสถานะการระงับการเคลียร์ตาม Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Case Summary & Escrow Digest Card: แสดง disputeId, orderRef, policyTier (1P/3P), heldAmount (SSOT), contraRef, evidenceDigest, traceId พร้อมปุ่ม ตรวจใบรับรอง และลิงก์ไป /orders/[id]/returns

Redacted Evidence & Step-Up Composer: ช่องกรอกคำชี้แจง/รหัสหลักฐานที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบข้อพิพาท / แนบหลักฐาน (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Dispute Ledger Feed: ตาราง disputeEventId, disputeId, holdState, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /moderation และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Dispute Matrix):

Hold Strip ด้านบน + แท็บสลับระหว่าง ภาพรวมเคส, หลักฐาน/Rule 3 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Dispute):

Safe-Area Header + Hold/2FA Pill + Compact Case Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (แนบหลักฐาน (2FA), ยกระดับ /support, ตรวจใบรับรอง)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Dispute & Hold Sync), SUCCESS (แสดง disputeEventId, evidenceDigest และ traceId), ERROR (Step-Up Required, Dispute Window Expired, Evidence Rejected, Moderation Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeDisputeHold, submitRedactedDisputeEvidence, bindDisputeContraRef, verifyDisputeChainDigest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบยอด Hold/Contra หรือเปลี่ยนสถานะข้อพิพาท, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (เฟส Checkout & Order Fulfillment): ระบุ Route ถัดไป (เช่น /orders/[id]/settlement หรือ /orders/[id]/audit) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 82 / 92: /orders/[id]/settlement — ศูนย์สรุปยอดการเคลียร์คำสั่งซื้อ การจัดสรรผลตอบแทน และการปิดบัญชีข้อพิพาท (Order Settlement, Payout Allocation & Dispute Resolution Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment & Dispute (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute) โดยใช้ Route เดียวกัน (/orders/[id]/settlement) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการปิดบัญชี (SETTLEMENT_PENDING_RULE_3, RULE_3_CLEARED_READY, DISPUTE_RESOLVED_CONTRA, HR06_VARIANCE_ADJUSTED, SETTLED_IMMUTABLE, HELD_MODERATION_LOCKED), ยอดสุทธิและสกุลเงินตาม X-Currency, โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่ผ่านการคำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Settlement & Integrity Service เท่านั้น ห้ามคำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือปลดล็อกการจ่ายฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการรับทราบงวด Settlement การยืนยันการปิดข้อพิพาท การผูก Contra/Refund Guard หรือการตรวจสอบ Digest ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ชื่อคู่กรณี เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Settlement Allocation Matrix, Rule-3 Verification & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Orders / [id] / Settlement), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Order Settlement & Integrity Bridge): เชื่อมกลับไป /checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/settlements, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไป (เช่น /orders/[id]/audit หรือ /finance/payouts) พร้อมตัวกรอง (Rule 3 Cleared, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Dispute)

Center Settlement Stage:

Rule-3 & HR-06 Final Gate Strip: แสดงผลการตรวจสอบครบ 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Settlement Snapshot & Tier Matrix: แสดง settlementBatchId, orderRef, policyTier (1P/3P), netSettledAmount (SSOT), contraRef, sha256Digest, traceId พร้อมปุ่ม ตรวจใบรับรอง (/verify/certificate/[certificateNo]) และลิงก์ไป /orders/[id]/dispute

Redacted Attestation & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบงวด Settlement / บันทึกหลักฐาน (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Settlement Ledger Feed: ตาราง settlementEventId, orderId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Settlement Matrix):

Final Gate Strip ด้านบน + แท็บสลับระหว่าง สรุป Settlement, Rule 3 / Contra และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Settlement):

Safe-Area Header + Settlement/2FA Pill + Compact Allocation Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันงวด (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Settlement & Digest Sync), SUCCESS (แสดง settlementEventId, sha256Digest และ traceId), ERROR (Step-Up Required, Rule-3 Unmet, Contra Mismatch, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeSettlementBatch, bindSettlementContraRef, requestSettlementAttestation, verifySettlementSha256Digest)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบยอด Settlement/Contra หรือปิดข้อพิพาท, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดเฟส Order Settlement / เข้าสู่ Audit & Verification): ระบุ Route ถัดไป (เช่น /orders/[id]/audit หรือ /finance/payouts) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 83 / 92: /orders/[id]/audit — ศูนย์ตรวจสอบห่วงโซ่หลักฐาน หลักฐานการเคลียร์ และความสอดคล้องของบัญชีคำสั่งซื้อ (Order Audit Trail, Cryptographic Digest & Settlement Integrity Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment & Settlement (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement) โดยใช้ Route เดียวกัน (/orders/[id]/audit) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการตรวจสอบ (VERIFIED_IMMUTABLE, RULE_3_CLEARED_CONFIRMED, HR06_VARIANCE_AUDITED, CONTRA_CHAIN_LINKED, DISPUTE_ESCROW_HELD, MODERATION_LOCKED, DIGEST_MISMATCH_ALERT), สกุลเงินตาม X-Currency, โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Audit & Integrity Service เท่านั้น ห้ามคำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือยืนยันความถูกต้องของ Hash/Digest ด้วยตนเองฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการร้องขอตรวจสอบห่วงโซ่ การบันทึกการรับทราบผล Audit การผูก Contra/Certificate Ref หรือการออก Attestation Snapshot ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลคู่กรณี เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Cryptographic Chain Matrix, Rule-3 Gate Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Orders / [id] / Audit), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Order Audit & Integrity Bridge): เชื่อมกลับไป /checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไป (เช่น /verify/certificate/[certificateNo] หรือ /finance/payouts) พร้อมตัวกรอง (Rule 3 Verified, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Dispute, Digest Alert)

Center Audit Stage:

Rule-3 & HR-06 Integrity Strip: แสดงสถานะการผ่านครบ 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Order Chain & Digest Matrix: ตารางแสดงลำดับเหตุการณ์ตั้งแต่ Checkout -> Fulfillment -> Tracking -> Receipt -> Returns/Dispute -> Settlement พร้อม chainSeq, eventType, policyTier (1P/3P), contraRef, sha256Digest, traceId และปุ่ม ตรวจใบรับรอง (/verify/certificate/[certificateNo])

Redacted Attestation & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม บันทึกการตรวจสอบ / ขอ Snapshot รับรอง (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Audit Ledger Feed: ตาราง auditEventId, orderId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Audit Matrix):

Integrity Strip ด้านบน + แท็บสลับระหว่าง ห่วงโซ่หลักฐาน, Rule 3 / HR-06 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Audit):

Safe-Area Header + Digest/2FA Pill + Compact Audit Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (บันทึกตรวจ (2FA), ตรวจใบรับรอง, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Chain & Digest Sync), SUCCESS (แสดง auditEventId, rootSha256 และ traceId), ERROR (Step-Up Required, Chain Break Detected, Rule-3 Unmet, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (attestOrderAuditChain, bindAuditContraRef, requestAuditCertificateSnapshot, verifyOrderSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่บันทึกการรับรองหรือผูกหลักฐานที่มีผลต่อข้อพิพาท, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดเฟส Order Audit / เข้าสู่ Verification & Payouts): ระบุ Route ถัดไป (เช่น /verify/certificate/[certificateNo] หรือ /finance/payouts) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 84 / 92: /verify/certificate/[certificateNo] — ศูนย์ตรวจสอบใบรับรองการเคลียร์คำสั่งซื้อ ความสมบูรณ์ของ Ledger และหลักฐานการปิดข้อพิพาท (Certificate Verification, Cryptographic Attestation & Settlement Clearance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment & Audit (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit) โดยใช้ Route เดียวกัน (/verify/certificate/[certificateNo]) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการรับรอง (VERIFIED_VALID, RULE_3_CLEARED_ATTESTED, HR06_VARIANCE_RECORDED, CONTRA_LINKED, DISPUTE_HOLD_ACTIVE, REVOKED_OR_SUPERSEDED, DIGEST_MISMATCH), มูลค่าอ้างอิงตาม X-Currency, โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Attestation & Integrity Verification Service เท่านั้น ห้ามคำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือยืนยันความถูกต้องของ Signature/SHA-256 Digest ด้วยตนเองฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการตรวจสอบซ้ำ การบันทึก Snapshot การยืนยัน การผูก Contra/Dispute Reference หรือการรับทราบผลต่างต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลคู่กรณี เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Attestation Inspector, Rule-3 Proof Matrix & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Verify / Certificate / [certificateNo]), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Verification & Settlement Bridge): เชื่อมกลับไป /orders/[id]/audit, /orders/[id]/settlement, /orders/[id]/dispute, /orders/[id]/receipt, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไป (เช่น /finance/payouts หรือ /orders/[id]/settlement ฝั่ง Batch) พร้อมตัวกรอง (Rule 3 Verified, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Dispute, Revoked/Mismatch)

Center Verification Stage:

Rule-3 & HR-06 Attestation Strip: แสดงผลการตรวจสอบครบ 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Certificate & Cryptographic Digest Card: แสดง certificateNo, linkedOrderRef, policyTier (1P/3P), issuedAtUtc, contraRef, sha256Digest, issuerKeyId (Masked), traceId พร้อมปุ่ม คัดลอก SHA-256 และลิงก์กลับไป /orders/[id]/audit

Redacted Counter-Attestation & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม บันทึกการตรวจสอบรับรอง / ขอสำเนา Ledger Proof (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Verification Ledger Feed: ตาราง verifyEventId, certificateNo, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์กลับไป /orders/[id]/dispute, ทางลัดไป /moderation และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Verification Matrix):

Attestation Strip ด้านบน + แท็บสลับระหว่าง ใบรับรอง & Digest, Rule 3 / HR-06 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Certificate Verify):

Safe-Area Header + Digest/2FA Pill + Compact Certificate Summary (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (บันทึกตรวจ (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Certificate & Digest Sync), SUCCESS (แสดง verifyEventId, sha256Digest และ traceId), ERROR (Step-Up Required, Certificate Not Found, Digest Mismatch, Rule-3 Unmet, Dispute Locked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (attestCertificateVerification, bindCertificateContraRef, requestCertificateLedgerExport, verifyCertificateSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่บันทึกการรับรองหรือผูกหลักฐานที่มีผลต่อการเคลียร์/ข้อพิพาท, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และคงลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เป็นจุดอ้างอิงหลัก

หน้าถัดไป (ปิดท้ายกลุ่ม 8 / เข้าสู่ Settlement & Payouts): ระบุ Route ถัดไป (เช่น /finance/payouts หรือ /settlement/batches) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 85 / 92: /settlement/batches (หรือ /finance/payouts) — ศูนย์รวมงวดการเคลียร์ยอด การกระจายส่วนแบ่งแบบ Deterministic และการปิดบัญชีข้อพิพาท (Settlement Batches, Deterministic Allocation & Dispute Resolution Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment & Audit (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo]) โดยใช้ Route เดียวกัน (/settlement/batches) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะงวดการเคลียร์ (BATCH_OPEN, RULE_3_VERIFIED, HR06_VARIANCE_CHECKED, CONTRA_APPLIED, DISPUTE_ESCROW_HELD, SETTLED_SEALED, MODERATION_LOCKED), ยอดรวมงวดและสกุลเงินตาม X-Currency, การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Settlement & Integrity Engine เท่านั้น ห้ามคำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือปลดล็อกงวดการจ่ายฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการรับทราบงวด Settlement การบันทึกการปิดข้อพิพาท การผูก Contra/Refund Guard หรือการออก Batch Attestation ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลคู่กรณี เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Batch Settlement Matrix, Dispute Resolution Gate & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Settlement / Batches), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Settlement & Integrity Bridge): เชื่อมกลับไป /orders/[id]/settlement, /orders/[id]/dispute, /orders/[id]/audit, /verify/certificate/[certificateNo], ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไป (เช่น /finance/payouts/statement หรือ /dispute) พร้อมตัวกรอง (Rule 3 Cleared, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Dispute Escrow, Sealed)

Center Settlement Batches Stage:

Rule-3 & HR-06 Batch Strip: แสดงสัดส่วนคำสั่งซื้อในงวดที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%), ยอดที่ถูก Hold จากข้อพิพาท, สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Settlement Batches Table (SSOT): คอลัมน์ Batch ID, Window (UTC), Orders Count, Tier Split (1P/3P), Net Batch Amount, Contra/Hold, sha256Digest, traceId และปุ่ม (ตรวจใบรับรอง, เปิด /orders/[id]/dispute, ดู /orders/[id]/audit)

Dispute Resolution & Step-Up Attestation Card: ช่องกรอกหมายเหตุอ้างอิง/รหัสข้อพิพาทที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบงวด / ลงนามปิดข้อพิพาท (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Batch Ledger Feed: ตาราง batchEventId, batchId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Batch Matrix):

Batch Strip ด้านบน + แท็บสลับระหว่าง งวดการเคลียร์, ข้อพิพาท/Contra และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Batches):

Safe-Area Header + Batch/2FA Pill + Compact Batch Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันงวด (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Batches & Digest Sync), SUCCESS (แสดง batchEventId, rootSha256 และ traceId), ERROR (Step-Up Required, Batch Locked, Rule-3 Unmet, Dispute Escrow Active, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeSettlementBatchSeal, bindBatchDisputeResolutionRef, requestBatchCertificateSnapshot, verifyBatchSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบยอดงวดหรือปิดข้อพิพาท, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดท้ายเฟส Settlement & Dispute): ระบุ Route ถัดไป (เช่น /dispute หรือ /finance/payouts/statement) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 86 / 92: /finance/payouts/statement (หรือ /settlement/statements/[batchId]) — ศูนย์ใบแจ้งยอดการจ่ายเงิน หลักฐานการหักล้าง Contra และรายงานความสอดคล้องของงวด (Settlement Statement, Payout Reconciliation & Rule-3 Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment, Audit & Settlement Batches (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches) โดยใช้ Route เดียวกัน (/finance/payouts/statement) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะใบแจ้งยอด (STATEMENT_DRAFT_SEALED, RULE_3_RECONCILED, HR06_VARIANCE_VERIFIED, CONTRA_DEDUCTED, DISPUTE_HOLD_CARRIED, PAYOUT_DISPATCHED_IMMUTABLE, MODERATION_LOCKED), ยอดสุทธิและสกุลเงินตาม X-Currency, การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Payout Statement & Integrity Service เท่านั้น ห้ามคำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือแก้ไขยอดจ่ายสุทธิฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการรับทราบใบแจ้งยอด การยืนยันการหักล้าง Contra/Refund การผูกหลักฐานข้อพิพาท หรือการออก Snapshot ใบรับรองต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ชื่อผู้รับเงิน เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Statement Breakdown Matrix, Contra/HR-06 Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Finance / Payouts / Statement), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Settlement & Payout Bridge): เชื่อมกลับไป /settlement/batches, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไป (เช่น /dispute หรือ /finance/payouts/history) พร้อมตัวกรอง (Rule 3 Reconciled, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Hold, Dispatched)

Center Statement Stage:

Rule-3 & HR-06 Statement Strip: แสดงสัดส่วนรายการในใบแจ้งยอดที่ผ่าน Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Line-Item Statement Table (SSOT): คอลัมน์ Line ID, Order/Batch Ref, Tier (1P/3P), Gross/Adj (SSOT), Contra/Escrow Hold, Rule-3 State, sha256Digest, traceId พร้อมปุ่ม (ตรวจใบรับรอง, เปิด /orders/[id]/dispute, ดู /orders/[id]/audit)

Redacted Counter-Sign & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบใบแจ้งยอด / ขอสำเนา Ledger Proof (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Statement Ledger Feed: ตาราง statementEventId, statementId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Statement Matrix):

Statement Strip ด้านบน + แท็บสลับระหว่าง รายการใบแจ้งยอด, Contra & HR-06 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Statement):

Safe-Area Header + Statement/2FA Pill + Compact Line Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันใบแจ้งยอด (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Statement & Digest Sync), SUCCESS (แสดง statementEventId, sha256Digest และ traceId), ERROR (Step-Up Required, Statement Mismatch, Rule-3 Unmet, Dispute Hold Active, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgePayoutStatement, bindStatementContraRef, requestStatementCertificateSnapshot, verifyStatementSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบยอดใบแจ้งยอดหรือหักล้าง Contra, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (Settlement & Dispute ต่อเนื่อง): ระบุ Route ถัดไป (เช่น /dispute หรือ /finance/payouts/history) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 87 / 92: /dispute — ศูนย์ระงับข้อพิพาทระดับแพลตฟอร์ม การพักยอด Escrow และนโยบายปิดบัญชีตามเกณฑ์เคลียร์ (Global Dispute Resolution, Escrow Hold & Rule-3 Governance Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment, Audit, Verification & Settlement (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches, /finance/payouts/statement) โดยใช้ Route เดียวกัน (/dispute) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะเคสระดับแพลตฟอร์ม (OPEN_INTAKE, EVIDENCE_ESCROW_HELD, RULE_3_FREEZE_ACTIVE, HR06_VARIANCE_AUDIT, CONTRA_SETTLEMENT_PROPOSED, RESOLVED_SEALED, MODERATION_QUARANTINED), ยอดพัก Escrow และสกุลเงินตาม X-Currency, โควตา OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่ถูก Freeze/Adj. จาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Dispute & Financial Integrity Service เท่านั้น ห้ามตัดสินผลข้อพิพาท ปลด Escrow คำนวณ Contra/Clawback หรือจัดอันดับความรับผิดชอบฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปิดเคส การบันทึกการรับทราบคำสั่งพักยอด การผูกหลักฐานอ้างอิง Contra/Refund หรือการออกคำตัดสินรับรองต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลคู่กรณี เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Global Dispute Queue, Escrow Hold Matrix & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Dispute / Workbench), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Dispute & Settlement Bridge): เชื่อมกลับไป /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches, /finance/payouts/statement, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไป (เช่น /finance/payouts/history หรือ /moderation) พร้อมตัวกรอง (Rule 3 Frozen, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra Pending, Escalated)

Center Dispute Stage:

Rule-3 Freeze & HR-06 Strip: แสดงจำนวนเคสที่กระทบ Cleared Order Rule 3 เงื่อนไข, ยอดพัก Escrow รวมในกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Global Dispute Cases Table (SSOT): คอลัมน์ Case ID, Order/Batch Ref, Tier (1P/3P), Escrow Hold (SSOT), Contra/Refund Guard, Rule-3 State, sha256Digest, traceId พร้อมปุ่ม (เปิด /orders/[id]/dispute, ตรวจใบรับรอง, ดู /orders/[id]/audit)

Redacted Escalation & Step-Up Composer: ช่องกรอกหมายเหตุอ้างอิง/รหัสหลักฐานที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบคำสั่งพักยอด / ส่งหลักฐานกลาง (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Dispute Ledger Feed: ตาราง disputeGlobalEventId, caseId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /moderation และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Dispute Workbench):

Freeze Strip ด้านบน + แท็บสลับระหว่าง คิวข้อพิพาท, Escrow & HR-06 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Dispute):

Safe-Area Header + Escrow/2FA Pill + Compact Case Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (รับทราบ Hold (2FA), ตรวจใบรับรอง, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Cases & Escrow Sync), SUCCESS (แสดง disputeGlobalEventId, escrowDigest และ traceId), ERROR (Step-Up Required, Case Locked, Rule-3 Unmet, Contra Conflict, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeGlobalEscrowHold, submitRedactedGlobalEvidence, bindGlobalContraSettlementRef, verifyDisputeSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบ Escrow/Contra หรือเปลี่ยนสถานะข้อพิพาท, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (ปิดท้ายชุด Settlement & Dispute / เข้าสู่โค้งสุดท้าย 88–92): ระบุ Route ถัดไป (เช่น /finance/payouts/history หรือ /moderation) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 88 / 92: /finance/payouts/history (หรือ /settlement/history) — ศูนย์ประวัติการจ่ายเงิน หลักฐานการโอนออก และบันทึกการตรวจสอบย้อนหลัง (Payout History, Dispatch Attestation & Immutable Reconciliation Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment, Audit, Verification, Settlement Batches, Payout Statements & Global Dispute (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches, /finance/payouts/statement, /dispute) โดยใช้ Route เดียวกัน (/finance/payouts/history) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการจ่าย (DISPATCHED_SETTLED, RULE_3_CLEARED_ARCHIVED, HR06_VARIANCE_CLOSED, CONTRA_CARRIED_FORWARD, DISPUTE_ESCROW_HELD, REVERSED_CONTRA_SEALED, MODERATION_LOCKED), ยอดโอนจริงและสกุลเงินตาม X-Currency, การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Payout History & Integrity Service เท่านั้น ห้ามคำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือแก้ไขยอดย้อนหลังฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึกการตรวจสอบย้อนหลัง การรับทราบประวัติการจ่าย การผูก Contra/Reversal Reference หรือการออก Snapshot ใบรับรองต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ชื่อผู้รับเงิน เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Payout Archive Matrix, Contra/HR-06 Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Finance / Payouts / History), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Payout History & Audit Bridge): เชื่อมกลับไป /finance/payouts/statement, /settlement/batches, /dispute, /verify/certificate/[certificateNo], /orders/[id]/audit, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/reconciliation, /finance/disputes) และทางลัดไปหน้าถัดไปในโค้งสุดท้าย (เช่น /finance/reconciliation หรือ /moderation) พร้อมตัวกรอง (Rule 3 Archived, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Reversal, Escrow Held)

Center Payout History Stage:

Rule-3 & HR-06 Archive Strip: แสดงสัดส่วนรายการจ่ายย้อนหลังที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Historical Payouts Table (SSOT): คอลัมน์ Payout ID, Statement/Batch Ref, Tier (1P/3P), Dispatched Amount (SSOT), Contra/Reversal Ref, Rule-3 State, sha256Digest, traceId พร้อมปุ่ม (เปิด Statement, ตรวจใบรับรอง, ดู /orders/[id]/audit)

Redacted Archive Attestation & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการตรวจสอบย้อนหลัง / ขอสำเนา Ledger Proof (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Payout History Feed: ตาราง historyEventId, payoutId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive History Matrix):

Archive Strip ด้านบน + แท็บสลับระหว่าง ประวัติการจ่าย, Contra & HR-06 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area History):

Safe-Area Header + History/2FA Pill + Compact Payout Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันตรวจ (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton History & Digest Sync), SUCCESS (แสดง historyEventId, sha256Digest และ traceId), ERROR (Step-Up Required, Archive Sync Delayed, Rule-3 Unmet, Contra Conflict, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (attestPayoutHistoryReview, bindHistoryContraRef, requestHistoryCertificateSnapshot, verifyHistorySha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่บันทึกการตรวจสอบย้อนหลังหรือผูก Contra/Reversal, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (โค้งสุดท้าย 89 / 92): ระบุ Route ถัดไป (เช่น /finance/reconciliation หรือ /moderation) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 89 / 92: /finance/reconciliation (หรือ /settlement/reconciliation) — ศูนย์กระทบยอดการเงินระหว่าง Ledger, สลิป และงวดจ่ายเงิน (Financial Reconciliation, Slip Variance & Rule-3 Integrity Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment, Audit, Verification, Settlement Batches, Payout Statements, Global Dispute & Payout History (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches, /finance/payouts/statement, /dispute, /finance/payouts/history) โดยใช้ Route เดียวกัน (/finance/reconciliation) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการกระทบยอด (RECONCILED_MATCHED, HR06_WITHIN_BAND, HR06_VARIANCE_ALERT, RULE_3_PENDING_CLEARANCE, CONTRA_UNAPPLIED, ESCROW_HOLD_ACTIVE, MODERATION_LOCKED, DIGEST_MISMATCH), ยอดเทียบเคียงและสกุลเงินตาม X-Currency, การจัดสรร OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Reconciliation & Ledger Integrity Service เท่านั้น ห้ามคำนวณผลต่างสลิป ส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือปลดสถานะ Matched ฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึกการยืนยันผลกระทบยอด การรับทราบผลต่าง HR-06 (±5%) การผูก Contra/Reversal Reference หรือการออก Reconciliation Snapshot ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ชื่อคู่กรณี/ผู้รับเงิน เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Cross-Ledger Delta Matrix, HR-06 Inspector & Audit Workbench):

Top Context & Shell Bar: Breadcrumb (Finance / Reconciliation), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Reconciliation & Integrity Bridge): เชื่อมกลับไป /finance/payouts/history, /finance/payouts/statement, /settlement/batches, /dispute, /verify/certificate/[certificateNo], /orders/[id]/audit, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/disputes) และทางลัดไปหน้าถัดไปในโค้งสุดท้าย (เช่น /moderation หรือ /finance/compliance) พร้อมตัวกรอง (Rule 3 Cleared, HR-06 ±5% Alert, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra Pending, Digest Mismatch)

Center Reconciliation Stage:

Rule-3 & HR-06 Variance Strip: แสดงอัตราการจับคู่สำเร็จของงวด, จำนวนรายการที่ผ่าน Cleared Order Rule 3 เงื่อนไข, จำนวนที่อยู่ในกรอบ HR-06 (±5%) เทียบกับรายการที่เกินกรอบ (Read-Only จาก Server), สถานะ Sync กับ /moderation และเวลา Sync ล่าสุดจาก Server

Cross-Source Reconciliation Table (SSOT): คอลัมน์ Recon ID, Order/Statement Ref, Tier (1P/3P), Ledger vs Slip Band (SSOT), Contra/Escrow State, Rule-3 Status, sha256Digest, traceId พร้อมปุ่ม (ตรวจใบรับรอง, เปิด /dispute, ดู /finance/payouts/history)

Redacted Exception & Step-Up Composer: ช่องกรอกหมายเหตุอ้างอิง/รหัสหลักฐานที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันผลกระทบยอด / บันทึก Contra Guard (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Reconciliation Feed: ตาราง reconEventId, reconId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Reconciliation Matrix):

Variance Strip ด้านบน + แท็บสลับระหว่าง ตารางกระทบยอด, HR-06 & Contra และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Reconciliation):

Safe-Area Header + Variance/2FA Pill + Compact Recon Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันกระทบยอด (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Reconciliation & Digest Sync), SUCCESS (แสดง reconEventId, sha256Digest และ traceId), ERROR (Step-Up Required, Variance Out of Band, Rule-3 Unmet, Contra Conflict, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (attestReconciliationMatch, bindReconciliationContraRef, requestReconciliationSnapshot, verifyReconciliationSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่ยืนยันผลกระทบยอดหรือผูก Contra/Refund Guard, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (90 / 92 — เตรียมปิดเล่ม 92 หน้า): ระบุ Route ถัดไป (เช่น /moderation หรือ /finance/compliance) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 90 / 92: /moderation (หรือ /governance/moderation) — ศูนย์กำกับดูแลเนื้อหา การกักกันหลักฐาน และล็อกการเคลียร์ตามนโยบาย (Moderation Quarantine, Policy Hold & Rule-3 Integrity Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment, Audit, Verification, Settlement Batches, Payout Statements, Global Dispute, Payout History & Reconciliation (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches, /finance/payouts/statement, /dispute, /finance/payouts/history, /finance/reconciliation) โดยใช้ Route เดียวกัน (/moderation) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะการกำกับดูแล (QUARANTINED_HOLD, RULE_3_SUSPENDED, HR06_EVIDENCE_REVIEW, CONTRA_HOLD_SYNCED, APPEAL_PENDING, CLEARED_RELEASED_IMMUTABLE, LOCKED_COMPLIANCE), ผลกระทบต่อ OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่ถูก Freeze/Adj. จาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Moderation & Policy Governance Service เท่านั้น ห้ามปลดล็อกคำสั่งซื้อ คำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือแก้ไขผลต่างสลิปฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึกคำสั่งกักกัน การรับทราบการล็อก การผูก Contra/Dispute Reference หรือการออก Moderation Attestation ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลคู่กรณี/ผู้สร้างเนื้อหา/ผู้ขาย เลขบัญชี/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Quarantine Queue Matrix, Policy Lock Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Governance / Moderation), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Governance & Settlement Bridge): เชื่อมกลับไป /finance/reconciliation, /finance/payouts/history, /finance/payouts/statement, /settlement/batches, /dispute, /verify/certificate/[certificateNo], /orders/[id]/audit, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/compliance, /finance/disputes) และทางลัดไปหน้าถัดไปในโค้งสุดท้าย (เช่น /finance/compliance หรือ /support) พร้อมตัวกรอง (Rule 3 Suspended, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Dispute, Appeal Pending)

Center Moderation Stage:

Rule-3 Lock & HR-06 Strip: แสดงจำนวนรายการที่ถูกระงับการเคลียร์ตาม Cleared Order Rule 3 เงื่อนไข, เคสที่พัวพันกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /dispute และเวลา Sync ล่าสุดจาก Server

Quarantine & Lock Table (SSOT): คอลัมน์ Moderation ID, Target Ref (Order/SKU/Review), Tier (1P/3P), Lock State, Contra/Escrow Link, Rule-3 Impact, sha256Digest, traceId พร้อมปุ่ม (เปิด /dispute, ตรวจใบรับรอง, ดู /finance/reconciliation)

Redacted Appeal & Step-Up Composer: ช่องกรอกหมายเหตุอุทธรณ์/อ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบคำสั่งล็อก / ส่งหลักฐานอุทธรณ์ (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Moderation Ledger Feed: ตาราง moderationEventId, moderationId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Moderation Matrix):

Lock Strip ด้านบน + แท็บสลับระหว่าง คิวกักกัน, Rule 3 & HR-06 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Moderation):

Safe-Area Header + Lock/2FA Pill + Compact Moderation Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (รับทราบคำสั่ง (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Queue & Lock Sync), SUCCESS (แสดง moderationEventId, lockDigest และ traceId), ERROR (Step-Up Required, Lock Conflict, Rule-3 Unmet, Appeal Rejected, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeModerationLock, submitRedactedModerationAppeal, bindModerationContraRef, verifyModerationSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบสถานะการกักกันหรือการเคลียร์, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าถัดไป (91 / 92 — รองสุดท้ายก่อนปิดเล่ม 92 หน้า): ระบุ Route ถัดไป (เช่น /finance/compliance หรือ /support) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 91 / 92: /finance/compliance (หรือ /governance/compliance) — ศูนย์กำกับดูแลความสอดคล้อง นโยบาย PDPA และหลักฐานการตรวจสอบการเคลียร์ยอด (Compliance, PDPA Governance & Rule-3 Audit Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment, Audit, Verification, Settlement Batches, Payout Statements, Global Dispute, Payout History, Reconciliation & Moderation (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches, /finance/payouts/statement, /dispute, /finance/payouts/history, /finance/reconciliation, /moderation) โดยใช้ Route เดียวกัน (/finance/compliance) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะความสอดคล้อง (COMPLIANT_RULE_3_VERIFIED, PDPA_REDACTION_ACTIVE, HR06_VARIANCE_AUDITED, CONTRA_GOVERNANCE_SYNCED, DISPUTE_HOLD_COMPLIANT, NON_COMPLIANT_LOCKED, DIGEST_ATTESTED), เกณฑ์ของ OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเงื่อนไขการเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Compliance & Integrity Governance Service เท่านั้น ห้ามประเมินความสอดคล้อง คำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือปลดล็อกข้อห้ามฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการบันทึกการยืนยันนโยบาย การรับทราบผลการตรวจ PDPA/Redaction การผูก Contra/Dispute Reference หรือการออก Compliance Attestation Snapshot ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ข้อมูลคู่กรณี/สมาชิก/ผู้รับเงิน เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Compliance Policy Matrix, Rule-3 Control Inspector & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Finance / Compliance), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Compliance & Settlement Bridge): เชื่อมกลับไป /moderation, /finance/reconciliation, /finance/payouts/history, /finance/payouts/statement, /settlement/batches, /dispute, /verify/certificate/[certificateNo], /orders/[id]/audit, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/disputes) และทางลัดไปหน้าสุดท้ายปิดเล่ม (เช่น /support หรือ /finance/compliance/attestation) พร้อมตัวกรอง (Rule 3 Compliant, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, PDPA Redacted, Contra/Hold)

Center Compliance Stage:

Rule-3 & HR-06 Policy Strip: แสดงสัดส่วนรายการที่ผ่าน Cleared Order Rule 3 เงื่อนไข, สถานะกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และ /dispute รวมถึงเวลา Sync ล่าสุดจาก Server

Compliance Controls & Attestation Matrix (SSOT): คอลัมน์ Control ID, Domain (PDPA/Rule-3/HR-06/Contra), Tier (1P/3P), Enforcement State, Linked Ref, sha256Digest, traceId พร้อมปุ่ม (ตรวจใบรับรอง, เปิด /dispute, ดู /moderation)

Redacted Policy Sign-Off & Step-Up Card: ช่องกรอกหมายเหตุอ้างอิงที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ยืนยันการรับทราบข้อกำหนด / ออกหลักฐาน Compliance (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Compliance Ledger Feed: ตาราง complianceEventId, controlId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มยกระดับเคสที่ /support

Tablet (1024px — Adaptive Compliance Matrix):

Policy Strip ด้านบน + แท็บสลับระหว่าง รายการควบคุม, Rule 3 & PDPA และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Compliance):

Safe-Area Header + Control/2FA Pill + Compact Policy Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ยืนยันนโยบาย (2FA), เปิด /dispute, ช่วยเหลือ /support)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Controls & Digest Sync), SUCCESS (แสดง complianceEventId, policyDigest และ traceId), ERROR (Step-Up Required, Policy Drift, Rule-3 Unmet, Redaction Violation, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (acknowledgeCompliancePolicy, bindComplianceContraRef, requestComplianceCertificateSnapshot, verifyComplianceSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่กระทบสถานะความสอดคล้องหรือการเคลียร์, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง

หน้าสุดท้าย (92 / 92 — ปิดเล่ม Omni-Apex): ระบุ Route ปิดท้าย (เช่น /support หรือ /governance/attestation-summary) ได้เลยครับ

หน้าถัดไป - สร้างรูปไม่ได้ อธิบายรายละเอียดให้มากที่สุดก็ได้

หน้า 92 / 92: /support (หรือ /governance/attestation-summary) — ศูนย์ช่วยเหลือ การยกระดับเคส และสรุปหลักฐานปิดงวดการเคลียร์บัญชี (Support Escalation, Incident Intake & Final Attestation Workbench — คำอธิบายสถาปัตยกรรมและ UI ฉบับละเอียด)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับกลุ่ม 1–6, กลุ่ม 7 และเฟส Checkout/Order Fulfillment, Audit, Verification, Settlement Batches, Payout Statements, Global Dispute, Payout History, Reconciliation, Moderation & Compliance (/checkout/status, /orders/[id]/fulfillment, /orders/[id]/tracking, /orders/[id]/receipt, /orders/[id]/returns, /orders/[id]/dispute, /orders/[id]/settlement, /orders/[id]/audit, /verify/certificate/[certificateNo], /settlement/batches, /finance/payouts/statement, /dispute, /finance/payouts/history, /finance/reconciliation, /moderation, /finance/compliance) โดยใช้ Route เดียวกัน (/support) ทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp) พร้อมฉีด Dynamic CSS Variables ของ Tenant (--primary-color, --accent-color, --font-family)

เคารพหลัก Thin Frontend และ SSOT: สถานะเคสและการปิดงวด (TICKET_OPEN_SYNCED, RULE_3_ESCALATION_ACTIVE, HR06_VARIANCE_VERIFIED, CONTRA_HOLD_REFERENCED, DISPUTE_LINKED, FINAL_ATTESTATION_SEALED, MODERATION_LOCKED), ระดับความเร่งด่วนและสกุลเงินอ้างอิงตาม X-Currency, เกณฑ์ของ OfferPolicySchema (1P_PLATFORM, 3P_BRAND, 3P_CREATOR), น้ำหนัก CV/PV ที่คำนวณจาก Backend และเกณฑ์การเคลียร์คำสั่งซื้อ (Cleared Order Rule 3 เงื่อนไข + กรอบตรวจสลิป HR-06 ±5%) มาจาก Server/Support & Final Integrity Service เท่านั้น ห้ามปิดเคส ปลดล็อกการเคลียร์ คำนวณส่วนแบ่ง คอมมิชชัน CV/PV Contra หรือแก้ไขผลต่างสลิปฝั่ง Client

ผูกกับ Append-Only Ledger, Enroller Lineage และ PDPA: ทุกการเปิดตั๋ว การแนบหลักฐานอ้างอิงที่ผ่านการ Redact การรับทราบสถานะการปิดงวด หรือการออก Final Attestation Snapshot ต้องสร้าง Event แบบ Append-Only และ Idempotent ห้ามลบหรือแก้ประวัติเดิม Mask ชื่อคู่กรณี/สมาชิก/ผู้รับเงิน เลขบัญชีธนาคาร/บัตร/ภาษี ที่อยู่เต็ม อีเมล/เบอร์โทร/LINE ID รหัสภายใน และ Secret/PAT ตาม PDPA คง Attribution (enroller / campaign) จาก /resolve แบบไม่ไปทับ binary_placements หรือสร้าง Loop ใน Lineage และไม่เปิดเผยคอมมิชชันลับ

Responsive Breakpoints (Layout & Wireframe Breakdown)

Desktop (1440px — Incident Queue, Final Attestation Matrix & Ledger Cross-Check):

Top Context & Shell Bar: Breadcrumb (Support / Attestation), ป้าย Persona ปัจจุบัน, Badge สถานะ X-2FA-Verified, ป้าย Shell (Web Portal / LINE Mini App), ตัวแสดง X-Locale / X-Currency / X-Country และปุ่มคัดลอก traceId

Left Navigation Rail (Sticky — Final Cycle & Audit Bridge): เชื่อมกลับไป /finance/compliance, /moderation, /finance/reconciliation, /finance/payouts/history, /finance/payouts/statement, /settlement/batches, /dispute, /verify/certificate/[certificateNo], /orders/[id]/audit, ลิงก์ไปยังกลุ่ม 6 (/finance/ledger, /finance/disputes) และตัวกรอง (Rule 3 Escalated, HR-06 ±5%, 1P_PLATFORM, 3P_BRAND, 3P_CREATOR, Contra/Dispute, Sealed)

Center Support & Final Attestation Stage:

Rule-3 & HR-06 Closure Strip: แสดงสรุปสถานะครบ 3 เงื่อนไขของ Cleared Order Rule 3 เงื่อนไข, ผลต่างเทียบกับกรอบ HR-06 (±5%) (Read-Only จาก Server), สถานะ Sync กับ /moderation และ /finance/compliance รวมถึงเวลา Sync ล่าสุดจาก Server

Active Tickets & Final Attestation Table (SSOT): คอลัมน์ Ticket ID, Linked Order/Batch/Cert, Tier (1P/3P), Escalation State, Contra/Escrow Ref, Rule-3 Status, sha256Digest, traceId พร้อมปุ่ม (ตรวจใบรับรอง, เปิด /dispute, ดู /finance/compliance)

Redacted Escalation & Final Sign-Off Card: ช่องกรอกรายละเอียดเคส/หมายเหตุปิดงวดที่ผ่านการ Sanitize/Redact (เตือนห้ามแนบ Secret/PAT/รหัสผ่าน) และปุ่ม ส่งคำขอยกระดับ / รับรองปิดงวดสุดท้าย (Step-Up) (บังคับ Step-Up Auth + แนบ X-Idempotency-Key)

Append-Only Support & Attestation Ledger Feed: ตาราง supportEventId, ticketId, rule3State, contraRef, sha256, timestamp

Right Compliance & Escalation Rail (Sticky): สรุปกฎ Refund/Slip Guard และห้ามเปิดเผยคอมมิชชันลับ, ลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]), ทางลัดไป /dispute และปุ่มย้อนตรวจ /finance/compliance

Tablet (1024px — Adaptive Support Matrix):

Closure Strip ด้านบน + แท็บสลับระหว่าง รายการเคส, สรุปปิดงวด Rule 3 และ Ledger Log + Slide-Over Drawer สำหรับตรวจ traceId และ SHA-256 Digest

Mobile (390px — LINE Mini App Safe-Area Support):

Safe-Area Header + Closure/2FA Pill + Compact Ticket Cards (Touch Target มาตรฐาน) + Sticky Bottom Action Bar (ส่งเคส (2FA), เปิด /dispute, ตรวจใบรับรอง)

องค์ประกอบสำคัญที่ควรมีในโค้ด Next.js 15 App Router

5 Mandatory States: LIFF_INIT (เมื่อเปิดใน LINE), IDLE, LOADING (Skeleton Tickets & Attestation Sync), SUCCESS (แสดง supportEventId, attestationDigest และ traceId), ERROR (Step-Up Required, Ticket Locked, Rule-3 Unmet, Redaction Blocked, Duplicate Request พร้อม Retry)

6 Standard Context Headers: แนบ X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency, X-Country, X-Idempotency-Key ในทุกคำขอที่อิงบริบทหรือ Action ที่เปลี่ยนสถานะ (submitRedactedSupportEscalation, bindSupportContraRef, requestFinalAttestationSnapshot, verifySupportSha256Chain)

Immutability, Step-Up & Dispute Guard: บังคับ Step-Up Auth และ X-Idempotency-Key ทุกการดำเนินการที่ยกระดับเคสหรือรับรองปิดงวด, เคารพ Cleared Order Rule 3 เงื่อนไข และกรอบ HR-06 (±5%), ห้ามลบ/แก้ Ledger เดิม และแนบลิงก์ตรวจสอบใบรับรอง (/verify/certificate/[certificateNo]) เมื่อเกี่ยวข้อง