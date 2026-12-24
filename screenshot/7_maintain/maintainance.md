หน้า 7 / 92: /maintenance — หน้าแจ้งปิดปรับปรุง (Scheduled Maintenance & Incident Status)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold พร้อมตราสัญลักษณ์ Sovereign Apex และโครงสร้าง Next.js 15 App Router ให้ต่อเนื่องเป็นหนึ่งเดียวกับชุด Entry/Auth/PDPA ก่อนหน้า โดยใช้ URL เดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp)

เคารพหลัก Thin Frontend และ Non-Repudiation โดยแสดงสถานะระบบจาก Health/Incident Feed ที่ปลอดภัย (ยืนยันว่า Append-Only Ledger, Database PITR และ Cloudflare R2 ยังคงปลอดภัย)

Responsive Breakpoints

Desktop (1440px): 2-Column Maintenance Layout ฝั่งซ้ายแสดงไอคอนโล่/ประแจสีทอง, ตัวนับถอยหลัง (00:42:15), เวลาคาดการณ์เสร็จสิ้น และชิปโมดูลที่ได้รับผลกระทบ (Slip Engine v2, Ledger Sync) ฝั่งขวาแสดง Live Status Feed และปุ่ม CTA (ตรวจสอบสถานะอีกครั้ง, สมัครรับแจ้งเตือนเมื่อเปิดใช้งาน)

Tablet (1024px): Centered Maintenance Card พร้อมแถบความคืบหน้า, รหัสอ้างอิง Incident ID และลิงก์ติดต่อฝ่ายสนับสนุน

Mobile (390px): LINE Mini App Safe-Area Adaptive Shell แสดงข้อความสถานะภาษาไทยชัดเจน, ป้ายเวลานับถอยหลัง และปุ่มเต็มความกว้างสำหรับรีเฟรชสถานะหรือเปิด LINE OA แจ้งเตือน