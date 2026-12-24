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