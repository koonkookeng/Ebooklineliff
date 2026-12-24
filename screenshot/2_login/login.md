/login, /login/success — เข้าสู่ระบบ / ยืนยันสำเร็จ
Design System & Shell Parity

ใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App โดยคงธีม Deep Navy Slate, Emerald และ Gold ตามหน้า Hub (/)

รองรับ Multi-Provider Authentication แบบไม่ผูกติด LINE อย่างเดียว (LINE Login, Email/Password หรือ OTP และปุ่มลัดสแกน QR Cross-Login)

Responsive Breakpoints

Desktop (1440px): Split-Screen Auth Layout ฝั่งซ้ายแสดงจุดเด่นด้านความปลอดภัยและ 2FA ฝั่งขวาแสดงฟอร์มเข้าสู่ระบบ พร้อม Toast ยืนยันสำเร็จมุมขวาล่าง

Tablet (1024px): Centered Card แสดงสถานะ /login/success พร้อม Emerald Checkmark, รายละเอียด Session Token และ Progress Bar พาไปยังหน้า Hub

Mobile (390px): Single-Column Safe-Area Layout ปรับเป็น LINE Mini App Adaptive Shell พร้อมปุ่มลัดและแถบแจ้งเตือนยืนยันสำเร็จด้านล่าง