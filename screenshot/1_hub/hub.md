หน้า Hub รวมลิงก์ทั้งหมด (Sovereign Apex Ecosystem Hub)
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