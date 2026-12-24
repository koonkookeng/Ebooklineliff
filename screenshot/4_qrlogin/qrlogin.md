หน้า 4 / 92: /auth/qr-login — ล็อกอินด้วย QR จากมือถือ (Desktop Cross-Device QR Login)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold พร้อมตราสัญลักษณ์ Sovereign Apex และโครงสร้าง Next.js 15 App Router ให้กลมกลืนกับหน้า /, /login, /login/success และ /auth

ใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App โดยปรับ UI ตามบริบทของอุปกรณ์ (Desktop แสดง QR เพื่อรอรับการสแกน ส่วน Mobile แนะนำทางลัดเปิดกล้อง /scan-login หรือเข้าสู่ระบบทันที)

Responsive Breakpoints

Desktop (1440px): Split-Screen Auth Card ฝั่งซ้ายแสดง QR Code ความคมชัดสูงพร้อมวงแหวนเวลานับถอยหลังสีเขียวมรกต (01:58), ป้ายสถานะ รอสแกนจากมือถือ (Waiting for scan...) และปุ่ม รีเฟรช QR Code ฝั่งขวาแสดงขั้นตอน 3 ขั้น (เปิด LINE Mini App หรือเว็บมือถือ → ไปที่หน้า /scan-login → สแกน QR เพื่ออนุมัติ) พร้อมปุ่มสำรอง เข้าสู่ระบบด้วยอีเมล / OTP

Tablet (1024px): Centered QR Login Card พร้อม Progress Bar นับถอยหลัง แสดงขั้นตอนการสแกนแบบกระชับและปุ่มสำรองเข้าสู่ระบบด้วยอีเมล/OTP

Mobile (390px): Adaptive LINE Mini App Shell แจ้งสถานะว่าเปิดอยู่บนมือถือ พร้อมปุ่ม CTA เปิดกล้องสแกน /scan-login สำหรับช่วยอนุมัติเครื่องอื่น และปุ่ม เข้าสู่ระบบทันทีด้วยบัญชีนี้