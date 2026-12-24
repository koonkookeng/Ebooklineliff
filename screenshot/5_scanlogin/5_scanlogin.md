หน้า 5 / 92: /scan-login — สแกน QR Code เพื่อเข้าสู่ระบบ (ฝั่งมือถือ / Cross-Device Approval)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold พร้อมตราสัญลักษณ์ Sovereign Apex และโครงสร้าง Next.js 15 App Router ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า /, /login, /login/success, /auth และ /auth/qr-login

ใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App โดยปรับหน้าตาตามบริบทของอุปกรณ์ (Mobile เน้นเปิดกล้องสแกน, Tablet แสดงสถานะยืนยันหลังสแกน และ Desktop แจ้งแนะนำให้เปิดบนมือถือพร้อมทางลัดกลับไปหน้า /auth/qr-login)

Responsive Breakpoints

Mobile (390px): หน้าหลักของโหมด LINE Mini App Safe-Area Adaptive Shell แสดงช่องมองกล้องสแกนแบบเต็มพื้นที่พร้อมกรอบมุมเรืองแสงสีเขียวมรกต, ปุ่มเปิดแฟลช/สลับกล้อง และ Bottom Sheet สำหรับ เลือกรูป QR จากคลังภาพ (Upload QR Image)

Tablet (1024px): การ์ดสถานะยืนยันหลังสแกน QR Code แสดงข้อมูลเครื่องที่ร้องขอ (Google Chrome • macOS), ตำแหน่ง/IP แบบ Masked, Session ID, ปุ่มสีเขียวมรกต อนุมัติเข้าสู่ระบบ (Approve Login) และปุ่ม ปฏิเสธคำขอ (Deny Request)

Desktop (1440px): การ์ดแจ้งสถานะแบบ Adaptive (หน้านี้สำหรับสแกนจากกล้องมือถือหรือ LINE Mini App) พร้อมปุ่มกลับไปหน้า /auth/qr-login และกล่องทางเลือกสำรองสำหรับเปิดกล้องเว็บแคมทดสอบ