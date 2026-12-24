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